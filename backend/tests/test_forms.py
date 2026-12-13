import asyncio
from uuid import UUID

import pytest
from sqlalchemy import func, select

from app.models import Form, PublishedVersion, Response, User

pytestmark = pytest.mark.anyio


async def test_list(client):
    page = (await client.get("forms?page_size=2&sort=title&direction=asc")).json()
    assert page["total"] == 3
    assert [(f["title"], f["response_count"]) for f in page["items"]] == [
        ("Customer Feedback", 15),
        ("Employee Engagement Survey", 0),
    ]
    assert (
        await client.get("forms?page_size=2&page=2&sort=title&direction=asc")
    ).json()["items"][0]["title"] == "Event Registration"
    assert (await client.get("forms?sort=response_count&direction=asc")).json()[
        "items"
    ][0]["response_count"] == 0
    assert (await client.get("forms?search=FEED")).json()["total"] == 1
    assert (await client.get("forms", params={"search": "%"})).json()["total"] == 0
    assert (await client.get("forms?page=0")).status_code == 422


async def test_lifecycle(client):
    result = await client.post("forms", json={"title": "  New survey  "})
    assert result.status_code == 201
    form = result.json()
    assert form["title"] == "New survey" and form["questions"] == []
    url = f"forms/{form['id']}"
    data = {
        "title": "Revised",
        "theme": {"accent": "#ff0044", "font": "Inter"},
        "welcome_screen": {"title": "Hi"},
        "thank_you_screen": {"title": "Done"},
    }
    saved = await client.patch(url + "?expected_revision=0", json=data)
    assert saved.status_code == 200
    assert saved.json()["draft_revision"] == 1
    assert saved.json()["theme"] == data["theme"]
    assert saved.json()["title"] == "Revised"
    assert saved.json()["welcome_screen"]["title"] == "Hi"
    assert saved.json()["thank_you_screen"]["title"] == "Done"
    assert (await client.get(url)).json() == saved.json()
    cleared = await client.patch(
        url + "?expected_revision=1", json={"welcome_screen": None}
    )
    assert cleared.json()["welcome_screen"] is None
    assert (await client.delete(url + "?expected_revision=1")).status_code == 409
    assert (await client.delete(url + "?expected_revision=2")).status_code == 204
    assert (await client.get(url)).status_code == 404


async def test_duplicate_and_delete_history(client, seeded):
    summary = (await client.get("forms?search=feedback")).json()["items"][0]
    url = "forms/" + summary["id"]
    source = (await client.get(url)).json()
    result = await client.post(url + "/duplicate?expected_revision=0")
    assert result.status_code == 201
    copy = result.json()
    assert not copy["is_published"] and copy["response_count"] == 0
    assert copy["id"] != source["id"] and copy["theme"] == source["theme"]
    assert copy["welcome_screen"] == source["welcome_screen"]
    for old, new in zip(source["questions"], copy["questions"], strict=True):
        assert old.pop("id") != new.pop("id")
        for a, b in zip(old["choices"], new["choices"], strict=True):
            assert a.pop("id") != b.pop("id")
        assert old == new
    assert (await client.delete(url + "?expected_revision=0")).status_code == 204
    assert (await client.get("forms?search=feedback")).json()["total"] == 1
    assert (
        await client.post(url + "/duplicate?expected_revision=1")
    ).status_code == 404
    original = seeded.get(Form, UUID(source["id"]))
    assert original.deleted_at and not original.is_published
    assert seeded.get(Form, UUID(copy["id"])).slug is None
    assert seeded.scalar(select(func.count(PublishedVersion.id))) == 2
    assert seeded.scalar(select(func.count(Response.id))) == 30


async def test_other_owner(client, seeded):
    owner = User(name="Second", email="second@example.com")
    seeded.add(owner)
    seeded.flush()
    private = Form(owner_id=owner.id, title="Hidden")
    seeded.add(private)
    seeded.flush()
    url = f"forms/{private.id}"
    seeded.commit()
    assert (await client.get("forms?search=Hidden")).json()["total"] == 0
    assert (await client.get(url)).status_code == 404
    assert (
        await client.patch(url + "?expected_revision=0", json={"title": "Changed"})
    ).status_code == 404


async def test_two_writers(client):
    form = (await client.post("forms", json={"title": "New"})).json()
    url = "forms/" + form["id"]
    results = await asyncio.gather(
        *(
            client.patch(url + "?expected_revision=0", json={"title": name})
            for name in ("First", "Second")
        )
    )
    assert sorted(r.status_code for r in results) == [200, 409]
    success = next(r for r in results if r.status_code == 200)
    conflict = next(r for r in results if r.status_code == 409)
    assert conflict.json()["code"] == "REVISION_CONFLICT"
    assert (await client.get(url)).json() == success.json()


async def test_invalid_form_inputs(client):
    form = (await client.get("forms")).json()["items"][0]
    url = "forms/" + form["id"]
    for data in (
        {},
        {"title": None},
        {"title": "   "},
        {"owner_id": "other"},
        {"theme": {"accent": "red"}},
        {"is_published": True},
    ):
        response = await client.patch(url + "?expected_revision=0", json=data)
        assert response.status_code == 422
        assert response.json()["errors"][0]["field"]
    assert (await client.delete(url)).status_code == 422
    assert (await client.get(url)).json()["draft_revision"] == 0
    assert (await client.get("bogus")).json()["code"] == "HTTP_ERROR"


async def test_rapid_edits_keep_precise_time_and_nested_fields(client):
    original = (await client.post("forms", json={"title": "Rapid edits"})).json()
    url = "forms/" + original["id"]
    first = (
        await client.patch(
            url + "?expected_revision=0",
            json={
                "theme": {"accent": "#222222", "font": "Inter"},
                "welcome_screen": {"title": "Welcome", "button": "Go"},
            },
        )
    ).json()
    second = (
        await client.patch(
            url + "?expected_revision=1",
            json={"theme": {"accent": "#abcdef"}, "welcome_screen": {"title": "Hello"}},
        )
    ).json()
    from datetime import datetime

    assert (
        datetime.fromisoformat(original["updated_at"])
        < datetime.fromisoformat(first["updated_at"])
        < datetime.fromisoformat(second["updated_at"])
    )
    assert second["theme"] == {"accent": "#abcdef", "font": "Inter"}
    assert second["welcome_screen"]["button"] == "Go"
