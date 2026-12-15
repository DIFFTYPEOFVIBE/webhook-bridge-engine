from datetime import datetime, timezone
import hashlib
import hmac
import json
import logging
from typing import Any
import uuid

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    Header,
    HTTPException,
    Request,
    status,
)
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.ext.asyncio import AsyncSession

from models.integrations import IntegrationRecipe, WebhookDeliveryLog, WebhookEndpoint
from services.webhook_transformer import build_idempotency_key, transform_payload

logger = logging.getLogger("webhooks.ingest")

router = APIRouter(prefix="/api/v1/webhooks", tags=["webhooks"])

MAX_WEBHOOK_PAYLOAD_SIZE = 5 * 1024 * 1024  # 5 MB safety limit


class WebhookIngestResponse(BaseModel):
    delivery_id: uuid.UUID
    status: str
    idempotency_key: str
    deduplicated: bool = False
    transformed_keys: list[str] = Field(default_factory=list)


async def get_db_session() -> AsyncSession:
    """Override get_db_session with your async session dependency."""
    raise NotImplementedError("Override get_db_session with your async database session.")


async def enqueue_outbound_delivery(delivery_id: uuid.UUID) -> None:
    """Publish to worker queue (Celery, ARQ, Redis Streams, or RabbitMQ)."""
    raise NotImplementedError("Override enqueue_outbound_delivery with your queue producer.")


def verify_hmac_signature(
    raw_body: bytes,
    secret: str,
    provided_signature: str | None,
    header_prefix: str = "sha256=",
) -> bool:
    """Constant-time HMAC-SHA256 signature verification."""
    if not provided_signature or not secret:
        return False

    clean_sig = provided_signature.removeprefix(header_prefix).strip()
    expected_sig = hmac.new(
        secret.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()

    return hmac.compare_digest(expected_sig, clean_sig)


async def safe_enqueue_delivery(delivery_id: uuid.UUID) -> None:
    """Enqueue outbound delivery with graceful fallback for queue broker failures."""
    try:
        await enqueue_outbound_delivery(delivery_id)
    except Exception as exc:
        logger.error(
            "Failed to eagerly enqueue delivery %s to queue broker: %s.",
            delivery_id,
            exc,
            exc_info=True,
        )


@router.post(
    "/ingest/{ingest_token}",
    response_model=WebhookIngestResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def ingest_webhook(
    ingest_token: str,
    request: Request,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db_session),
    idempotency_header: str | None = Header(default=None, alias="Idempotency-Key"),
    x_idempotency_key: str | None = Header(default=None, alias="X-Idempotency-Key"),
    x_signature: str | None = Header(default=None, alias="X-Signature-SHA256"),
    x_hub_signature: str | None = Header(default=None, alias="X-Hub-Signature-256"),
) -> WebhookIngestResponse:
    # 1. Payload size guard
    content_length = request.headers.get("Content-Length")
    if content_length and int(content_length) > MAX_WEBHOOK_PAYLOAD_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Payload exceeds maximum allowed size.",
        )

    # 2. Read raw bytes once
    raw_body = await request.body()
    if len(raw_body) > MAX_WEBHOOK_PAYLOAD_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Payload exceeds maximum allowed size.",
        )

    try:
        payload: dict[str, Any] = json.loads(raw_body)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Request body must be valid JSON.",
        ) from exc

    if not isinstance(payload, dict):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Webhook payload must be a JSON object.",
        )

    # 3. Lookup endpoint & optional SEO recipe matrix
    stmt = (
        select(WebhookEndpoint, IntegrationRecipe)
        .outerjoin(IntegrationRecipe, WebhookEndpoint.recipe_id == IntegrationRecipe.id)
        .where(
            WebhookEndpoint.ingest_token == ingest_token,
            WebhookEndpoint.is_active.is_(True),
        )
    )
    result = await db.execute(stmt)
    row = result.first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Webhook endpoint not found or inactive.",
        )

    endpoint, recipe = row

    # 4. Optional HMAC verification
    inbound_sig = x_signature or x_hub_signature
    if hasattr(endpoint, "raw_signing_secret") and endpoint.raw_signing_secret:
        if not verify_hmac_signature(raw_body, endpoint.raw_signing_secret, inbound_sig):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid webhook signature.",
            )

    # 5. Stable Idempotency Calculation
    effective_header_key = idempotency_header or x_idempotency_key
    idempotency_key = build_idempotency_key(
        ingest_token=ingest_token,
        payload=payload,
        header_idempotency_key=effective_header_key,
    )

    # 6. Apply Recipe & Custom Endpoint Transformation Rules
    transformed_payload = transform_payload(
        raw_payload=payload,
        recipe_mappings=recipe.field_mappings if recipe else None,
        endpoint_transform=endpoint.transform_config,
    )

    # 7. Single-Query Atomic Upsert
    new_delivery_id = uuid.uuid4()
    now_utc = datetime.now(timezone.utc)

    bind = db.bind or getattr(db, "sync_session", None)
    dialect_name = bind.dialect.name if bind and hasattr(bind, "dialect") else "postgresql"
    insert_builder = sqlite_insert if dialect_name == "sqlite" else pg_insert

    insert_stmt = (
        insert_builder(WebhookDeliveryLog)
        .values(
            id=new_delivery_id,
            tenant_id=endpoint.tenant_id,
            endpoint_id=endpoint.id,
            idempotency_key=idempotency_key,
            status="pending",
            attempt_count=0,
            request_payload=transformed_payload,
            next_retry_at=now_utc,
            created_at=now_utc,
        )
        .on_conflict_do_update(
            index_elements=[WebhookDeliveryLog.endpoint_id, WebhookDeliveryLog.idempotency_key],
            set_={"attempt_count": WebhookDeliveryLog.attempt_count},
        )
        .returning(WebhookDeliveryLog.id, WebhookDeliveryLog.status)
    )

    record = (await db.execute(insert_stmt)).one()
    await db.commit()

    is_new = record.id == new_delivery_id

    # 8. Background Queue Dispatch
    if is_new:
        background_tasks.add_task(safe_enqueue_delivery, record.id)

    return WebhookIngestResponse(
        delivery_id=record.id,
        status=record.status,
        idempotency_key=idempotency_key,
        deduplicated=not is_new,
        transformed_keys=list(transformed_payload.keys()),
    )

