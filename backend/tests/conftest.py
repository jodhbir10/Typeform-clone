import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy.orm import Session

from app.database import make_engine
from app.seed import seed


@pytest.fixture
def config(tmp_path):
    config = Config("alembic.ini")
    config.set_main_option("sqlalchemy.url", f"sqlite:///{tmp_path}/test.db")
    command.upgrade(config, "head")
    return config


@pytest.fixture
def db(config):
    engine = make_engine(config.get_main_option("sqlalchemy.url"))
    with Session(engine) as session:
        yield session
    engine.dispose()


@pytest.fixture
def seeded(db):
    assert seed(db)
    db.commit()
    return db


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def client(seeded, anyio_backend):
    import httpx

    from app.database import get_session
    from app.main import app

    engine = seeded.get_bind()

    def session_for_request():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_session] = session_for_request
    try:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://test/api/v1/creator/",
        ) as client:
            yield client
    finally:
        app.dependency_overrides.pop(get_session)
