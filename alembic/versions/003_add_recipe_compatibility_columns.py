"""add_recipe_compatibility_columns

Revision ID: 003_add_recipe_compatibility_columns
Revises: 002_add_indexnow_retry_columns
Create Date: 2026-12-15

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = '003_add_recipe_compatibility_columns'
down_revision: Union[str, None] = '002_add_indexnow_retry_columns'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    dialect = bind.dialect.name

    op.add_column('integration_recipes', sa.Column('published_at', sa.DateTime(timezone=True), nullable=True))

    if dialect == 'postgresql':
        op.execute(
            """
            ALTER TABLE integration_recipes
            ADD COLUMN IF NOT EXISTS slug VARCHAR(160) GENERATED ALWAYS AS (source_slug || '-to-' || target_slug) STORED,
            ADD COLUMN IF NOT EXISTS title VARCHAR(250) GENERATED ALWAYS AS (source_name || ' → ' || target_name) STORED,
            ADD COLUMN IF NOT EXISTS status VARCHAR(20) GENERATED ALWAYS AS (
                CASE WHEN is_published IS TRUE THEN 'published' ELSE 'draft' END
            ) STORED;
            """
        )
        op.execute("UPDATE integration_recipes SET published_at = created_at WHERE published_at IS NULL")
    else:
        # SQLite dialect
        op.add_column('integration_recipes', sa.Column('slug', sa.String(length=160), nullable=True))
        op.add_column('integration_recipes', sa.Column('title', sa.String(length=250), nullable=True))
        op.add_column('integration_recipes', sa.Column('status', sa.String(length=20), nullable=True))
        op.execute("UPDATE integration_recipes SET slug = source_slug || '-to-' || target_slug, title = source_name || ' → ' || target_name, status = CASE WHEN is_published IN (1, TRUE) THEN 'published' ELSE 'draft' END, published_at = created_at")


def downgrade() -> None:
    bind = op.get_bind()
    dialect = bind.dialect.name

    if dialect == 'postgresql':
        op.execute(
            """
            ALTER TABLE integration_recipes
            DROP COLUMN IF EXISTS status,
            DROP COLUMN IF EXISTS title,
            DROP COLUMN IF EXISTS slug;
            """
        )
    else:
        op.drop_column('integration_recipes', 'status')
        op.drop_column('integration_recipes', 'title')
        op.drop_column('integration_recipes', 'slug')

    op.drop_column('integration_recipes', 'published_at')
