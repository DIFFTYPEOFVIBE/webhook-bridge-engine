import asyncio
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import json
import logging
import random
import time
from typing import Any
import uuid

import httpx
from sqlalchemy import and_, or_, select, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from models.integrations import WebhookDeliveryLog, WebhookEndpoint
from services.resend_mailer import default_mailer

logger = logging.getLogger("webhooks.worker")

MAX_ATTEMPTS = 6
BASE_BACKOFF_SECONDS = 30.0
MAX_BACKOFF_SECONDS = 3600.0
PROCESSING_LOCK_TIMEOUT_SECONDS = 300.0  # 5 minutes stale lock recovery
MAX_CONCURRENT_DELIVERIES = 20           # Max simultaneous outbound HTTP calls per worker


def compute_hmac_signature(
    signing_secret: str,
    timestamp: str,
    raw_body: bytes,
) -> str:
    """Compute HMAC-SHA256 hex digest over '<timestamp>.<raw_body>'."""
    signed_payload = f"{timestamp}.".encode("utf-8") + raw_body
    digest = hmac.new(
        signing_secret.encode("utf-8"),
        signed_payload,
        hashlib.sha256,
    ).hexdigest()
    return f"sha256={digest}"


def compute_next_retry_at(attempt_number: int, now_utc: datetime) -> datetime:
    """Capped exponential backoff with randomized jitter to prevent thundering herds."""
    nominal_delay = min(
        BASE_BACKOFF_SECONDS * (2.0 ** max(attempt_number - 1, 0)),
        MAX_BACKOFF_SECONDS,
    )
    jittered_delay = nominal_delay * random.uniform(0.75, 1.25)
    return now_utc + timedelta(seconds=jittered_delay)


def _extract_signing_secret(endpoint: WebhookEndpoint) -> str:
    """Safely extract signing secret."""
    if isinstance(endpoint.transform_config, dict):
        secret = endpoint.transform_config.get("signing_secret")
        if isinstance(secret, str) and secret:
            return secret
    return endpoint.signing_secret_hash


async def claim_due_deliveries(
    db: AsyncSession,
    batch_size: int = 50,
    now_utc: datetime | None = None,
) -> list[tuple[uuid.UUID, uuid.UUID]]:
    """Atomically claim due deliveries using SELECT ... FOR UPDATE SKIP LOCKED."""
    now = now_utc or datetime.now(timezone.utc)
    stale_processing_cutoff = now - timedelta(seconds=PROCESSING_LOCK_TIMEOUT_SECONDS)

    stmt = (
        select(WebhookDeliveryLog.id, WebhookEndpoint.id)
        .join(WebhookEndpoint, WebhookDeliveryLog.endpoint_id == WebhookEndpoint.id)
        .where(
            WebhookEndpoint.is_active.is_(True),
            WebhookDeliveryLog.attempt_count < MAX_ATTEMPTS,
            or_(
                and_(
                    WebhookDeliveryLog.status == "pending",
                    or_(
                        WebhookDeliveryLog.next_retry_at.is_(None),
                        WebhookDeliveryLog.next_retry_at <= now,
                    ),
                ),
                and_(
                    WebhookDeliveryLog.status == "retrying",
                    WebhookDeliveryLog.next_retry_at <= now,
                ),
                and_(
                    WebhookDeliveryLog.status == "processing",
                    WebhookDeliveryLog.next_retry_at <= stale_processing_cutoff,
                ),
            ),
        )
        .order_by(
            WebhookDeliveryLog.next_retry_at.asc().nullsfirst(),
            WebhookDeliveryLog.created_at.asc(),
        )
        .limit(batch_size)
    )

    bind = db.bind or getattr(db, "sync_session", None)
    dialect_name = bind.dialect.name if bind and hasattr(bind, "dialect") else "postgresql"
    if dialect_name != "sqlite":
        stmt = stmt.with_for_update(of=WebhookDeliveryLog, skip_locked=True)

    result = await db.execute(stmt)
    claimed_ids = list(result.all())

    if not claimed_ids:
        return []

    delivery_ids = [d_id for d_id, _ in claimed_ids]

    deliveries_stmt = select(WebhookDeliveryLog).where(WebhookDeliveryLog.id.in_(delivery_ids))
    deliveries = (await db.execute(deliveries_stmt)).scalars().all()
    for delivery in deliveries:
        delivery.status = "processing"
        delivery.next_retry_at = now

    await db.commit()
    return claimed_ids



async def deliver_single_webhook(
    db: AsyncSession,
    client: httpx.AsyncClient,
    delivery_id: uuid.UUID,
    endpoint_id: uuid.UUID,
) -> str:
    """Send signed HTTP POST, measure latency, and commit retry or delivery status."""
    delivery = await db.get(WebhookDeliveryLog, delivery_id)
    endpoint = await db.get(WebhookEndpoint, endpoint_id)

    if delivery is None or endpoint is None or not endpoint.is_active:
        return "skipped"

    now = datetime.now(timezone.utc)
    attempt = delivery.attempt_count + 1
    delivery.attempt_count = attempt

    canonical_json = json.dumps(
        delivery.request_payload or {},
        separators=(",", ":"),
        sort_keys=True,
    )
    raw_body = canonical_json.encode("utf-8")
    timestamp = str(int(now.timestamp()))
    secret = _extract_signing_secret(endpoint)
    signature = compute_hmac_signature(secret, timestamp, raw_body)

    headers = {
        "Content-Type": "application/json",
        "X-Webhook-Id": str(delivery.id),
        "X-Webhook-Timestamp": timestamp,
        "X-Webhook-Signature": signature,
        "Idempotency-Key": delivery.idempotency_key,
        "User-Agent": "Webhook-Bridge-Delivery/1.0",
    }

    start_mono = time.monotonic()
    try:
        response = await client.post(endpoint.target_url, content=raw_body, headers=headers)
        duration_ms = int((time.monotonic() - start_mono) * 1000)
        delivery.execution_duration_ms = duration_ms
        delivery.last_http_status = response.status_code

        if 200 <= response.status_code < 300:
            delivery.status = "delivered"
            delivery.delivered_at = now
            delivery.next_retry_at = None
            delivery.last_error = None
            delivery.response_body_preview = response.text[:500]
            await db.commit()
            return "delivered"

        error_preview = response.text[:300]
        delivery.last_error = f"HTTP {response.status_code}: {error_preview}"
        delivery.response_body_preview = error_preview

    except httpx.HTTPError as exc:
        duration_ms = int((time.monotonic() - start_mono) * 1000)
        delivery.execution_duration_ms = duration_ms
        delivery.last_http_status = None
        delivery.last_error = f"{type(exc).__name__}: {str(exc)[:300]}"

    if attempt >= MAX_ATTEMPTS:
        delivery.status = "exhausted"
        delivery.next_retry_at = None
        # Asynchronously dispatch dead-letter alert to tenant owner via Resend
        try:
            ws_res = await db.execute(
                text("SELECT owner_email FROM integration_workspaces WHERE tenant_id = :tid LIMIT 1"),
                {"tid": str(endpoint.tenant_id)},
            )
            ws_row = ws_res.first()
            if ws_row and getattr(ws_row, "owner_email", None):
                asyncio.create_task(
                    default_mailer.send_delivery_exhaustion_alert(
                        to_email=ws_row.owner_email,
                        endpoint_id=str(endpoint.id),
                        target_url=endpoint.target_url,
                        idempotency_key=delivery.idempotency_key,
                        attempt_count=attempt,
                        last_error=delivery.last_error,
                    )
                )
        except Exception as mail_exc:
            logger.debug("Dead-letter alert lookup skipped: %s", mail_exc)
    else:
        delivery.status = "retrying"
        delivery.next_retry_at = compute_next_retry_at(attempt, now)

    await db.commit()
    return delivery.status


async def _bounded_delivery(
    semaphore: asyncio.Semaphore,
    session_factory: async_sessionmaker[AsyncSession],
    client: httpx.AsyncClient,
    delivery_id: uuid.UUID,
    endpoint_id: uuid.UUID,
) -> str:
    """Worker task that respects the concurrency limit and isolates each DB transaction."""
    async with semaphore:
        async with session_factory() as db:
            try:
                return await deliver_single_webhook(db, client, delivery_id, endpoint_id)
            except Exception as exc:
                logger.error(
                    "Unexpected error during webhook delivery %s: %s",
                    delivery_id,
                    exc,
                    exc_info=True,
                )
                return "error"


async def process_delivery_batch(
    session_factory: async_sessionmaker[AsyncSession],
    batch_size: int = 50,
    timeout_seconds: float = 10.0,
    concurrency_limit: int = MAX_CONCURRENT_DELIVERIES,
) -> dict[str, int]:
    """Claim and concurrently deliver a batch of webhook messages."""
    summary = {
        "claimed": 0,
        "delivered": 0,
        "retrying": 0,
        "exhausted": 0,
        "skipped": 0,
        "error": 0,
    }

    async with session_factory() as claim_db:
        claimed_pairs = await claim_due_deliveries(claim_db, batch_size=batch_size)

    summary["claimed"] = len(claimed_pairs)
    if not claimed_pairs:
        return summary

    semaphore = asyncio.Semaphore(concurrency_limit)
    limits = httpx.Limits(max_keepalive_connections=concurrency_limit, max_connections=concurrency_limit * 2)

    async with httpx.AsyncClient(timeout=timeout_seconds, limits=limits) as client:
        tasks = [
            _bounded_delivery(
                semaphore=semaphore,
                session_factory=session_factory,
                client=client,
                delivery_id=d_id,
                endpoint_id=ep_id,
            )
            for d_id, ep_id in claimed_pairs
        ]
        results = await asyncio.gather(*tasks)

    for outcome in results:
        if outcome in summary:
            summary[outcome] += 1

    return summary


async def run_worker_loop(
    session_factory: async_sessionmaker[AsyncSession],
    poll_interval_seconds: float = 3.0,
    batch_size: int = 50,
    concurrency_limit: int = MAX_CONCURRENT_DELIVERIES,
) -> None:
    """Continuous polling loop with dynamic backoff when queue is idle."""
    logger.info("Webhook delivery worker started.")
    while True:
        try:
            stats = await process_delivery_batch(
                session_factory=session_factory,
                batch_size=batch_size,
                concurrency_limit=concurrency_limit,
            )
            if stats["claimed"] < batch_size:
                await asyncio.sleep(poll_interval_seconds)
        except asyncio.CancelledError:
            logger.info("Webhook worker received cancellation, shutting down...")
            break
        except Exception as exc:
            logger.critical("Uncaught exception in webhook worker loop: %s", exc, exc_info=True)
            await asyncio.sleep(poll_interval_seconds)




def _normalize_database_url(raw_url: str) -> str:
    url = raw_url.strip()
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql+asyncpg://", 1)
    elif url.startswith("postgresql://") and "+asyncpg" not in url:
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
    if "+asyncpg" in url:
        url = url.replace("sslmode=require", "ssl=require").replace("sslmode=prefer", "ssl=prefer")
        url = url.replace("&channel_binding=require", "").replace("channel_binding=require&", "").replace("channel_binding=require", "")
    return url


if __name__ == "__main__":
    import os
    from sqlalchemy.ext.asyncio import create_async_engine

    logging.basicConfig(level=logging.INFO)
    db_url = os.getenv("DATABASE_URL", "").strip()
    if not db_url:
        raise RuntimeError("DATABASE_URL is required to run the delivery worker.")

    engine = create_async_engine(_normalize_database_url(db_url), pool_pre_ping=True, pool_size=10, max_overflow=20)
    session_factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    try:
        asyncio.run(run_worker_loop(session_factory))
    finally:
        asyncio.run(engine.dispose())

