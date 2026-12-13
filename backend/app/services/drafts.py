"""Shared draft reads and optimistic concurrency for all creator edits."""

from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session
from sqlalchemy.sql import ColumnElement

from app.config import settings
from app.exceptions import ApiError, missing
from app.models import Choice, Form, PublishedVersion, Question, Response, User
from app.schemas.draft import ChoiceView, Draft, FormSummary, QuestionView


def visible() -> ColumnElement[bool]:
    owner = (
        select(User.id)
        .where(User.email == settings.default_creator_email)
        .scalar_subquery()
    )
    return (Form.owner_id == owner) & Form.deleted_at.is_(None)


def get_form(db: Session, form_id: UUID) -> Form:
    form = db.scalar(select(Form).where(visible(), Form.id == form_id))
    if form is None:
        raise missing("Form")
    return form


def conflict() -> ApiError:
    return ApiError(
        409,
        "REVISION_CONFLICT",
        "This draft changed. Reload it before saving.",
        "expected_revision",
    )


@contextmanager
def editing(db: Session, form_id: UUID, revision: int) -> Iterator[Form]:
    with db.begin():
        # First statement is a conditional write. Two writers cannot claim the same revision.
        form = db.scalar(
            update(Form)
            .where(visible(), Form.id == form_id, Form.draft_revision == revision)
            .values(draft_revision=revision + 1, updated_at=datetime.now(UTC))
            .returning(Form)
        )
        if form is None:
            get_form(db, form_id)  # Missing and deleted forms return 404.
            raise conflict()
        yield form


def response_count() -> ColumnElement[int]:
    return (
        select(func.count(Response.id))
        .join(PublishedVersion)
        .where(PublishedVersion.form_id == Form.id)
        .correlate(Form)
        .scalar_subquery()
    )


def summary(form: Form, count: int) -> FormSummary:
    return FormSummary(
        id=form.id,
        title=form.title,
        is_published=form.is_published,
        updated_at=form.updated_at.replace(tzinfo=UTC),
        draft_revision=form.draft_revision,
        response_count=count,
    )


def read_questions(db: Session, form_id: UUID) -> list[QuestionView]:
    rows = db.scalars(
        select(Question).where(Question.form_id == form_id).order_by(Question.position)
    )
    questions = {row.id: QuestionView.model_validate(row) for row in rows}
    choices = db.scalars(
        select(Choice)
        .join(Question)
        .where(Question.form_id == form_id)
        .order_by(Choice.position)
    )
    for choice in choices:
        questions[choice.question_id].choices.append(ChoiceView.model_validate(choice))
    return list(questions.values())


def draft(db: Session, form: Form) -> Draft:
    count = db.scalar(
        select(response_count()).select_from(Form).where(Form.id == form.id)
    )
    return Draft(
        **summary(form, count or 0).model_dump(),
        theme=form.theme,
        welcome_screen=form.welcome_screen,
        thank_you_screen=form.thank_you_screen,
        questions=read_questions(db, form.id),
    )


def copy_question(
    db: Session, source: QuestionView, form_id: UUID, position: int
) -> Question:
    fields = source.model_dump(exclude={"id", "position", "choices"})
    question = Question(form_id=form_id, position=position, **fields)
    db.add(question)
    db.flush()
    for choice in source.choices:
        db.add(
            Choice(
                question_id=question.id, label=choice.label, position=choice.position
            )
        )
    return question
