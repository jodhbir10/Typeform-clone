from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import JSON, CheckConstraint, ForeignKey, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class PublishedVersion(Base):
    __tablename__ = "published_versions"
    __table_args__ = (
        UniqueConstraint("form_id", "version_number"),
        CheckConstraint(
            "version_number > 0 AND draft_revision >= 0 AND schema_version > 0"
        ),
        CheckConstraint("json_type(snapshot) = 'object'"),
    )
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    form_id: Mapped[UUID] = mapped_column(ForeignKey("forms.id", ondelete="RESTRICT"))
    version_number: Mapped[int]
    draft_revision: Mapped[int]
    schema_version: Mapped[int] = mapped_column(default=1)
    snapshot: Mapped[dict[str, object]] = mapped_column(JSON)
    published_at: Mapped[datetime] = mapped_column(
        server_default=func.current_timestamp()
    )
