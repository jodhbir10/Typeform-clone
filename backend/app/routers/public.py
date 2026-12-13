from fastapi import APIRouter, Response

from app.dependencies import Database
from app.schemas.publication import PublicForm, Receipt, Submission
from app.services import publication, submission

router = APIRouter(prefix="/public/forms/{slug}", tags=["Public forms"])


@router.get("")
def fetch(db: Database, slug: str, response: Response) -> PublicForm:
    response.headers["Cache-Control"] = "no-store"
    return publication.fetch(db, slug)


@router.post("/responses", status_code=201, responses={200: {"model": Receipt}})
def submit(db: Database, slug: str, data: Submission, response: Response) -> Receipt:
    if not submission.submit(db, slug, data):
        response.status_code = 200
    return Receipt()
