from datetime import UTC, datetime
from typing import Literal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import settings
from app.exceptions import ApiError
from app.models import Form, User
from app.schemas.draft import Draft, EditForm, FormPage
from app.services.drafts import (
    conflict,
    copy_question,
    draft,
    editing,
    get_form,
    read_questions,
    response_count,
    summary,
    visible,
)

Sort = Literal["updated_at", "title", "response_count"]


def list_forms(
    db: Session, search: str, page: int, page_size: int, sort: Sort, descending: bool
) -> FormPage:
    filters = [visible()]
    if search.strip():
        filters.append(Form.title.icontains(search.strip(), autoescape=True))
    total = db.scalar(select(func.count(Form.id)).where(*filters)) or 0
    count = response_count().label("response_count")
    order = {
        "updated_at": Form.updated_at,
        "title": func.lower(Form.title),
        "response_count": count,
    }[sort]
    query = (
        select(Form, count)
        .where(*filters)
        .order_by(order.desc() if descending else order.asc(), Form.id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return FormPage(
        items=[summary(form, n) for form, n in db.execute(query)],
        total=total,
        page=page,
        page_size=page_size,
    )


def create(db: Session, title: str) -> Draft:
    with db.begin():
        owner = db.scalar(
            select(User.id).where(User.email == settings.default_creator_email)
        )
        if owner is None:
            raise ApiError(
                503, "CREATOR_UNAVAILABLE", "The demo creator is not configured."
            )
        form = Form(owner_id=owner, title=title, updated_at=datetime.now(UTC))
        db.add(form)
        db.flush()
        return draft(db, form)


def get(db: Session, form_id: UUID) -> Draft:
    return draft(db, get_form(db, form_id))


def edit(db: Session, form_id: UUID, revision: int, data: EditForm) -> Draft:
    with editing(db, form_id, revision) as form:
        if data.title is not None:
            form.title = data.title
        if data.theme is not None:
            theme = dict(form.theme)
            for key, value in data.theme.model_dump(exclude_unset=True).items():
                if value is None:
                    theme.pop(key, None)
                else:
                    theme[key] = value
            form.theme = theme
        if "welcome_screen" in data.model_fields_set:
            form.welcome_screen = (
                (form.welcome_screen or {})
                | data.welcome_screen.model_dump(exclude_unset=True)
                if data.welcome_screen
                else None
            )
        if data.thank_you_screen is not None:
            form.thank_you_screen = (
                form.thank_you_screen
                | data.thank_you_screen.model_dump(exclude_unset=True)
            )
        return draft(db, form)


def remove(db: Session, form_id: UUID, revision: int) -> None:
    with editing(db, form_id, revision) as form:
        form.is_published = False
        form.deleted_at = datetime.now(UTC)


def duplicate(db: Session, form_id: UUID, revision: int) -> Draft:
    with db.begin():
        original = get_form(db, form_id)
        if original.draft_revision != revision:
            raise conflict()
        form = Form(
            owner_id=original.owner_id,
            title=f"{original.title} (copy)",
            theme=original.theme,
            welcome_screen=original.welcome_screen,
            thank_you_screen=original.thank_you_screen,
            updated_at=datetime.now(UTC),
        )
        db.add(form)
        db.flush()
        for question in read_questions(db, original.id):
            copy_question(db, question, form.id, question.position)
        return draft(db, form)
