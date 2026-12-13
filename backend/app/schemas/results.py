from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.draft import QuestionType


class Column(BaseModel):
    id: UUID
    title: str
    type: QuestionType


class Row(BaseModel):
    id: UUID
    submitted_at: datetime
    version: int
    answers: dict[UUID, str | bool | float | int | list[str]] = Field(
        default_factory=dict
    )


class ResponsePage(BaseModel):
    title: str
    total: int
    versions: list[int]
    page: int
    page_size: int
    columns: list[Column]
    items: list[Row]


class ResponseDetail(BaseModel):
    title: str
    questions: list[Column]
    response: Row


class Bucket(BaseModel):
    label: str
    count: int = 0
    percentage: float = 0


class QuestionStats(Column):
    count: int = 0
    multiple: bool = False
    distribution: list[Bucket] = Field(default_factory=list)
    recent: list[str] = Field(default_factory=list)
    minimum: float | None = None
    maximum: float | None = None
    average: float | None = None
    scale: int | None = None


class Summary(BaseModel):
    title: str
    total: int
    questions: list[QuestionStats]
