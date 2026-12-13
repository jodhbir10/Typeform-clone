"""create draft and historical tables

Revision ID: 1d3f2ddfd3ad
Revises:
Create Date: 2026-12-13 10:02:05.087481

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "1d3f2ddfd3ad"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""

    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("email", sa.String(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("email"),
    )
    op.create_table(
        "forms",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(), nullable=False),
        sa.Column("slug", sa.String(), nullable=True),
        sa.Column("is_published", sa.Boolean(create_constraint=True), nullable=False),
        sa.Column("draft_revision", sa.Integer(), nullable=False),
        sa.Column("theme", sa.JSON(), nullable=False),
        sa.Column("welcome_screen", sa.JSON(none_as_null=True), nullable=True),
        sa.Column("thank_you_screen", sa.JSON(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.Column("deleted_at", sa.DateTime(), nullable=True),
        sa.CheckConstraint(
            "NOT is_published OR (slug IS NOT NULL AND deleted_at IS NULL)"
        ),
        sa.CheckConstraint("draft_revision >= 0"),
        sa.CheckConstraint("length(trim(title)) > 0"),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slug"),
    )
    with op.batch_alter_table("forms", schema=None) as batch_op:
        batch_op.create_index(
            "ix_workspace", ["owner_id", "deleted_at", "updated_at"], unique=False
        )

    op.create_table(
        "published_versions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("form_id", sa.Uuid(), nullable=False),
        sa.Column("version_number", sa.Integer(), nullable=False),
        sa.Column("draft_revision", sa.Integer(), nullable=False),
        sa.Column("schema_version", sa.Integer(), nullable=False),
        sa.Column("snapshot", sa.JSON(), nullable=False),
        sa.Column(
            "published_at",
            sa.DateTime(),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.CheckConstraint("json_type(snapshot) = 'object'"),
        sa.CheckConstraint(
            "version_number > 0 AND draft_revision >= 0 AND schema_version > 0"
        ),
        sa.ForeignKeyConstraint(["form_id"], ["forms.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("form_id", "version_number"),
    )
    op.create_table(
        "questions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("form_id", sa.Uuid(), nullable=False),
        sa.Column("type", sa.String(), nullable=False),
        sa.Column("title", sa.String(), nullable=False),
        sa.Column("description", sa.String(), nullable=True),
        sa.Column("required", sa.Boolean(create_constraint=True), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("max_length", sa.Integer(), nullable=True),
        sa.Column("min_value", sa.Double(), nullable=True),
        sa.Column("max_value", sa.Double(), nullable=True),
        sa.Column("rating_scale", sa.Integer(), nullable=True),
        sa.Column("allow_multiple", sa.Boolean(create_constraint=True), nullable=False),
        sa.CheckConstraint(
            "(type = 'rating' AND rating_scale IS NOT NULL AND rating_scale > 0) OR (type != 'rating' AND rating_scale IS NULL)"
        ),
        sa.CheckConstraint("NOT allow_multiple OR type = 'multiple_choice'"),
        sa.CheckConstraint(
            "max_length IS NULL OR (max_length > 0 AND type IN ('short_text','long_text','email'))"
        ),
        sa.CheckConstraint(
            "type = 'number' OR (min_value IS NULL AND max_value IS NULL)"
        ),
        sa.CheckConstraint(
            "type IN ('short_text','long_text','email','multiple_choice','dropdown','number','yes_no','rating')"
        ),
        sa.CheckConstraint("min_value <= max_value"),
        sa.CheckConstraint("position >= 0"),
        sa.ForeignKeyConstraint(["form_id"], ["forms.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("form_id", "position"),
    )
    op.create_table(
        "choices",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("question_id", sa.Uuid(), nullable=False),
        sa.Column("label", sa.String(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.CheckConstraint("position >= 0"),
        sa.ForeignKeyConstraint(["question_id"], ["questions.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("question_id", "position"),
    )
    op.create_table(
        "responses",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("published_version_id", sa.Uuid(), nullable=False),
        sa.Column("submission_key", sa.Uuid(), nullable=False),
        sa.Column(
            "submitted_at",
            sa.DateTime(),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["published_version_id"], ["published_versions.id"], ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("published_version_id", "submission_key"),
    )
    with op.batch_alter_table("responses", schema=None) as batch_op:
        batch_op.create_index(
            "ix_recent_responses",
            ["published_version_id", "submitted_at", "id"],
            unique=False,
        )

    op.create_table(
        "answers",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("response_id", sa.Uuid(), nullable=False),
        sa.Column("question_id", sa.Uuid(), nullable=False),
        sa.Column("answer_type", sa.String(), nullable=False),
        sa.Column("text_value", sa.String(), nullable=True),
        sa.Column("number_value", sa.Double(), nullable=True),
        sa.Column("boolean_value", sa.Boolean(create_constraint=True), nullable=True),
        sa.Column("rating_value", sa.Integer(), nullable=True),
        sa.CheckConstraint(
            "\n        (answer_type IN ('short_text','long_text','email') AND text_value IS NOT NULL)\n        OR (answer_type = 'number' AND number_value IS NOT NULL)\n        OR (answer_type = 'yes_no' AND boolean_value IS NOT NULL)\n        OR (answer_type = 'rating' AND rating_value IS NOT NULL AND rating_value > 0)\n        OR answer_type IN ('multiple_choice','dropdown')\n        "
        ),
        sa.CheckConstraint(
            "\n        (text_value IS NOT NULL) + (number_value IS NOT NULL) +\n        (boolean_value IS NOT NULL) + (rating_value IS NOT NULL)\n        = CASE WHEN answer_type IN ('multiple_choice','dropdown') THEN 0 ELSE 1 END\n        "
        ),
        sa.ForeignKeyConstraint(["response_id"], ["responses.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("response_id", "question_id"),
    )
    with op.batch_alter_table("answers", schema=None) as batch_op:
        batch_op.create_index(
            "ix_answer_type", ["question_id", "answer_type"], unique=False
        )

    op.create_table(
        "answer_choices",
        sa.Column("answer_id", sa.Uuid(), nullable=False),
        sa.Column("choice_id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(["answer_id"], ["answers.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("answer_id", "choice_id"),
    )
    with op.batch_alter_table("answer_choices", schema=None) as batch_op:
        batch_op.create_index(
            batch_op.f("ix_answer_choices_choice_id"), ["choice_id"], unique=False
        )

    for operation in ("UPDATE", "DELETE"):
        op.execute(f"""
            CREATE TRIGGER prevent_version_{operation}
            BEFORE {operation} ON published_versions
            BEGIN
                SELECT RAISE(ABORT, 'Published snapshots are immutable');
            END
        """)


def downgrade() -> None:
    """Downgrade schema."""

    with op.batch_alter_table("answer_choices", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_answer_choices_choice_id"))

    op.drop_table("answer_choices")
    with op.batch_alter_table("answers", schema=None) as batch_op:
        batch_op.drop_index("ix_answer_type")

    op.drop_table("answers")
    with op.batch_alter_table("responses", schema=None) as batch_op:
        batch_op.drop_index("ix_recent_responses")

    op.drop_table("responses")
    op.drop_table("choices")
    op.drop_table("questions")
    op.drop_table("published_versions")
    with op.batch_alter_table("forms", schema=None) as batch_op:
        batch_op.drop_index("ix_workspace")

    op.drop_table("forms")
    op.drop_table("users")
