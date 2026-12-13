from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Choice(Base):
    __tablename__ = "choices"
    __table_args__ = (
        UniqueConstraint("question_id", "position"),
        CheckConstraint("position >= 0"),
    )
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    question_id: Mapped[UUID] = mapped_column(
        ForeignKey("questions.id", ondelete="CASCADE")
    )
    label: Mapped[str]
    position: Mapped[int]
