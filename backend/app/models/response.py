from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import ForeignKey, Index, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Response(Base):
    __tablename__ = "responses"
    __table_args__ = (
        UniqueConstraint("published_version_id", "submission_key"),
        Index("ix_recent_responses", "published_version_id", "submitted_at", "id"),
    )
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    published_version_id: Mapped[UUID] = mapped_column(
        ForeignKey("published_versions.id", ondelete="RESTRICT")
    )
    submission_key: Mapped[UUID]
    submitted_at: Mapped[datetime] = mapped_column(
        server_default=func.current_timestamp()
    )
