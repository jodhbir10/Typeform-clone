from uuid import UUID, uuid4

import pytest
from sqlalchemy import func, select

from app.models import Answer, AnswerChoice, PublishedVersion

pytestmark = pytest.mark.anyio


@pytest.fixture
async def url(client):
    form = (await client.post("forms", json={"title": "Survey"})).json()
    return "forms/" + form["id"] + "/questions"


@pytest.mark.parametrize(
    "kind,settings",
    [
        ("short_text", {"max_length": 100}),
        ("long_text", {"max_length": 2000}),
        ("email", {}),
        ("multiple_choice", {"allow_multiple": True}),
        ("dropdown", {}),
        ("yes_no", {}),
        ("number", {"min_value": -1.5, "max_value": 0}),
        ("rating", {"rating_scale": 7}),
    ],
)
async def test_all_types(client, url, kind, settings):
    result = await client.post(
        url + "?expected_revision=0", json={"type": kind, **settings}
    )
    assert result.status_code == 201, result.text
    question = result.json()["questions"][0]
    assert question["title"] == ""
    assert all(question[k] == v for k, v in settings.items())
    path = url + "/" + question["id"]
    edit = {"title": "Question", "description": "Help", "required": True}
    changed = await client.patch(path + "?expected_revision=1", json=edit)
    assert changed.json()["draft_revision"] == 2
    expected = {**question, **edit}
    assert (await client.get(path)).json() == expected
    assert (await client.get(url)).json() == [expected]
    deleted = await client.delete(path + "?expected_revision=2")
    assert deleted.json()["questions"] == []
    assert (await client.get(path)).status_code == 404


async def test_order_and_copy(client, url):
    created = await client.post(
        url + "?expected_revision=0",
        json={"type": "dropdown", "choices": [{"label": "A"}, {"label": "B"}]},
    )
    source = created.json()["questions"][0]
    copy = await client.post(
        url + "/" + source["id"] + "/duplicate?expected_revision=1"
    )
    assert copy.status_code == 201
    other = copy.json()["questions"][1]
    assert other["id"] != source["id"]
    for old, new in zip(source["choices"], other["choices"], strict=True):
        assert old["id"] != new["id"] and old["label"] == new["label"]
    a, b = source["id"], other["id"]
    for ids in [[a, a], [a], [a, str(uuid4())], []]:
        bad = await client.put(url + "/reorder?expected_revision=2", json={"ids": ids})
        assert bad.status_code == 422 and bad.json()["errors"][0]["field"] == "ids"
    reordered = await client.put(
        url + "/reorder?expected_revision=2", json={"ids": [b, a]}
    )
    assert reordered.json()["questions"] == [
        {**other, "position": 0},
        {**source, "position": 1},
    ]
    assert (
        await client.delete(url + "/" + b + "?expected_revision=2")
    ).status_code == 409
    removed = await client.delete(url + "/" + b + "?expected_revision=3")
    assert removed.json()["questions"] == [source]


async def test_choices(client, url):
    result = await client.post(
        url + "?expected_revision=0",
        json={"type": "multiple_choice", "choices": [{"label": "A"}]},
    )
    item = result.json()["questions"][0]
    path = url + "/" + item["id"] + "/choices"
    added = await client.post(path + "?expected_revision=1", json={"label": ""})
    assert added.status_code == 201
    a, b = added.json()["questions"][0]["choices"]
    renamed = await client.patch(
        path + "/" + b["id"] + "?expected_revision=2", json={"label": "B"}
    )
    assert renamed.json()["questions"][0]["choices"][1] == {**b, "label": "B"}
    for ids in [[a["id"]], [b["id"], b["id"]], [a["id"], str(uuid4())]]:
        assert (
            await client.put(path + "/reorder?expected_revision=3", json={"ids": ids})
        ).status_code == 422
    swapped = await client.put(
        path + "/reorder?expected_revision=3", json={"ids": [b["id"], a["id"]]}
    )
    assert swapped.json()["draft_revision"] == 4
    assert (await client.get(path)).json() == [
        {**b, "label": "B", "position": 0},
        {**a, "position": 1},
    ]
    removed = await client.delete(path + "/" + b["id"] + "?expected_revision=4")
    assert removed.json()["questions"][0]["choices"] == [a]


async def test_validation_and_type_changes(client, url):
    for data in [
        {"type": "number", "min_value": True},
        {"type": "number", "min_value": "7"},
        {"type": "email", "required": 1},
        {"type": "rating", "rating_scale": 0},
        {"type": "yes_no", "choices": [{"label": "No"}]},
        {"type": "short_text", "max_length": -1},
        {"type": "dropdown", "allow_multiple": True},
        {"type": "dropdown", "rating_scale": 5},
        {"type": "number", "max_length": 1},
        {"type": "short_text", "min_value": 0},
        {"type": "email", "max_value": 1},
        {"type": "unknown"},
        {"type": "rating", "rating_scale": None},
    ]:
        invalid = await client.post(url + "?expected_revision=0", json=data)
        assert invalid.status_code == 422, (data, invalid.text)
        assert invalid.json()["errors"]
    added = await client.post(
        url + "?expected_revision=0",
        json={"type": "number", "min_value": 1, "max_value": 10},
    )
    path = url + "/" + added.json()["questions"][0]["id"]
    for data in [{"max_value": 0}, {"required": None}, {"position": 3}, {}]:
        assert (
            await client.patch(path + "?expected_revision=1", json=data)
        ).status_code == 422
    assert (
        await client.post(path + "/choices?expected_revision=1", json={"label": "No"})
    ).status_code == 422
    changed = await client.patch(path + "?expected_revision=1", json={"type": "rating"})
    item = changed.json()["questions"][0]
    assert item["rating_scale"] == 5 and item["min_value"] is item["max_value"] is None


async def test_history_and_scope(client, seeded, url):
    form = (await client.get("forms?search=feedback")).json()["items"][0]
    path = "forms/" + form["id"] + "/questions"
    question = next(q for q in (await client.get(path)).json() if q["choices"])
    qid = question["id"]
    assert (await client.get(url + "/" + qid)).status_code == 404
    assert (
        await client.delete(url + "/" + qid + "?expected_revision=0")
    ).status_code == 404
    assert (
        await client.post(url + "/" + qid + "/duplicate?expected_revision=0")
    ).status_code == 404
    added = await client.post(url + "?expected_revision=0", json={"type": "dropdown"})
    foreign = (
        url
        + "/"
        + added.json()["questions"][0]["id"]
        + "/choices/"
        + question["choices"][0]["id"]
    )
    assert (
        await client.patch(foreign + "?expected_revision=1", json={"label": "other"})
    ).status_code == 404
    path += "/" + qid
    dropdown = await client.patch(
        path + "?expected_revision=0", json={"type": "dropdown"}
    )
    assert dropdown.json()["response_count"] == 15
    assert (await client.get(path)).json()["choices"] == question["choices"]
    await client.patch(path + "?expected_revision=1", json={"type": "yes_no"})
    assert (await client.get(path)).json()["choices"] == []
    deleted = await client.delete(path + "?expected_revision=2")
    assert deleted.json()["response_count"] == 15 and deleted.json()["is_published"]
    version = seeded.scalar(
        select(PublishedVersion).where(PublishedVersion.form_id == UUID(form["id"]))
    )
    saved = next(q for q in version.snapshot["questions"] if q["id"] == qid)
    assert [c["id"] for c in saved["choices"]] == [c["id"] for c in question["choices"]]
    assert (
        seeded.scalar(
            select(func.count(Answer.id)).where(Answer.question_id == UUID(qid))
        )
        == 15
    )
    assert (
        seeded.scalar(
            select(func.count())
            .select_from(AnswerChoice)
            .join(Answer)
            .where(Answer.question_id == UUID(qid))
        )
        > 15
    )
