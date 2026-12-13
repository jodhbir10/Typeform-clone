from uuid import UUID

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.exceptions import invalid, missing
from app.models import Choice, Question
from app.schemas.draft import CreateQuestion, Draft, EditQuestion, QuestionView
from app.services.drafts import copy_question, draft, editing, get_form, read_questions

CHOICE_TYPES = {"multiple_choice", "dropdown"}
TEXT_TYPES = {"short_text", "long_text", "email"}


def questions(db: Session, form_id: UUID) -> list[QuestionView]:
    get_form(db, form_id)
    return read_questions(db, form_id)


def detail(db: Session, form_id: UUID, question_id: UUID) -> QuestionView:
    for item in questions(db, form_id):
        if item.id == question_id:
            return item
    raise missing("Question")


def find_question(db: Session, form_id: UUID, question_id: UUID) -> Question:
    item = db.scalar(
        select(Question).where(Question.form_id == form_id, Question.id == question_id)
    )
    if item is None:
        raise missing("Question")
    return item


def validate(question: Question) -> None:
    if question.type not in TEXT_TYPES and question.max_length is not None:
        raise invalid("max_length", "Only text and email questions support this limit.")
    if question.type != "number":
        if question.min_value is not None:
            raise invalid("min_value", "Only numbers support a minimum.")
        if question.max_value is not None:
            raise invalid("max_value", "Only numbers support a maximum.")
    if (
        question.min_value is not None
        and question.max_value is not None
        and question.min_value > question.max_value
    ):
        raise invalid("max_value", "Maximum must be at least the minimum.")
    if question.type == "rating" and question.rating_scale is None:
        raise invalid("rating_scale", "A rating needs a scale.")
    if question.type != "rating" and question.rating_scale is not None:
        raise invalid("rating_scale", "Only ratings support a scale.")
    if question.allow_multiple and question.type != "multiple_choice":
        raise invalid(
            "allow_multiple", "Only multiple choice supports multiple selections."
        )


def apply_settings(item: Question, data: EditQuestion) -> None:
    # Reset obsolete settings before applying explicit edits. Validate the merged state.
    if data.type and item.type != data.type:
        if data.type not in TEXT_TYPES:
            item.max_length = None
        if data.type != "number":
            item.min_value = None
            item.max_value = None
        item.rating_scale = 5 if data.type == "rating" else None
        item.allow_multiple = False
    for key, value in data.model_dump(exclude_unset=True, exclude={"choices"}).items():
        setattr(item, key, value)
    validate(item)


def create(db: Session, form_id: UUID, revision: int, data: CreateQuestion) -> Draft:
    with editing(db, form_id, revision) as form:
        if data.choices and data.type not in CHOICE_TYPES:
            raise invalid("choices", "This question type does not support choices.")
        count = db.scalar(
            select(func.count(Question.id)).where(Question.form_id == form.id)
        )
        question = Question(form_id=form.id, position=count)
        apply_settings(question, data)
        db.add(question)
        db.flush()
        for index, choice in enumerate(data.choices):
            db.add(Choice(question_id=question.id, position=index, label=choice.label))
        return draft(db, form)


def edit(
    db: Session, form_id: UUID, question_id: UUID, revision: int, data: EditQuestion
) -> Draft:
    with editing(db, form_id, revision) as form:
        question = find_question(db, form.id, question_id)
        had_choices = question.type in CHOICE_TYPES
        apply_settings(question, data)
        if had_choices and question.type not in CHOICE_TYPES:
            db.execute(delete(Choice).where(Choice.question_id == question.id))
        return draft(db, form)


def duplicate(db: Session, form_id: UUID, question_id: UUID, revision: int) -> Draft:
    with editing(db, form_id, revision) as form:
        items = read_questions(db, form_id)
        source = next((q for q in items if q.id == question_id), None)
        if source is None:
            raise missing("Question")
        copy_question(db, source, form.id, len(items))
        return draft(db, form)


def set_order[Row: (Question, Choice)](
    db: Session, rows: list[Row], ids: list[UUID]
) -> None:
    by_id = {row.id: row for row in rows}
    if len(ids) != len(rows) or set(ids) != set(by_id):
        raise invalid("ids", "Include each existing ID exactly once.")
    # SQLite checks uniqueness on each write. Vacate all target positions before swaps.
    offset = max((row.position for row in rows), default=-1) + 1
    for row in rows:
        row.position += offset
    db.flush()
    for position, key in enumerate(ids):
        by_id[key].position = position
    db.flush()


def remove_and_compact[Row: (Question, Choice)](
    db: Session, rows: list[Row], key: UUID, resource: str
) -> None:
    item = next((row for row in rows if row.id == key), None)
    if item is None:
        raise missing(resource)
    db.delete(item)
    db.flush()
    rows.remove(item)
    set_order(db, rows, [row.id for row in rows])


def ordered_questions(db: Session, form_id: UUID) -> list[Question]:
    return list(
        db.scalars(
            select(Question)
            .where(Question.form_id == form_id)
            .order_by(Question.position)
        )
    )


def remove(db: Session, form_id: UUID, question_id: UUID, revision: int) -> Draft:
    with editing(db, form_id, revision) as form:
        remove_and_compact(db, ordered_questions(db, form.id), question_id, "Question")
        return draft(db, form)


def reorder(db: Session, form_id: UUID, revision: int, ids: list[UUID]) -> Draft:
    with editing(db, form_id, revision) as form:
        set_order(db, ordered_questions(db, form.id), ids)
        return draft(db, form)
