from uuid import UUID

from fastapi import APIRouter, Query

from app.dependencies import Database
from app.schemas.results import ResponseDetail, ResponsePage, Summary
from app.services import results, summaries

router = APIRouter(prefix="/creator/forms/{form_id}", tags=["Results"])


@router.get("/responses")
def responses(
    db: Database,
    form_id: UUID,
    page: int = Query(1, ge=1, le=2**31 - 1),
    page_size: int = Query(10, ge=1, le=100),
) -> ResponsePage:
    return results.responses(db, form_id, page, page_size)


@router.get("/responses/{response_id}")
def detail(db: Database, form_id: UUID, response_id: UUID) -> ResponseDetail:
    return results.detail(db, form_id, response_id)


@router.get("/summary")
def summary(db: Database, form_id: UUID) -> Summary:
    return summaries.summary(db, form_id)
