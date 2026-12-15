"""add_indexnow_performance_indexes

Revision ID: 005_add_indexnow_performance_indexes
Revises: 004_add_indexnow_failures_updated_at
Create Date: 2026-12-15

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = '005_add_indexnow_performance_indexes'
down_revision: Union[str, None] = '004_add_indexnow_failures_updated_at'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    dialect = bind.dialect.name

    if dialect == 'postgresql':
        op.execute(
            """
            ALTER TABLE indexnow_batch_failures
                ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
            """
        )
        op.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_indexnow_failures_unresolved_retry
                ON indexnow_batch_failures (next_retry_at, id)
                WHERE resolved_at IS NULL;
            """
        )
        op.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_integration_recipes_unsubmitted_published
                ON integration_recipes (published_at, id)
                WHERE status = 'published' AND indexnow_submitted_at IS NULL;
            """
        )
    else:
        # SQLite dialect compatibility for local tests
        op.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_indexnow_failures_unresolved_retry
                ON indexnow_batch_failures (next_retry_at, id)
                WHERE resolved_at IS NULL;
            """
        )
        op.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_integration_recipes_unsubmitted_published
                ON integration_recipes (published_at, id)
                WHERE status = 'published' AND indexnow_submitted_at IS NULL;
            """
        )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS idx_integration_recipes_unsubmitted_published")
    op.execute("DROP INDEX IF EXISTS idx_indexnow_failures_unresolved_retry")
