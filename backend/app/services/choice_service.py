from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.exceptions import invalid, missing
from app.models import Choice
from app.schemas.draft import Draft
from app.services.drafts import draft, editing
from app.services.question_service import (
    CHOICE_TYPES,
    find_question,
    remove_and_compact,
    set_order,
)


def ordered_choices(db: Session, form_id: UUID, question_id: UUID) -> list[Choice]:
    question = find_question(db, form_id, question_id)
    if question.type not in CHOICE_TYPES:
        raise invalid("choices", "This question type does not support choices.")
    return list(
        db.scalars(
            select(Choice)
            .where(Choice.question_id == question_id)
            .order_by(Choice.position)
        )
    )


def create(
    db: Session, form_id: UUID, question_id: UUID, revision: int, label: str
) -> Draft:
    with editing(db, form_id, revision) as form:
        choices = ordered_choices(db, form_id, question_id)
        db.add(Choice(question_id=question_id, position=len(choices), label=label))
        return draft(db, form)


def edit(
    db: Session,
    form_id: UUID,
    question_id: UUID,
    choice_id: UUID,
    revision: int,
    label: str,
) -> Draft:
    with editing(db, form_id, revision) as form:
        choices = ordered_choices(db, form_id, question_id)
        choice = next((item for item in choices if item.id == choice_id), None)
        if choice is None:
            raise missing("Choice")
        choice.label = label
        return draft(db, form)


def remove(
    db: Session, form_id: UUID, question_id: UUID, choice_id: UUID, revision: int
) -> Draft:
    with editing(db, form_id, revision) as form:
        remove_and_compact(
            db, ordered_choices(db, form_id, question_id), choice_id, "Choice"
        )
        return draft(db, form)


def reorder(
    db: Session, form_id: UUID, question_id: UUID, revision: int, ids: list[UUID]
) -> Draft:
    with editing(db, form_id, revision) as form:
        set_order(db, ordered_choices(db, form_id, question_id), ids)
        return draft(db, form)
