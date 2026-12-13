"""Reconcile the complete editor state in one revision-checked transaction."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.exceptions import invalid
from app.models import Choice, Question
from app.schemas.draft import Draft, SaveDraft
from app.services.drafts import draft, editing
from app.services.question_service import CHOICE_TYPES, validate


def save(db: Session, form_id: UUID, revision: int, data: SaveDraft) -> Draft:
    with editing(db, form_id, revision) as form:
        form.title = data.title
        form.theme = data.theme.model_dump(exclude_none=True)
        form.welcome_screen = (
            data.welcome_screen.model_dump(exclude_unset=True)
            if data.welcome_screen
            else None
        )
        form.thank_you_screen = data.thank_you_screen.model_dump(exclude_unset=True)

        question_ids = [item.id for item in data.questions]
        choice_ids = [c.id for item in data.questions for c in item.choices]
        if len(set(question_ids)) != len(question_ids) or len(set(choice_ids)) != len(
            choice_ids
        ):
            raise invalid("questions", "Question and choice IDs must be unique.")

        # Reserve space for reordering without colliding with the unique position keys.
        questions = {
            q.id: q
            for q in db.scalars(select(Question).where(Question.form_id == form_id))
        }
        choices = {
            c.id: c
            for c in db.scalars(
                select(Choice).join(Question).where(Question.form_id == form_id)
            )
        }
        new_questions = set(question_ids) - questions.keys()
        new_choices = set(choice_ids) - choices.keys()
        if new_questions and db.scalar(
            select(Question.id).where(Question.id.in_(new_questions))
        ):
            raise invalid("questions", "Question ID already in use.")
        if new_choices and db.scalar(
            select(Choice.id).where(Choice.id.in_(new_choices))
        ):
            raise invalid("choices", "Choice ID already in use.")
        for old_choice in choices.values():
            if old_choice.id not in choice_ids:
                db.delete(old_choice)
            else:
                old_choice.position += len(choices) + len(choice_ids)
        db.flush()
        for old_question in questions.values():
            if old_question.id not in question_ids:
                db.delete(old_question)
            else:
                old_question.position += len(questions) + len(question_ids)
        db.flush()

        for position, item in enumerate(data.questions):
            question = questions.get(item.id)
            if question is None:
                question = Question(id=item.id, form_id=form.id)
                db.add(question)
            question.position = position
            for field, value in item.model_dump(exclude={"choices", "id"}).items():
                setattr(question, field, value)
            validate(question)
            if item.choices and item.type not in CHOICE_TYPES:
                raise invalid("choices", "Only choice questions may have options.")
        db.flush()
        for item in data.questions:
            for index, option in enumerate(item.choices):
                choice = choices.get(option.id)
                if choice is None:
                    choice = Choice(id=option.id, question_id=item.id)
                    db.add(choice)
                elif choice.question_id != item.id:
                    raise invalid("choices", "An option cannot move between questions.")
                choice.position = index
                choice.label = option.label
        return draft(db, form)
