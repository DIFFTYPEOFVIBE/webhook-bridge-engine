import hashlib
import json
import uuid
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.ext.asyncio import AsyncSession

from models.integrations import WebhookDeliveryLog, WebhookEndpoint
from services.workspace_quotas import (
    QuotaExceededError,
    assert_can_create_endpoint,
    assert_can_queue_deliveries,
)

router = APIRouter(prefix="/api/v1/webhooks", tags=["webhooks"])


async def get_db_session() -> AsyncSession:
    raise NotImplementedError("Override get_db_session with your async SQLAlchemy session dependency.")


async def enqueue_outbound_delivery(delivery_id: uuid.UUID) -> None:
    """Enqueue delivery_id onto the async outbound worker queue."""
    raise NotImplementedError("Override enqueue_outbound_delivery with your queue publisher.")


class CreateEndpointRequest(BaseModel):
    tenant_id: uuid.UUID
    target_url: str = Field(..., min_length=8, max_length=2048)
    recipe_id: uuid.UUID | None = None
    field_mappings: dict[str, str] = Field(default_factory=dict)
    static_fields: dict[str, Any] = Field(default_factory=dict)


class CreateEndpointResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    ingest_token: str
    signing_secret: str
    target_url: str
    is_active: bool


def _quota_http_exception(exc: QuotaExceededError) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail={
            "error": "quota_exceeded",
            "code": exc.code,
            "message": exc.message,
            "current_usage": exc.current_usage,
            "limit": exc.limit,
        },
    )


def _extract_by_path(payload: dict[str, Any], dotted_path: str) -> Any:
    current: Any = payload
    for segment in dotted_path.split("."):
        if not segment:
            return None
        if isinstance(current, dict) and segment in current:
            current = current[segment]
        else:
            return None
    return current


def _transform_payload(
    raw_payload: dict[str, Any],
    transform_config: dict[str, Any] | None,
) -> dict[str, Any]:
    if not isinstance(transform_config, dict):
        return raw_payload

    fields = transform_config.get("fields")
    static_fields = transform_config.get("static_fields")

    if not isinstance(fields, dict) or not fields:
        transformed = dict(raw_payload)
    else:
        transformed = {}
        for target_key, source_path in fields.items():
            if isinstance(source_path, str) and source_path:
                transformed[str(target_key)] = _extract_by_path(raw_payload, source_path)

    if isinstance(static_fields, dict):
        transformed.update(static_fields)

    return transformed


@router.post(
    "/endpoints",
    response_model=CreateEndpointResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_webhook_endpoint(
    body: CreateEndpointRequest,
    db: AsyncSession = Depends(get_db_session),
) -> CreateEndpointResponse:
    try:
        await assert_can_create_endpoint(db, tenant_id=body.tenant_id, additional_endpoints=1)
    except QuotaExceededError as exc:
        raise _quota_http_exception(exc) from exc

    ingest_token = f"tok_live_{uuid.uuid4().hex}{uuid.uuid4().hex[:16]}"
    signing_secret = f"whsec_{uuid.uuid4().hex}{uuid.uuid4().hex}"
    signing_secret_hash = hashlib.sha256(signing_secret.encode("utf-8")).hexdigest()

    transform_config = {
        "fields": body.field_mappings,
        "static_fields": body.static_fields,
        "signing_secret": signing_secret,
    }

    endpoint = WebhookEndpoint(
        id=uuid.uuid4(),
        tenant_id=body.tenant_id,
        recipe_id=body.recipe_id,
        ingest_token=ingest_token,
        target_url=body.target_url.strip(),
        signing_secret_hash=signing_secret_hash,
        transform_config=transform_config,
        is_active=True,
    )
    db.add(endpoint)
    await db.commit()
    await db.refresh(endpoint)

    return CreateEndpointResponse(
        id=endpoint.id,
        tenant_id=endpoint.tenant_id,
        ingest_token=endpoint.ingest_token,
        signing_secret=signing_secret,
        target_url=endpoint.target_url,
        is_active=endpoint.is_active,
    )



@router.post("/ingest/{ingest_token}", status_code=status.HTTP_202_ACCEPTED)
async def ingest_webhook(
    ingest_token: str,
    request: Request,
    db: AsyncSession = Depends(get_db_session),
    idempotency_key_header: str | None = Header(default=None, alias="Idempotency-Key"),
) -> dict[str, Any]:
    endpoint = (
        await db.execute(
            select(WebhookEndpoint).where(
                WebhookEndpoint.ingest_token == ingest_token,
                WebhookEndpoint.is_active.is_(True),
            )
        )
    ).scalar_one_or_none()

    if endpoint is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active webhook endpoint not found for ingest token.",
        )

    raw_body = await request.body()
    try:
        payload: dict[str, Any] = json.loads(raw_body.decode("utf-8"))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid JSON request body.",
        ) from exc

    if not isinstance(payload, dict):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Webhook payload must be a JSON object.",
        )

    event_id = str(payload.get("id") or payload.get("event_id") or "").strip()
    idempotency_key = (
        (idempotency_key_header or "").strip()
        or (f"evt:{event_id}" if event_id else "")
        or f"body:{hashlib.sha256(raw_body).hexdigest()}"
    )

    # Check if this delivery already exists before counting against monthly quota
    existing_delivery = (
        await db.execute(
            select(WebhookDeliveryLog).where(
                WebhookDeliveryLog.endpoint_id == endpoint.id,
                WebhookDeliveryLog.idempotency_key == idempotency_key,
            )
        )
    ).scalar_one_or_none()

    if existing_delivery is not None:
        return {
            "accepted": True,
            "deduplicated": True,
            "delivery_id": str(existing_delivery.id),
            "status": existing_delivery.status,
        }

    try:
        await assert_can_queue_deliveries(
            db,
            tenant_id=endpoint.tenant_id,
            additional_deliveries=1,
        )
    except QuotaExceededError as exc:
        raise _quota_http_exception(exc) from exc

    transformed_payload = _transform_payload(payload, endpoint.transform_config)
    new_delivery_id = uuid.uuid4()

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
        )
        .on_conflict_do_nothing(index_elements=["endpoint_id", "idempotency_key"])
        .returning(WebhookDeliveryLog.id)
    )

    inserted_id = (await db.execute(insert_stmt)).scalar_one_or_none()
    await db.commit()

    if inserted_id is None:
        race_row = (
            await db.execute(
                select(WebhookDeliveryLog).where(
                    WebhookDeliveryLog.endpoint_id == endpoint.id,
                    WebhookDeliveryLog.idempotency_key == idempotency_key,
                )
            )
        ).scalar_one()
        return {
            "accepted": True,
            "deduplicated": True,
            "delivery_id": str(race_row.id),
            "status": race_row.status,
        }

    await enqueue_outbound_delivery(inserted_id)

    return {
        "accepted": True,
        "deduplicated": False,
        "delivery_id": str(inserted_id),
        "status": "pending",
    }

