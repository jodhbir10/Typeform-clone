from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import JSON, Boolean, CheckConstraint, ForeignKey, Index, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Form(Base):
    __tablename__ = "forms"
    __table_args__ = (
        Index("ix_workspace", "owner_id", "deleted_at", "updated_at"),
        CheckConstraint("draft_revision >= 0"),
        CheckConstraint(
            "NOT is_published OR (slug IS NOT NULL AND deleted_at IS NULL)"
        ),
        CheckConstraint("length(trim(title)) > 0"),
    )
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    owner_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    title: Mapped[str]
    slug: Mapped[str | None] = mapped_column(unique=True)
    is_published: Mapped[bool] = mapped_column(
        Boolean(create_constraint=True), default=False
    )
    draft_revision: Mapped[int] = mapped_column(default=0)
    theme: Mapped[dict[str, str]] = mapped_column(JSON, default=dict)
    welcome_screen: Mapped[dict[str, str] | None] = mapped_column(
        JSON(none_as_null=True)
    )
    thank_you_screen: Mapped[dict[str, str]] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        server_default=func.current_timestamp()
    )
    updated_at: Mapped[datetime] = mapped_column(
        server_default=func.current_timestamp(), onupdate=func.current_timestamp()
    )
    deleted_at: Mapped[datetime | None]
