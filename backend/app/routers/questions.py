from uuid import UUID

from fastapi import APIRouter

from app.dependencies import Database, Revision
from app.schemas.draft import (
    ChoiceInput,
    ChoiceView,
    CreateQuestion,
    Draft,
    EditQuestion,
    QuestionView,
    Reorder,
)
from app.services import choice_service as choices
from app.services import question_service as questions

router = APIRouter(prefix="/creator/forms/{form_id}/questions", tags=["Questions"])


@router.get("")
def list_questions(db: Database, form_id: UUID) -> list[QuestionView]:
    return questions.questions(db, form_id)


@router.post("", status_code=201)
def add_question(
    db: Database, form_id: UUID, expected_revision: Revision, data: CreateQuestion
) -> Draft:
    return questions.create(db, form_id, expected_revision, data)


@router.put("/reorder")
def reorder_questions(
    db: Database, form_id: UUID, expected_revision: Revision, data: Reorder
) -> Draft:
    return questions.reorder(db, form_id, expected_revision, data.ids)


@router.get("/{question_id}")
def get_question(db: Database, form_id: UUID, question_id: UUID) -> QuestionView:
    return questions.detail(db, form_id, question_id)


@router.patch("/{question_id}")
def edit_question(
    db: Database,
    form_id: UUID,
    question_id: UUID,
    expected_revision: Revision,
    data: EditQuestion,
) -> Draft:
    return questions.edit(db, form_id, question_id, expected_revision, data)


@router.delete("/{question_id}")
def delete_question(
    db: Database, form_id: UUID, question_id: UUID, expected_revision: Revision
) -> Draft:
    return questions.remove(db, form_id, question_id, expected_revision)


@router.post("/{question_id}/duplicate", status_code=201)
def duplicate_question(
    db: Database, form_id: UUID, question_id: UUID, expected_revision: Revision
) -> Draft:
    return questions.duplicate(db, form_id, question_id, expected_revision)


@router.get("/{question_id}/choices")
def list_choices(db: Database, form_id: UUID, question_id: UUID) -> list[ChoiceView]:
    return questions.detail(db, form_id, question_id).choices


@router.post("/{question_id}/choices", status_code=201)
def add_choice(
    db: Database,
    form_id: UUID,
    question_id: UUID,
    expected_revision: Revision,
    data: ChoiceInput,
) -> Draft:
    return choices.create(db, form_id, question_id, expected_revision, data.label)


@router.put("/{question_id}/choices/reorder")
def reorder_choices(
    db: Database,
    form_id: UUID,
    question_id: UUID,
    expected_revision: Revision,
    data: Reorder,
) -> Draft:
    return choices.reorder(db, form_id, question_id, expected_revision, data.ids)


@router.patch("/{question_id}/choices/{choice_id}")
def edit_choice(
    db: Database,
    form_id: UUID,
    question_id: UUID,
    choice_id: UUID,
    expected_revision: Revision,
    data: ChoiceInput,
) -> Draft:
    return choices.edit(
        db, form_id, question_id, choice_id, expected_revision, data.label
    )


@router.delete("/{question_id}/choices/{choice_id}")
def delete_choice(
    db: Database,
    form_id: UUID,
    question_id: UUID,
    choice_id: UUID,
    expected_revision: Revision,
) -> Draft:
    return choices.remove(db, form_id, question_id, choice_id, expected_revision)
