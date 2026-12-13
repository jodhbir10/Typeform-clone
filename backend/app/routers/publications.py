from uuid import UUID

from fastapi import APIRouter

from app.dependencies import Database, Revision
from app.schemas.publication import Publication, VersionInfo
from app.services import publication

router = APIRouter(prefix="/creator/forms/{form_id}", tags=["Publishing"])


@router.post("/publish", status_code=201)
def publish(db: Database, form_id: UUID, expected_revision: Revision) -> Publication:
    return publication.set_live(db, form_id, expected_revision, True)


@router.post("/unpublish")
def unpublish(db: Database, form_id: UUID, expected_revision: Revision) -> Publication:
    return publication.set_live(db, form_id, expected_revision, False)


@router.get("/publication")
def status(db: Database, form_id: UUID) -> Publication:
    return publication.status(db, form_id)


@router.get("/versions")
def versions(db: Database, form_id: UUID) -> list[VersionInfo]:
    return publication.history(db, form_id)
