from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.exceptions import missing
from app.models import Answer, AnswerChoice, PublishedVersion, Response
from app.schemas.draft import DraftQuestion, SaveDraft
from app.schemas.results import Column, ResponseDetail, ResponsePage, Row
from app.services.drafts import get_form
from app.services.publication import versions_query


def column(q: DraftQuestion) -> Column:
    return Column(id=q.id, title=q.title, type=q.type)


def snapshots(db: Session, form_id: UUID) -> dict[UUID, SaveDraft]:
    # Newest first so the first occurrence supplies the current heading.
    return {
        version.id: SaveDraft.model_validate(version.snapshot)
        for version in db.scalars(versions_query(form_id))
    }


def total(db: Session, form_id: UUID) -> int:
    return (
        db.scalar(
            select(func.count())
            .select_from(Response)
            .join(PublishedVersion)
            .where(PublishedVersion.form_id == form_id)
        )
        or 0
    )


def row(response: Response, version: int) -> Row:
    return Row(
        id=response.id,
        submitted_at=response.submitted_at.replace(tzinfo=UTC),
        version=version,
    )


def fill_answers(
    db: Session, rows: dict[UUID, Row], forms: dict[UUID, SaveDraft]
) -> None:
    if not rows:
        return
    # One joined read for the whole page, including multi-select answers.
    labels = {
        (version, choice.id): choice.label
        for version, draft in forms.items()
        for question in draft.questions
        for choice in question.choices
    }
    query = (
        select(Answer, Response.published_version_id, AnswerChoice.choice_id)
        .join(Response, Response.id == Answer.response_id)
        .outerjoin(AnswerChoice, AnswerChoice.answer_id == Answer.id)
        .where(Answer.response_id.in_(rows.keys()))
        .order_by(Answer.id, AnswerChoice.choice_id)
    )
    for answer, version_id, choice_id in db.execute(query):
        values = rows[answer.response_id].answers
        if choice_id is not None:
            selected = values.setdefault(answer.question_id, [])
            if isinstance(selected, list):
                selected.append(labels[version_id, choice_id])
        else:
            for value in (
                answer.boolean_value,
                answer.number_value,
                answer.rating_value,
                answer.text_value,
            ):
                if value is not None:
                    values[answer.question_id] = value
                    break


def responses(
    db: Session,
    form_id: UUID,
    page: int,
    page_size: int,
    search: str,
    days: int | None,
    version_filter: int | None,
) -> ResponsePage:
    form = get_form(db, form_id)
    forms = snapshots(db, form_id)
    columns: dict[UUID, Column] = {}
    for draft in forms.values():
        for q in draft.questions:
            columns.setdefault(q.id, column(q))
    versions = list(
        db.scalars(
            select(PublishedVersion.version_number)
            .where(PublishedVersion.form_id == form_id)
            .order_by(PublishedVersion.version_number.desc())
        )
    )
    query = (
        select(Response, PublishedVersion.version_number)
        .join(PublishedVersion)
        .where(PublishedVersion.form_id == form_id)
    )
    if search.strip():
        # EXISTS keeps one row per response even if several text fields match.
        match = select(Answer.id).where(
            Answer.response_id == Response.id,
            Answer.text_value.icontains(search.strip(), autoescape=True),
        )
        query = query.where(match.exists())
    if days:
        cutoff = datetime.now(UTC).replace(tzinfo=None) - timedelta(days=days)
        query = query.where(Response.submitted_at >= cutoff)
    if version_filter:
        query = query.where(PublishedVersion.version_number == version_filter)
    count = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    query = (
        query.order_by(Response.submitted_at.desc(), Response.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = {r.id: row(r, version) for r, version in db.execute(query)}
    fill_answers(db, rows, forms)
    return ResponsePage(
        title=form.title,
        total=count,
        versions=versions,
        page=page,
        page_size=page_size,
        columns=list(columns.values()),
        items=list(rows.values()),
    )


def detail(db: Session, form_id: UUID, response_id: UUID) -> ResponseDetail:
    get_form(db, form_id)
    record = db.execute(
        select(Response, PublishedVersion)
        .join(PublishedVersion)
        .where(PublishedVersion.form_id == form_id, Response.id == response_id)
    ).first()
    if record is None:
        raise missing("Response")
    response, version = record
    draft = SaveDraft.model_validate(version.snapshot)
    item = row(response, version.version_number)
    fill_answers(db, {item.id: item}, {version.id: draft})
    return ResponseDetail(
        title=draft.title, questions=[column(q) for q in draft.questions], response=item
    )
