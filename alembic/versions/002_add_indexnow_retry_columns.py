"""add_indexnow_retry_columns

Revision ID: 002_add_indexnow_retry_columns
Revises: 001_initial_schema
Create Date: 2026-12-15

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = '002_add_indexnow_retry_columns'
down_revision: Union[str, None] = '001_initial_schema'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("ALTER TABLE alembic_version ALTER COLUMN version_num TYPE VARCHAR(128)")

    op.add_column('indexnow_batch_failures', sa.Column('batch_key', sa.String(length=120), nullable=True))
    op.add_column('indexnow_batch_failures', sa.Column('max_attempts', sa.Integer(), nullable=False, server_default='5'))
    op.add_column('indexnow_batch_failures', sa.Column('error_message', sa.Text(), nullable=True))
    op.add_column('indexnow_batch_failures', sa.Column('next_retry_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('indexnow_batch_failures', sa.Column('last_attempt_at', sa.DateTime(timezone=True), nullable=True))
    op.create_index('idx_indexnow_failures_next_retry', 'indexnow_batch_failures', ['next_retry_at'])


def downgrade() -> None:
    op.drop_index('idx_indexnow_failures_next_retry', table_name='indexnow_batch_failures')
    op.drop_column('indexnow_batch_failures', 'last_attempt_at')
    op.drop_column('indexnow_batch_failures', 'next_retry_at')
    op.drop_column('indexnow_batch_failures', 'error_message')
    op.drop_column('indexnow_batch_failures', 'max_attempts')
    op.drop_column('indexnow_batch_failures', 'batch_key')
