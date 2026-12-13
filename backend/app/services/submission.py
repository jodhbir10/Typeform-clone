import hmac
import math
import sys
from uuid import UUID

from email_validator import EmailNotValidError, validate_email
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.exceptions import ApiError, invalid
from app.models import Answer, AnswerChoice, Form, PublishedVersion, Response
from app.schemas.draft import DraftQuestion, SaveDraft
from app.schemas.publication import Submission, SubmittedAnswer
from app.services.publication import open_form, signature

type Value = str | bool | int | float | list[str]


def validate_value(q: DraftQuestion, value: object) -> Value | None:
    field = f"answers.{q.id}"
    text = q.type in ("email", "short_text", "long_text")
    choices = q.type in ("multiple_choice", "dropdown")
    if (
        value is None
        or (text and isinstance(value, str) and not value.strip())
        or (choices and value == [])
    ):
        if q.required:
            raise invalid(field, "Please answer this question.")
        return None
    if text:
        if not isinstance(value, str):
            raise invalid(field, "Enter text.")
        if q.max_length and len(value) > q.max_length:
            raise invalid(field, f"Use at most {q.max_length} characters.")
        if q.type == "email":
            try:
                validate_email(value, check_deliverability=False)
            except EmailNotValidError as exc:
                raise invalid(field, "Enter a valid email address.") from exc
        return value
    if choices:
        allowed = {str(c.id) for c in q.choices}
        if not isinstance(value, list) or not all(
            isinstance(v, str) and v in allowed for v in value
        ):
            raise invalid(field, "Select an available option.")
        if len(value) != len(set(value)) or (not q.allow_multiple and len(value) > 1):
            raise invalid(field, "Check the number of selections.")
        return sorted(value)
    if q.type == "yes_no":
        if not isinstance(value, bool):
            raise invalid(field, "Choose Yes or No.")
        return value
    if q.type == "rating":
        if type(value) is not int or not 1 <= value <= (q.rating_scale or 0):
            raise invalid(field, f"Choose a rating from 1 to {q.rating_scale}.")
        return value
    if (
        not isinstance(value, (int, float))
        or isinstance(value, bool)
        or abs(value) > sys.float_info.max
        or not math.isfinite(value)
    ):
        raise invalid(field, "Enter a finite number.")
    if q.min_value is not None and value < q.min_value:
        raise invalid(field, f"Enter at least {q.min_value:g}.")
    if q.max_value is not None and value > q.max_value:
        raise invalid(field, f"Enter at most {q.max_value:g}.")
    return float(value)


def validate_answers(
    form: SaveDraft, answers: list[SubmittedAnswer]
) -> dict[UUID, Value]:
    questions = {q.id: q for q in form.questions}
    supplied: dict[UUID, object] = {}
    for item in answers:
        if item.question_id not in questions or item.question_id in supplied:
            raise invalid(
                f"answers.{item.question_id}", "Unknown or repeated question."
            )
        supplied[item.question_id] = item.value
    values = {}
    for q in form.questions:
        value = validate_value(q, supplied.get(q.id))
        if value is not None:
            values[q.id] = value
    return values


def previous_answers(db: Session, response: Response) -> dict[UUID, Value]:
    result: dict[UUID, Value] = {}
    for answer in db.scalars(select(Answer).where(Answer.response_id == response.id)):
        if answer.answer_type in ("multiple_choice", "dropdown"):
            ids = db.scalars(
                select(AnswerChoice.choice_id).where(
                    AnswerChoice.answer_id == answer.id
                )
            )
            result[answer.question_id] = sorted(str(key) for key in ids)
        else:
            for value in (
                answer.text_value,
                answer.boolean_value,
                answer.number_value,
                answer.rating_value,
            ):
                if value is not None:
                    result[answer.question_id] = value
    return result


def store_answers(
    db: Session, form: SaveDraft, response: Response, values: dict[UUID, Value]
) -> None:
    for q in form.questions:
        if q.id not in values:
            continue
        answer = Answer(response_id=response.id, question_id=q.id, answer_type=q.type)
        db.add(answer)
        value = values[q.id]
        if isinstance(value, list):
            db.flush()
            for choice in value:
                db.add(AnswerChoice(answer_id=answer.id, choice_id=UUID(choice)))
        elif isinstance(value, str):
            answer.text_value = value
        elif isinstance(value, bool):
            answer.boolean_value = value
        elif q.type == "rating":
            answer.rating_value = int(value)
        else:
            answer.number_value = value


def submit(db: Session, slug: str, data: Submission) -> bool:
    if not hmac.compare_digest(data.token, signature(slug, data.version_id)):
        raise invalid("token", "This version link is invalid. Reopen the form.")
    with db.begin():
        # Serialize submissions and closure on SQLite without changing the draft.
        db.execute(
            update(Form).where(Form.slug == slug).values(is_published=Form.is_published)
        )
        form = open_form(db, slug)
        version = db.get(PublishedVersion, data.version_id)
        if not version or version.form_id != form.id:
            raise invalid("version_id", "Unknown version.")
        snapshot = SaveDraft.model_validate(version.snapshot)
        values = validate_answers(snapshot, data.answers)
        existing = db.scalar(
            select(Response).where(
                Response.published_version_id == version.id,
                Response.submission_key == data.submission_key,
            )
        )
        if existing:
            if previous_answers(db, existing) != values:
                raise ApiError(
                    409,
                    "SUBMISSION_CONFLICT",
                    "This submission was already accepted with different answers.",
                )
            return False
        response = Response(
            published_version_id=version.id, submission_key=data.submission_key
        )
        db.add(response)
        db.flush()
        store_answers(db, snapshot, response, values)
        return True
