from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Query

from app.dependencies import Database, Revision
from app.schemas.draft import CreateForm, Draft, EditForm, FormPage, SaveDraft
from app.services import autosave
from app.services import form_service as forms

router = APIRouter(prefix="/creator/forms", tags=["Forms"])


@router.get("")
def list_forms(
    db: Database,
    search: str = "",
    page: Annotated[int, Query(ge=1, le=2**31 - 1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    sort: forms.Sort = "updated_at",
    direction: Literal["asc", "desc"] = "desc",
) -> FormPage:
    return forms.list_forms(db, search, page, page_size, sort, direction == "desc")


@router.post("", status_code=201)
def create(db: Database, data: CreateForm) -> Draft:
    return forms.create(db, data.title)


@router.get("/{form_id}")
def get(db: Database, form_id: UUID) -> Draft:
    return forms.get(db, form_id)


@router.patch("/{form_id}")
def edit(
    db: Database, form_id: UUID, expected_revision: Revision, data: EditForm
) -> Draft:
    return forms.edit(db, form_id, expected_revision, data)


@router.delete("/{form_id}", status_code=204)
def remove(db: Database, form_id: UUID, expected_revision: Revision) -> None:
    forms.remove(db, form_id, expected_revision)


@router.post("/{form_id}/duplicate", status_code=201)
def duplicate(db: Database, form_id: UUID, expected_revision: Revision) -> Draft:
    return forms.duplicate(db, form_id, expected_revision)


@router.put("/{form_id}/draft")
def save_draft(
    db: Database, form_id: UUID, expected_revision: Revision, data: SaveDraft
) -> Draft:
    return autosave.save(db, form_id, expected_revision, data)
