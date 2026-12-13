import asyncio
from uuid import UUID, uuid4

import pytest
from sqlalchemy import select

from app.models import Answer, AnswerChoice, Response

pytestmark = pytest.mark.anyio


async def create(client, question):
    fid = (await client.post("forms", json={"title": "Demo"})).json()["id"]
    path = "forms/" + fid
    if question:
        r = await client.post(path + "/questions?expected_revision=0", json=question)
        assert r.status_code == 201, r.text
    return path


async def publish(client, path, revision):
    r = await client.post(path + f"/publish?expected_revision={revision}")
    assert r.status_code == 201, r.text
    return "http://test/api/v1/public/forms/" + r.json()["slug"]


def body(issued, value):
    return {
        "submission_key": str(uuid4()),
        "version_id": issued["version_id"],
        "token": issued["token"],
        "answers": [
            {"question_id": issued["form"]["questions"][0]["id"], "value": value}
        ],
    }


@pytest.mark.parametrize(
    "question",
    [
        None,
        {"type": "email", "title": "   "},
        {"type": "dropdown", "title": "Choose"},
        {"type": "multiple_choice", "title": "Choose", "choices": [{"label": " "}]},
    ],
)
async def test_publication_rules(client, question):
    path = await create(client, question)
    result = await client.post(
        path + f"/publish?expected_revision={int(bool(question))}"
    )
    assert result.status_code == 422
    assert (await client.get(path + "/publication")).json()["slug"] is None
    assert (await client.get(path + "/versions")).json() == []


async def test_lifecycle(client, seeded):
    path = await create(
        client, {"type": "short_text", "title": "Name", "required": True}
    )
    assert (await client.post(path + "/publish?expected_revision=0")).status_code == 409
    link = await publish(client, path, 1)
    issued = (await client.get(link)).json()
    assert set(issued) == {"form", "version_id", "token"}
    assert set(issued["form"]) == {
        "title",
        "theme",
        "questions",
        "welcome_screen",
        "thank_you_screen",
    }
    q = issued["form"]["questions"][0]
    assert (
        await client.patch(
            path + "/questions/" + q["id"] + "?expected_revision=1",
            json={"title": "Age", "type": "number"},
        )
    ).status_code == 200
    assert (await client.get(link)).json() == issued
    assert await publish(client, path, 2) == link
    newer = (await client.get(link)).json()
    assert newer["version_id"] != issued["version_id"]
    assert newer["form"]["questions"][0]["title"] == "Age"
    assert [
        v["version_number"] for v in (await client.get(path + "/versions")).json()
    ] == [2, 1]
    assert (
        await client.post(link + "/responses", json=body(newer, "Sam"))
    ).status_code == 422
    old = body(issued, "Sam")
    assert (await client.post(link + "/responses", json=old)).status_code == 201
    assert (
        await client.post(link + "/responses", json={**old, "token": newer["token"]})
    ).status_code == 422
    assert (
        await client.post(path + "/unpublish?expected_revision=2")
    ).status_code == 200
    assert (await client.get(link)).status_code == 410
    assert (
        await client.post(link + "/responses", json=body(newer, 0))
    ).status_code == 410
    assert await publish(client, path, 2) == link
    assert (await client.delete(path + "?expected_revision=2")).status_code == 204
    assert (await client.get(link)).status_code == 410
    assert (await client.get(link + "unknown")).status_code == 404
    stored = seeded.scalar(
        select(Response).where(Response.submission_key == UUID(old["submission_key"]))
    )
    assert str(stored.published_version_id) == issued["version_id"]


@pytest.mark.parametrize(
    "kind,settings,invalid,valid",
    [
        ("email", {}, ["abc", "abc@", "a@example", 42], "test@example.com"),
        ("number", {"min_value": 0, "max_value": 1}, [-1, 2, False, "0", "1.5"], 0),
        ("short_text", {"max_length": 3}, ["four", False, []], "abc"),
        ("long_text", {"max_length": 4}, ["12345", 42], "abc"),
        ("rating", {"rating_scale": 7}, [0, 8, 1.1, True, "1"], 7),
        ("yes_no", {}, [0, 1, "yes"], False),
        ("dropdown", {}, ["x", ["x"], ["a", "b"]], ["a"]),
        ("multiple_choice", {}, [["unknown"], ["a", "b"]], ["b"]),
        (
            "multiple_choice",
            {"allow_multiple": True},
            [["a", "a"], ["a", "fake"], [False]],
            ["a", "b"],
        ),
    ],
)
async def test_validation(client, seeded, kind, settings, invalid, valid):
    if kind in ("dropdown", "multiple_choice"):
        settings["choices"] = [{"label": "a"}, {"label": "b"}]
    path = await create(
        client, {"type": kind, "required": True, "title": "Example", **settings}
    )
    link = await publish(client, path, 1)
    issued = (await client.get(link)).json()
    q = issued["form"]["questions"][0]
    ids = {c["label"]: c["id"] for c in q["choices"]}

    def resolve(value):
        return [ids.get(i, i) for i in value] if isinstance(value, list) else value

    correct = body(issued, resolve(valid))
    for value in [None, "   ", [], *invalid]:
        r = await client.post(link + "/responses", json=body(issued, resolve(value)))
        assert r.status_code == 422, (value, r.text)
        assert r.json()["errors"][0]["field"] == "answers." + q["id"]
    for answers in [
        [],
        correct["answers"] * 2,
        [*correct["answers"], {"question_id": str(uuid4()), "value": "unknown"}],
    ]:
        assert (
            await client.post(link + "/responses", json={**correct, "answers": answers})
        ).status_code == 422
    assert (await client.get(path)).json()["response_count"] == 0
    results = await asyncio.gather(
        *(client.post(link + "/responses", json=correct) for _ in range(2))
    )
    assert sorted(r.status_code for r in results) == [200, 201]
    assert all(r.json() == {"accepted": True} for r in results)
    assert (await client.get(path)).json()["response_count"] == 1
    stored = seeded.scalars(
        select(Answer).where(Answer.question_id == UUID(q["id"]))
    ).one()
    if ids:
        selected = seeded.scalars(
            select(AnswerChoice.choice_id).where(AnswerChoice.answer_id == stored.id)
        )
        assert {str(i) for i in selected} == set(resolve(valid))
    if kind == "yes_no":
        assert stored.boolean_value is False
    if kind == "number":
        assert stored.number_value == 0


async def test_optional_and_conflicting_retry(client):
    path = await create(client, {"type": "short_text", "title": "Optional"})
    link = await publish(client, path, 1)
    issued = (await client.get(link)).json()
    payload = body(issued, "First")
    assert (await client.post(link + "/responses", json=payload)).status_code == 201
    payload["answers"] = []
    assert (await client.post(link + "/responses", json=payload)).status_code == 409
    assert (
        await client.post(
            link + "/responses", json={**payload, "submission_key": str(uuid4())}
        )
    ).status_code == 201
