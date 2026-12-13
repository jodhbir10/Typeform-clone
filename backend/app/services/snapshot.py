"""Copy public fields explicitly so private form metadata cannot leak into a snapshot."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Choice, Form, Question


def snapshot_form(session: Session, form: Form) -> dict[str, object]:
    questions = session.scalars(
        select(Question).where(Question.form_id == form.id).order_by(Question.position)
    )
    items = []
    for question in questions:
        choices = session.scalars(
            select(Choice)
            .where(Choice.question_id == question.id)
            .order_by(Choice.position)
        )
        items.append(
            {
                "id": str(question.id),
                "type": question.type,
                "title": question.title,
                "description": question.description,
                "required": question.required,
                "max_length": question.max_length,
                "min_value": question.min_value,
                "max_value": question.max_value,
                "rating_scale": question.rating_scale,
                "allow_multiple": question.allow_multiple,
                "choices": [
                    {"id": str(choice.id), "label": choice.label} for choice in choices
                ],
            }
        )
    return {
        "title": form.title,
        "theme": form.theme,
        "welcome_screen": form.welcome_screen,
        "thank_you_screen": form.thank_you_screen,
        "questions": items,
    }
