"""initial_schema

Revision ID: 001_initial_schema
Revises: 
Create Date: 2026-12-15

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = '001_initial_schema'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. integration_recipes
    op.create_table(
        'integration_recipes',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('source_slug', sa.String(length=80), nullable=False),
        sa.Column('source_name', sa.String(length=120), nullable=False),
        sa.Column('target_slug', sa.String(length=80), nullable=False),
        sa.Column('target_name', sa.String(length=120), nullable=False),
        sa.Column('category', sa.String(length=64), nullable=False),
        sa.Column('summary', sa.Text(), nullable=False),
        sa.Column('field_mappings', sa.JSON().with_variant(postgresql.JSONB(), 'postgresql'), nullable=False),
        sa.Column('sample_payload', sa.JSON().with_variant(postgresql.JSONB(), 'postgresql'), nullable=False),
        sa.Column('is_published', sa.Boolean(), nullable=False, server_default=sa.text('true')),
        sa.Column('indexnow_submitted_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('source_slug', 'target_slug', name='uq_integration_pair')
    )
    op.create_index('ix_integration_recipes_published_pair', 'integration_recipes', ['is_published', 'source_slug', 'target_slug'])

    # 2. webhook_endpoints
    op.create_table(
        'webhook_endpoints',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('tenant_id', sa.Uuid(), nullable=False),
        sa.Column('recipe_id', sa.Uuid(), nullable=True),
        sa.Column('ingest_token', sa.String(length=96), nullable=False),
        sa.Column('target_url', sa.Text(), nullable=False),
        sa.Column('signing_secret_hash', sa.String(length=128), nullable=False),
        sa.Column('transform_config', sa.JSON().with_variant(postgresql.JSONB(), 'postgresql'), nullable=False),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default=sa.text('true')),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['recipe_id'], ['integration_recipes.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('ingest_token')
    )
    op.create_index('ix_webhook_endpoints_tenant_id', 'webhook_endpoints', ['tenant_id'])
    op.create_index('ix_webhook_endpoints_recipe_id', 'webhook_endpoints', ['recipe_id'])

    # 3. webhook_delivery_logs
    op.create_table(
        'webhook_delivery_logs',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('tenant_id', sa.Uuid(), nullable=False),
        sa.Column('endpoint_id', sa.Uuid(), nullable=False),
        sa.Column('idempotency_key', sa.String(length=128), nullable=False),
        sa.Column('status', sa.String(length=32), nullable=False, server_default='pending'),
        sa.Column('attempt_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('last_http_status', sa.Integer(), nullable=True),
        sa.Column('execution_duration_ms', sa.Integer(), nullable=True),
        sa.Column('last_error', sa.Text(), nullable=True),
        sa.Column('request_payload', sa.JSON().with_variant(postgresql.JSONB(), 'postgresql'), nullable=False),
        sa.Column('response_body_preview', sa.Text(), nullable=True),
        sa.Column('next_retry_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('delivered_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['endpoint_id'], ['webhook_endpoints.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('endpoint_id', 'idempotency_key', name='uq_endpoint_delivery_idempotency')
    )
    op.create_index('ix_webhook_delivery_logs_tenant_id', 'webhook_delivery_logs', ['tenant_id'])
    op.create_index('ix_webhook_delivery_logs_endpoint_id', 'webhook_delivery_logs', ['endpoint_id'])
    op.create_index('ix_webhook_delivery_logs_status_retry', 'webhook_delivery_logs', ['status', 'next_retry_at'])


    # 4. integration_workspaces
    op.create_table(
        'integration_workspaces',
        sa.Column('tenant_id', sa.Uuid(), nullable=False),
        sa.Column('owner_email', sa.String(length=320), nullable=False),
        sa.Column('stripe_customer_id', sa.String(length=128), nullable=True, unique=True),
        sa.Column('stripe_subscription_id', sa.String(length=128), nullable=True, unique=True),
        sa.Column('plan_tier', sa.String(length=64), nullable=False, server_default='starter'),
        sa.Column('subscription_status', sa.String(length=40), nullable=False, server_default='active'),
        sa.Column('monthly_endpoint_limit', sa.Integer(), nullable=False, server_default='10'),
        sa.Column('monthly_delivery_limit', sa.Integer(), nullable=False, server_default='100000'),
        sa.Column('current_period_end', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('tenant_id')
    )

    # 5. stripe_webhook_events
    op.create_table(
        'stripe_webhook_events',
        sa.Column('event_id', sa.String(length=128), nullable=False),
        sa.Column('event_type', sa.String(length=128), nullable=False),
        sa.Column('livemode', sa.Boolean(), nullable=False, server_default=sa.text('false')),
        sa.Column('processed_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('event_id')
    )

    # 6. indexnow_batch_failures
    op.create_table(
        'indexnow_batch_failures',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('batch_label', sa.String(length=120), nullable=False),
        sa.Column('http_status', sa.Integer(), nullable=True),
        sa.Column('error_detail', sa.Text(), nullable=False),
        sa.Column('url_count', sa.Integer(), nullable=False),
        sa.Column('failed_urls', sa.JSON().with_variant(postgresql.JSONB(), 'postgresql'), nullable=False),
        sa.Column('attempt_count', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('resolved_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id')
    )

    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("ALTER TABLE IF EXISTS alembic_version ALTER COLUMN version_num TYPE VARCHAR(128)")



def downgrade() -> None:
    op.drop_table('indexnow_batch_failures')
    op.drop_table('stripe_webhook_events')
    op.drop_table('integration_workspaces')
    op.drop_table('webhook_delivery_logs')
    op.drop_table('webhook_endpoints')
    op.drop_table('integration_recipes')

