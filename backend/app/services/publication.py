import hmac
import secrets
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import Select, select, update
from sqlalchemy.orm import Session

from app.config import settings
from app.exceptions import ApiError, invalid, missing
from app.models import Form, PublishedVersion
from app.schemas.draft import SaveDraft
from app.schemas.publication import Publication, PublicForm, VersionInfo
from app.services.drafts import conflict, get_form, visible
from app.services.snapshot import snapshot_form


def versions_query(form_id: UUID) -> Select[PublishedVersion]:
    return (
        select(PublishedVersion)
        .where(PublishedVersion.form_id == form_id)
        .order_by(PublishedVersion.version_number.desc())
    )


def info(version: PublishedVersion) -> VersionInfo:
    return VersionInfo(
        version_number=version.version_number,
        draft_revision=version.draft_revision,
        published_at=version.published_at.replace(tzinfo=UTC),
    )


def history(db: Session, form_id: UUID) -> list[VersionInfo]:
    get_form(db, form_id)
    return [info(v) for v in db.scalars(versions_query(form_id))]


def status(db: Session, form_id: UUID) -> Publication:
    form = get_form(db, form_id)
    latest = db.scalar(versions_query(form_id).limit(1))
    return Publication(
        slug=form.slug,
        is_published=form.is_published,
        draft_revision=form.draft_revision,
        latest=info(latest) if latest else None,
    )


def check_publishable(form: SaveDraft) -> None:
    if not form.questions:
        raise invalid("questions", "Add a question before publishing.")
    for i, q in enumerate(form.questions):
        if not q.title.strip():
            raise invalid(
                f"questions.{i}.title", f"Enter a title for question {i + 1}."
            )
        if q.type in ("multiple_choice", "dropdown") and (
            not q.choices or any(not c.label.strip() for c in q.choices)
        ):
            raise invalid(
                f"questions.{i}.choices",
                f"Add choices and fill in each label for question {i + 1}.",
            )


def set_live(db: Session, form_id: UUID, revision: int, live: bool) -> Publication:
    with db.begin():
        # Take SQLite's writer lock before checking the version sequence.
        form = db.scalar(
            update(Form)
            .where(visible(), Form.id == form_id, Form.draft_revision == revision)
            .values(updated_at=datetime.now(UTC))
            .returning(Form)
        )
        if form is None:
            get_form(db, form_id)
            raise conflict()
        if live:
            snapshot = snapshot_form(db, form)
            check_publishable(SaveDraft.model_validate(snapshot))
            previous = db.scalar(versions_query(form.id).limit(1))
            form.slug = form.slug or secrets.token_urlsafe(18)
            db.add(
                PublishedVersion(
                    form_id=form.id,
                    draft_revision=revision,
                    version_number=previous.version_number + 1 if previous else 1,
                    snapshot=snapshot,
                )
            )
        form.is_published = live
        db.flush()
        return status(db, form_id)


def signature(slug: str, version_id: UUID) -> str:
    data = f"{slug}:{version_id}".encode()
    return hmac.digest(settings.signing_secret.encode(), data, "sha256").hex()


def open_form(db: Session, slug: str) -> Form:
    form = db.scalar(select(Form).where(Form.slug == slug))
    if form is None:
        raise missing("Form")
    if not form.is_published or form.deleted_at:
        raise ApiError(
            410, "FORM_CLOSED", "This form is no longer accepting responses."
        )
    return form


def fetch(db: Session, slug: str) -> PublicForm:
    form = open_form(db, slug)
    version = db.scalar(versions_query(form.id).limit(1))
    if version is None:
        raise missing("Form")
    return PublicForm(
        version_id=version.id,
        token=signature(slug, version.id),
        form=SaveDraft.model_validate(version.snapshot),
    )
