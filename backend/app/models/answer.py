from uuid import UUID, uuid4

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Answer(Base):
    __tablename__ = "answers"
    __table_args__ = (
        UniqueConstraint("response_id", "question_id"),
        Index("ix_answer_type", "question_id", "answer_type"),
        CheckConstraint("""
        (text_value IS NOT NULL) + (number_value IS NOT NULL) +
        (boolean_value IS NOT NULL) + (rating_value IS NOT NULL)
        = CASE WHEN answer_type IN ('multiple_choice','dropdown') THEN 0 ELSE 1 END
        """),
        CheckConstraint("""
        (answer_type IN ('short_text','long_text','email') AND text_value IS NOT NULL)
        OR (answer_type = 'number' AND number_value IS NOT NULL)
        OR (answer_type = 'yes_no' AND boolean_value IS NOT NULL)
        OR (answer_type = 'rating' AND rating_value IS NOT NULL AND rating_value > 0)
        OR answer_type IN ('multiple_choice','dropdown')
        """),
    )
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    response_id: Mapped[UUID] = mapped_column(
        ForeignKey("responses.id", ondelete="CASCADE")
    )
    # Historical identifiers refer to the response's snapshot, independent of draft rows.
    question_id: Mapped[UUID]
    answer_type: Mapped[str]
    text_value: Mapped[str | None]
    number_value: Mapped[float | None]
    boolean_value: Mapped[bool | None] = mapped_column(Boolean(create_constraint=True))
    rating_value: Mapped[int | None]


class AnswerChoice(Base):
    __tablename__ = "answer_choices"
    answer_id: Mapped[UUID] = mapped_column(
        ForeignKey("answers.id", ondelete="CASCADE"), primary_key=True
    )
    choice_id: Mapped[UUID] = mapped_column(primary_key=True, index=True)
