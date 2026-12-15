from datetime import datetime
import enum
from typing import Any
import uuid

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID as PG_UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

# Dialect-portable types: JSONB on PostgreSQL, JSON on SQLite
JSONB_TYPE = JSON().with_variant(JSONB, "postgresql")
UUID_TYPE = Uuid().with_variant(PG_UUID(as_uuid=True), "postgresql")


class Base(DeclarativeBase):
    pass


class DeliveryStatus(str, enum.Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    DELIVERED = "delivered"
    RETRYING = "retrying"
    EXHAUSTED = "exhausted"
    FAILED = "failed"


class IntegrationCategory(str, enum.Enum):
    CRM = "crm"
    BILLING = "billing"
    DATABASE = "database"
    WEBHOOK = "webhook"


class IntegrationRecipe(Base):
    """Programmatic SEO matrix entry for /integrations/[source_slug]-to-[target_slug]."""

    __tablename__ = "integration_recipes"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID_TYPE,
        primary_key=True,
        default=uuid.uuid4,
    )
    source_slug: Mapped[str] = mapped_column(String(80), nullable=False)
    source_name: Mapped[str] = mapped_column(String(120), nullable=False)
    target_slug: Mapped[str] = mapped_column(String(80), nullable=False)
    target_name: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    field_mappings: Mapped[dict[str, Any]] = mapped_column(
        JSONB_TYPE, nullable=False, default=dict
    )
    sample_payload: Mapped[dict[str, Any]] = mapped_column(
        JSONB_TYPE, nullable=False, default=dict
    )
    is_published: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    endpoints: Mapped[list["WebhookEndpoint"]] = relationship(back_populates="recipe")

    __table_args__ = (
        UniqueConstraint("source_slug", "target_slug", name="uq_integration_pair"),
        Index("ix_integration_recipes_published_pair", "is_published", "source_slug", "target_slug"),
    )


class WebhookEndpoint(Base):
    """Customer-configured webhook bridge and transformation rule."""

    __tablename__ = "webhook_endpoints"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID_TYPE,
        primary_key=True,
        default=uuid.uuid4,
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID_TYPE, nullable=False, index=True)
    recipe_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("integration_recipes.id", ondelete="SET NULL"), nullable=True, index=True
    )
    ingest_token: Mapped[str] = mapped_column(String(96), unique=True, nullable=False)
    target_url: Mapped[str] = mapped_column(Text, nullable=False)
    signing_secret_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    transform_config: Mapped[dict[str, Any]] = mapped_column(
        JSONB_TYPE, nullable=False, default=dict
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    recipe: Mapped[IntegrationRecipe | None] = relationship(back_populates="endpoints")
    deliveries: Mapped[list["WebhookDeliveryLog"]] = relationship(
        back_populates="endpoint", cascade="all, delete-orphan"
    )


class WebhookDeliveryLog(Base):
    """Tracks inbound events, outbound forwarding attempts, and retry state."""

    __tablename__ = "webhook_delivery_logs"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID_TYPE,
        primary_key=True,
        default=uuid.uuid4,
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID_TYPE, nullable=False, index=True)
    endpoint_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("webhook_endpoints.id", ondelete="CASCADE"), nullable=False
    )
    idempotency_key: Mapped[str] = mapped_column(String(128), nullable=False)
    status: Mapped[str] = mapped_column(
        String(24), nullable=False, default=DeliveryStatus.PENDING.value
    )
    attempt_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_http_status: Mapped[int | None] = mapped_column(Integer, nullable=True)
    execution_duration_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    last_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    request_payload: Mapped[dict[str, Any]] = mapped_column(
        JSONB_TYPE, nullable=False, default=dict
    )
    response_body_preview: Mapped[str | None] = mapped_column(Text, nullable=True)
    next_retry_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    endpoint: Mapped[WebhookEndpoint] = relationship(back_populates="deliveries")

    __table_args__ = (
        UniqueConstraint("endpoint_id", "idempotency_key", name="uq_endpoint_idempotency"),
        Index("ix_delivery_retry_queue", "status", "next_retry_at"),
    )
