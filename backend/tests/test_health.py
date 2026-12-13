import asyncio

import httpx

from app.config import settings
from app.database import get_session
from app.main import app


def test_health_and_cors(db):
    asyncio.run(check_health(db))


async def check_health(db):
    app.dependency_overrides[get_session] = lambda: db
    try:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            result = await client.get(
                "/api/v1/health", headers={"Origin": settings.frontend_url}
            )
            assert result.status_code == 200
            assert result.json() == {"status": "ok"}
            assert (
                result.headers["access-control-allow-origin"] == settings.frontend_url
            )
            other = await client.get(
                "/api/v1/health", headers={"Origin": "https://other.example"}
            )
            assert "access-control-allow-origin" not in other.headers
    finally:
        app.dependency_overrides.clear()
