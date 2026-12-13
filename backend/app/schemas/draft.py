from datetime import datetime
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    StringConstraints,
    model_validator,
)

QuestionType = Literal[
    "short_text",
    "long_text",
    "multiple_choice",
    "dropdown",
    "email",
    "number",
    "yes_no",
    "rating",
]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
Color = Annotated[str, Field(pattern=r"^#[0-9a-fA-F]{6}$")]
PositiveInt = Annotated[int, Field(strict=True, gt=0, le=2**63 - 1)]
Number = Annotated[float, Field(strict=True, allow_inf_nan=False)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Theme(Input):
    background: Color | None = None
    text: Color | None = None
    accent: Color | None = None
    font: Title | None = None


class Screen(Input):
    title: str = ""
    description: str = ""
    button: str = ""


class CreateForm(Input):
    title: Title


class EditForm(Input):
    title: Title | None = None
    theme: Theme | None = None
    welcome_screen: Screen | None = None
    thank_you_screen: Screen | None = None

    @model_validator(mode="after")
    def validate_patch(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("Supply at least one form field.")
        for key in ("title", "theme", "thank_you_screen"):
            if key in self.model_fields_set and getattr(self, key) is None:
                raise ValueError(f"{key} cannot be null.")
        return self


class ChoiceInput(Input):
    label: str


class Reorder(Input):
    ids: list[UUID]


class EditQuestion(Input):
    type: QuestionType | None = None
    title: str | None = None
    description: str | None = None
    required: StrictBool | None = None
    max_length: PositiveInt | None = None
    min_value: Number | None = None
    max_value: Number | None = None
    rating_scale: PositiveInt | None = None
    allow_multiple: StrictBool | None = None

    @model_validator(mode="after")
    def validate_patch(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("Supply at least one question field.")
        for key in ("type", "title", "required", "allow_multiple"):
            if key in self.model_fields_set and getattr(self, key) is None:
                raise ValueError(f"{key} cannot be null.")
        return self


class CreateQuestion(EditQuestion):
    type: QuestionType
    choices: list[ChoiceInput] = Field(default_factory=list)


class ChoiceView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    label: str
    position: int


class QuestionView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    type: QuestionType
    title: str
    description: str | None
    required: bool
    position: int
    max_length: int | None
    min_value: float | None
    max_value: float | None
    rating_scale: int | None
    allow_multiple: bool
    choices: list[ChoiceView] = Field(default_factory=list)


class FormSummary(BaseModel):
    id: UUID
    title: str
    is_published: bool
    draft_revision: int
    updated_at: datetime
    response_count: int


class Draft(FormSummary):
    theme: dict[str, str]
    welcome_screen: dict[str, str] | None
    thank_you_screen: dict[str, str]
    questions: list[QuestionView]


class FormPage(BaseModel):
    items: list[FormSummary]
    total: int
    page: int
    page_size: int


class FieldError(BaseModel):
    field: str
    message: str


class ErrorResponse(BaseModel):
    code: str
    message: str
    errors: list[FieldError]


class DraftChoice(ChoiceInput):
    id: UUID


class DraftQuestion(Input):
    id: UUID
    type: QuestionType
    title: str
    description: str | None
    required: StrictBool
    max_length: PositiveInt | None
    min_value: Number | None
    max_value: Number | None
    rating_scale: PositiveInt | None
    allow_multiple: StrictBool
    choices: list[DraftChoice]


class SaveDraft(Input):
    title: Title
    theme: Theme
    welcome_screen: Screen | None
    thank_you_screen: Screen
    questions: list[DraftQuestion]
