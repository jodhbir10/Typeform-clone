from uuid import UUID, uuid4

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Question(Base):
    __tablename__ = "questions"
    __table_args__ = (
        UniqueConstraint("form_id", "position"),
        CheckConstraint("position >= 0"),
        CheckConstraint(
            "type IN ('short_text','long_text','email','multiple_choice','dropdown','number','yes_no','rating')"
        ),
        CheckConstraint(
            "max_length IS NULL OR (max_length > 0 AND type IN ('short_text','long_text','email'))"
        ),
        CheckConstraint("min_value <= max_value"),
        CheckConstraint("type = 'number' OR (min_value IS NULL AND max_value IS NULL)"),
        CheckConstraint(
            "(type = 'rating' AND rating_scale IS NOT NULL AND rating_scale > 0) OR (type != 'rating' AND rating_scale IS NULL)"
        ),
        CheckConstraint("NOT allow_multiple OR type = 'multiple_choice'"),
    )
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    form_id: Mapped[UUID] = mapped_column(ForeignKey("forms.id", ondelete="CASCADE"))
    type: Mapped[str]
    title: Mapped[str] = mapped_column(default="")
    description: Mapped[str | None]
    required: Mapped[bool] = mapped_column(
        Boolean(create_constraint=True), default=False
    )
    position: Mapped[int]
    max_length: Mapped[int | None]
    min_value: Mapped[float | None]
    max_value: Mapped[float | None]
    rating_scale: Mapped[int | None]
    allow_multiple: Mapped[bool] = mapped_column(
        Boolean(create_constraint=True), default=False
    )
