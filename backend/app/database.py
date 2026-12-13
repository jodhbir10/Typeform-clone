import sqlite3
from collections.abc import Iterator

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session

from app.config import settings


class Base(DeclarativeBase):
    pass


def enable_foreign_keys(connection: sqlite3.Connection, record: object) -> None:
    # SQLite only accepts this PRAGMA outside a transaction.
    connection.autocommit = True
    connection.execute("PRAGMA foreign_keys=ON")
    connection.autocommit = False


def make_engine(url: str) -> Engine:
    engine = create_engine(url, connect_args={"check_same_thread": False})
    event.listen(engine, "connect", enable_foreign_keys)
    return engine


engine = make_engine(settings.database_url)


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session
