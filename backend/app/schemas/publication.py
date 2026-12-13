from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.draft import Input, SaveDraft


class VersionInfo(BaseModel):
    version_number: int
    draft_revision: int
    published_at: datetime


class Publication(BaseModel):
    slug: str | None
    is_published: bool
    draft_revision: int
    latest: VersionInfo | None


class PublicForm(BaseModel):
    version_id: UUID
    token: str
    form: SaveDraft


class SubmittedAnswer(Input):
    question_id: UUID
    value: object


class Submission(Input):
    version_id: UUID
    token: str = Field(pattern="^[0-9a-f]{64}$")
    submission_key: UUID
    answers: list[SubmittedAnswer]


class Receipt(BaseModel):
    accepted: bool = True
