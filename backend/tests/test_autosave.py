from uuid import uuid4

import pytest

pytestmark = pytest.mark.anyio


def payload(draft):
    data = {
        key: draft[key]
        for key in ("title", "theme", "welcome_screen", "thank_you_screen", "questions")
    }
    for q in data["questions"]:
        q.pop("position")
        for c in q["choices"]:
            c.pop("position")
    return data


async def test_atomic_edit(client):
    url = (
        "forms/" + (await client.get("forms?search=feedback")).json()["items"][0]["id"]
    )
    data = payload((await client.get(url)).json())
    data["questions"].reverse()
    q = next(q for q in data["questions"] if q["choices"])
    q["choices"].reverse()
    q["choices"].append({"id": str(uuid4()), "label": "Other"})
    data["questions"].append({**q, "id": str(uuid4()), "choices": []})
    data["title"] = "Updated"
    path = url + "/draft?expected_revision=0"
    saved = await client.put(path, json=data)
    assert saved.status_code == 200, saved.text
    assert saved.json()["response_count"] == 15
    assert payload(saved.json()) == data
    assert (await client.put(path, json=data)).status_code == 409
    data["questions"] = []
    assert (await client.put(url + "/draft?expected_revision=1", json=data)).json()[
        "questions"
    ] == []


async def test_reject_invalid_batch(client):
    forms = (await client.get("forms")).json()["items"]
    url = "forms/" + forms[0]["id"]
    original = (await client.get(url)).json()
    data = payload((await client.get(url)).json())
    data["title"] = "Must roll back"
    q = data["questions"][0]
    path = url + "/draft?expected_revision=0"
    for extra in [
        q,
        {
            **q,
            "id": str(uuid4()),
            "type": "number",
            "min_value": 4,
            "max_value": 1,
            "max_length": None,
        },
        payload((await client.get("forms/" + forms[1]["id"])).json())["questions"][0],
    ]:
        response = await client.put(
            path, json={**data, "questions": [*data["questions"], extra]}
        )
        assert response.status_code == 422
        assert (await client.get(url)).json() == original
