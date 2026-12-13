from uuid import uuid4

import pytest

pytestmark = pytest.mark.anyio


async def path_for(client, title):
    forms = (await client.get("forms", params={"search": title})).json()
    return "forms/" + forms["items"][0]["id"]


async def test_stats(client):
    path = await path_for(client, "Customer Feedback")
    data = (await client.get(path + "/summary")).json()
    assert data["total"] == 15
    name, email, rating, features, recommend, comments = data["questions"]
    assert name["recent"][0] == "Neil Nair"
    assert email["recent"][0] == "neil.nair@example.com"
    assert comments["count"] == 12
    assert len(comments["recent"]) == 5
    assert comments["recent"][0] == "Could you add a print view?"
    assert rating["average"] == pytest.approx(56 / 15)
    assert [x["count"] for x in rating["distribution"]] == [1, 2, 2, 5, 5]
    assert features["count"] == 15
    assert features["multiple"]
    assert features["distribution"] == [
        {"label": "Builder", "count": 9, "percentage": 60},
        {"label": "Reports", "count": 7, "percentage": 46.67},
        {"label": "Templates", "count": 6, "percentage": 40},
    ]
    assert recommend["distribution"][1] == {
        "label": "No",
        "count": 4,
        "percentage": 26.67,
    }
    path = await path_for(client, "Event Registration")
    stats = (await client.get(path + "/summary")).json()["questions"]
    assert stats[2]["distribution"][0] == {
        "label": "Delhi",
        "count": 5,
        "percentage": 33.33,
    }
    assert stats[3]["minimum"] == 1 and stats[3]["maximum"] == 5
    assert stats[3]["average"] == pytest.approx(31 / 15)


async def test_pagination_and_scope(client):
    path = await path_for(client, "Event Registration")
    other = await path_for(client, "Customer Feedback")
    url = path + "/responses"
    first = (await client.get(url)).json()
    second = (await client.get(url + "?page=2")).json()
    assert first["total"] == 15
    assert len(first["items"]) == 10
    assert len({r["id"] for r in first["items"] + second["items"]}) == 15
    assert (await client.get(url + "?page=3")).json()["items"] == []
    assert (await client.get(url + "?page_size=101")).status_code == 422
    assert (await client.get(url + "?page=0")).status_code == 422
    row = first["items"][0]
    assert "submission_key" not in row
    assert row["submitted_at"].endswith("Z")
    values = [row["answers"][q["id"]] for q in first["columns"]]
    assert values[0] == "Manav Malik" and values[5] is False
    assert sorted(values[4]) == ["Design", "Python"]
    assert (await client.get(other + "/responses/" + row["id"])).status_code == 404
    assert (await client.get(url + "/" + str(uuid4()))).status_code == 404
    assert (await client.delete(path + "?expected_revision=0")).status_code == 204
    for route in (url, url + "/" + row["id"], path + "/summary"):
        assert (await client.get(route)).status_code == 404


async def test_history_across_republish(client):
    path = await path_for(client, "Customer Feedback")
    original = (await client.get(path + "/responses")).json()
    response = original["items"][0]
    detail = path + "/responses/" + response["id"]
    before = (await client.get(detail)).json()
    assert before["response"] == response
    assert before["questions"] == original["columns"]
    draft = (await client.get(path)).json()
    name, _email, _rating, features, _recommend, comments = draft["questions"]
    questions = path + "/questions/"
    choice = features["choices"][0]
    edits = [
        (questions + features["id"] + "/choices/" + choice["id"], {"label": "Editor"}),
        (questions + name["id"], {"title": "Group size", "type": "number"}),
    ]
    for rev, (url, payload) in enumerate(edits):
        assert (
            await client.patch(url + f"?expected_revision={rev}", json=payload)
        ).status_code == 200
    assert (
        await client.delete(questions + comments["id"] + "?expected_revision=2")
    ).status_code == 200
    assert (await client.get(path + "/responses")).json() == original
    assert (await client.post(path + "/publish?expected_revision=3")).status_code == 201
    assert (await client.get(detail)).json() == before
    assert before["response"]["answers"][features["id"]] == ["Builder"]
    stats = (await client.get(path + "/summary")).json()["questions"]
    assert [s["count"] for s in stats if s["id"] == name["id"]] == [0, 15]
    assert stats[0]["average"] is None
    assert stats[3]["distribution"][0]["label"] == "Editor"
    assert stats[3]["distribution"][0]["count"] == 9
    assert stats[-1]["count"] == 12
    assert (await client.get(path + "/responses")).json()["columns"][-1][
        "id"
    ] == comments["id"]


async def test_empty_and_optional(client):
    path = await path_for(client, "Employee Engagement")
    assert (await client.get(path + "/summary")).json()["total"] == 0
    assert (await client.get(path + "/responses")).json()["items"] == []
    path = (
        "forms/" + (await client.post("forms", json={"title": "Optional"})).json()["id"]
    )
    for revision, kind in enumerate(["number", "yes_no", "rating"]):
        params = {"type": kind, "title": kind, "required": False}
        if kind == "rating":
            params["rating_scale"] = 5
        assert (
            await client.post(
                path + f"/questions?expected_revision={revision}", json=params
            )
        ).status_code == 201
    slug = (await client.post(path + "/publish?expected_revision=3")).json()["slug"]
    url = "http://test/api/v1/public/forms/" + slug
    issued = (await client.get(url)).json()
    qs = issued["form"]["questions"]
    payload = {
        "submission_key": str(uuid4()),
        "token": issued["token"],
        "version_id": issued["version_id"],
        "answers": [
            {"question_id": qs[0]["id"], "value": 0},
            {"question_id": qs[1]["id"], "value": False},
        ],
    }
    assert (await client.post(url + "/responses", json=payload)).status_code == 201
    n, b, r = (await client.get(path + "/summary")).json()["questions"]
    assert n["minimum"] == n["maximum"] == n["average"] == 0
    assert b["distribution"][1]["percentage"] == 100
    assert r["average"] is None and r["count"] == 0
    assert all(bucket["percentage"] == 0 for bucket in r["distribution"])
    assert (await client.get(url + "/summary")).status_code == 404
    assert (await client.get(url + "/responses")).status_code == 405


async def test_filters_before_paging(client):
    url = await path_for(client, "Customer Feedback") + "/responses"
    data = (await client.get(url, params={"search": "ASHA", "page_size": 1})).json()
    assert data["total"] == 1 and data["versions"] == [1]
    assert "Asha Rao" in data["items"][0]["answers"].values()
    for params in [{"search": "%"}, {"version": 2}, {"days": 1}]:
        assert (await client.get(url, params=params)).json()["total"] == 0
    assert (await client.get(url + "?version=1&days=30")).json()["total"] == 15
