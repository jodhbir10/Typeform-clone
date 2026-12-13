from uuid import uuid4

import pytest
from alembic import command
from sqlalchemy import inspect, select, text
from sqlalchemy.exc import IntegrityError

from app.models import (
    Answer,
    AnswerChoice,
    Choice,
    Form,
    PublishedVersion,
    Question,
    Response,
    User,
)


def test_migration_roundtrip(config, db):
    command.downgrade(config, "base")
    assert "forms" not in inspect(db.get_bind()).get_table_names()
    command.upgrade(config, "head")
    command.check(config)
    assert set(inspect(db.get_bind()).get_table_names()) == {
        "alembic_version",
        "users",
        "forms",
        "questions",
        "choices",
        "published_versions",
        "responses",
        "answers",
        "answer_choices",
    }


def test_foreign_keys_on_multiple_connections(db):
    with db.get_bind().connect() as other:
        for connection in [db, other]:
            assert connection.scalar(text("PRAGMA foreign_keys")) == 1
    db.add(Form(title="Orphan", owner_id=uuid4()))
    with pytest.raises(IntegrityError, match="FOREIGN KEY"):
        db.flush()


@pytest.mark.parametrize(
    "sql",
    [
        "UPDATE published_versions SET snapshot='{}'",
        "DELETE FROM published_versions",
    ],
)
def test_immutable_versions(seeded, sql):
    with pytest.raises(IntegrityError, match="immutable"):
        seeded.execute(text(sql))


@pytest.mark.parametrize("model", [Form, User])
def test_parent_restricted(seeded, model):
    with pytest.raises(IntegrityError, match="FOREIGN KEY"):
        seeded.execute(model.__table__.delete())


@pytest.mark.parametrize(
    "settings",
    [
        {"position": 0},
        {"position": -1},
        {"type": "invalid"},
        {"type": "number", "min_value": 4, "max_value": 2},
        {"type": "rating", "rating_scale": 0},
        {"max_length": -1},
        {"allow_multiple": True},
    ],
)
def test_invalid_question(seeded, settings):
    form_id = seeded.scalar(select(Form.id))
    options = {"type": "short_text", "position": 100, **settings}
    seeded.add(Question(form_id=form_id, **options))
    with pytest.raises(IntegrityError):
        seeded.flush()


def test_submission_key_unique_within_version(seeded):
    row = seeded.scalar(select(Response))
    seeded.add(
        Response(
            published_version_id=row.published_version_id,
            submission_key=row.submission_key,
        )
    )
    with pytest.raises(IntegrityError, match="UNIQUE"):
        seeded.flush()


def test_duplicate_answer(seeded):
    row = seeded.scalar(select(Answer))
    seeded.add(
        Answer(
            response_id=row.response_id,
            question_id=row.question_id,
            answer_type="yes_no",
            boolean_value=False,
        )
    )
    with pytest.raises(IntegrityError, match="UNIQUE"):
        seeded.flush()


def test_mismatched_answer(seeded):
    row = seeded.scalar(select(Answer).where(Answer.answer_type == "rating"))
    row.text_value = "unexpected"
    with pytest.raises(IntegrityError, match="CHECK"):
        seeded.flush()


def test_deleted_draft_question_keeps_history(seeded):
    question = seeded.scalar(select(Question).where(Question.type == "multiple_choice"))
    version = seeded.scalar(
        select(PublishedVersion).where(PublishedVersion.form_id == question.form_id)
    )
    snapshot = version.snapshot
    qid = question.id
    selected = (
        select(AnswerChoice.choice_id)
        .join(Answer)
        .where(Answer.question_id == qid)
        .order_by(AnswerChoice.choice_id)
    )
    before = list(seeded.scalars(selected))
    assert before
    seeded.delete(question)
    seeded.commit()
    assert seeded.scalar(select(Choice.id).where(Choice.question_id == qid)) is None
    assert list(seeded.scalars(selected)) == before
    assert version.snapshot == snapshot


def test_delete_response_cascades(seeded):
    row = seeded.scalar(select(Response))
    ids = list(seeded.scalars(select(Answer.id).where(Answer.response_id == row.id)))
    assert ids
    seeded.delete(row)
    seeded.commit()
    assert seeded.scalar(select(Answer.id).where(Answer.id.in_(ids))) is None
    assert (
        seeded.scalar(
            select(AnswerChoice.answer_id).where(AnswerChoice.answer_id.in_(ids))
        )
        is None
    )
