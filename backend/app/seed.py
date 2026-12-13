"""Run with python -m app.seed after migrations."""

import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import seed_data
from app.config import settings
from app.database import engine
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
from app.services.snapshot import snapshot_form


def add_form(
    session: Session,
    owner: User,
    title: str,
    prompts: list[seed_data.Prompt],
    created: datetime,
    rows: list[tuple[object, ...]],
) -> Form:
    form = Form(
        owner_id=owner.id,
        title=title,
        created_at=created,
        updated_at=created,
        welcome_screen={"title": title, "button": "Start"},
        thank_you_screen={"title": "Thank you for your time!"},
        is_published=bool(rows),
        slug=secrets.token_urlsafe(18) if rows else None,
    )
    session.add(form)
    session.flush()
    questions = []
    choice_ids: dict[tuple[UUID, str], UUID] = {}
    for position, prompt in enumerate(prompts):
        question = Question(
            form_id=form.id,
            type=prompt.kind,
            title=prompt.title,
            required=prompt.required,
            position=position,
            max_length=100 if prompt.kind == "short_text" else None,
            rating_scale=5 if prompt.kind == "rating" else None,
            min_value=1 if prompt.kind == "number" else None,
            max_value=10 if prompt.kind == "number" else None,
            allow_multiple=prompt.kind == "multiple_choice",
        )
        session.add(question)
        session.flush()
        questions.append(question)
        for index, label in enumerate(prompt.choices):
            choice_id = uuid4()
            choice_ids[question.id, label] = choice_id
            session.add(
                Choice(
                    id=choice_id, question_id=question.id, label=label, position=index
                )
            )
    if not rows:
        return form

    version = PublishedVersion(
        form_id=form.id,
        version_number=1,
        draft_revision=form.draft_revision,
        snapshot=snapshot_form(session, form),
        published_at=created,
    )
    session.add(version)
    session.flush()
    for index, row in enumerate(rows, start=1):
        response = Response(
            published_version_id=version.id,
            submission_key=uuid4(),
            submitted_at=created + timedelta(hours=index * 9, minutes=index * 7),
        )
        session.add(response)
        session.flush()
        name, *remaining = row
        email = str(name).lower().replace(" ", ".") + "@example.com"
        for question, value in zip(questions, [name, email, *remaining], strict=True):
            add_answer(session, response, question, value, choice_ids)
    return form


def add_answer(
    session: Session,
    response: Response,
    question: Question,
    value: object,
    choice_ids: dict[tuple[UUID, str], UUID],
) -> None:
    if value is None:
        return
    answer = Answer(
        response_id=response.id,
        question_id=question.id,
        answer_type=question.type,
    )
    session.add(answer)
    if question.type in ("multiple_choice", "dropdown"):
        session.flush()
        labels = value if isinstance(value, list) else [value]
        for label in labels:
            session.add(
                AnswerChoice(
                    answer_id=answer.id,
                    choice_id=choice_ids[question.id, str(label)],
                )
            )
    elif question.type == "yes_no":
        assert isinstance(value, bool)
        answer.boolean_value = value
    elif question.type == "number":
        assert isinstance(value, int)
        answer.number_value = value
    elif question.type == "rating":
        assert isinstance(value, int)
        answer.rating_value = value
    else:
        answer.text_value = str(value)


def seed(session: Session) -> bool:
    # Every form ultimately belongs to a user. Never modify an existing workspace.
    if session.scalar(select(User.id).limit(1)) is not None:
        return False

    now = datetime.now(UTC).replace(tzinfo=None)
    creator = User(
        name="Demo Creator",
        email=settings.default_creator_email,
        created_at=now - timedelta(days=14),
    )
    session.add(creator)
    session.flush()
    add_form(
        session,
        creator,
        "Customer Feedback",
        seed_data.feedback,
        now - timedelta(days=10),
        list(seed_data.feedback_rows),
    )
    add_form(
        session,
        creator,
        "Event Registration",
        seed_data.event,
        now - timedelta(days=7),
        list(seed_data.event_rows),
    )
    add_form(session, creator, "Employee Engagement Survey", seed_data.draft, now, [])
    return True


if __name__ == "__main__":
    with Session(engine) as session, session.begin():
        created = seed(session)
    print(
        "Created demo workspace." if created else "Database already populated. Skipped."
    )
