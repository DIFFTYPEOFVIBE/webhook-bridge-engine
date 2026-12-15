"""add_indexnow_failures_updated_at

Revision ID: 004_add_indexnow_failures_updated_at
Revises: 003_add_recipe_compatibility_columns
Create Date: 2026-12-15

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = '004_add_indexnow_failures_updated_at'
down_revision: Union[str, None] = '003_add_recipe_compatibility_columns'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'indexnow_batch_failures',
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=True)
    )


def downgrade() -> None:
    op.drop_column('indexnow_batch_failures', 'updated_at')
