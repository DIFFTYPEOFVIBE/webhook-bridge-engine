import hashlib
import hmac
import json
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import FastAPI
import httpx
from httpx import ASGITransport, AsyncClient
import pytest
import pytest_asyncio
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from models.integrations import (
    Base,
    IntegrationRecipe,
    WebhookDeliveryLog,
    WebhookEndpoint,
)
from routers.webhooks import get_db_session, router as webhooks_router
from workers.webhook_delivery_worker import (
    BASE_BACKOFF_SECONDS,
    MAX_ATTEMPTS,
    compute_hmac_signature,
    deliver_single_webhook,
)


@pytest_asyncio.fixture
async def db_session_factory():
    """Isolated in-memory test database."""
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        echo=False,
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    try:
        yield session_factory
    finally:
        await engine.dispose()


@pytest_asyncio.fixture
async def seeded_endpoint(db_session_factory) -> dict[str, Any]:
    async with db_session_factory() as session:
        tenant_id = uuid.uuid4()
        recipe = IntegrationRecipe(
            id=uuid.uuid4(),
            source_slug="stripe",
            source_name="Stripe",
            target_slug="gohighlevel",
            target_name="GoHighLevel",
            category="crm",
            summary="Sync Stripe invoice events into GoHighLevel contacts.",
            field_mappings={
                "fields": {
                    "email": "data.object.customer_email",
                    "amount": "data.object.amount_paid",
                }
            },
            sample_payload={
                "id": "evt_sample",
                "data": {"object": {"customer_email": "lead@example.com", "amount_paid": 9900}},
            },
            is_published=True,
        )
        endpoint = WebhookEndpoint(
            id=uuid.uuid4(),
            tenant_id=tenant_id,
            recipe_id=recipe.id,
            ingest_token="tok_live_test_12345",
            target_url="https://hooks.example.test/receive",
            signing_secret_hash="whsec_test_secret_key",
            transform_config={"signing_secret": "whsec_test_secret_key"},
            is_active=True,
        )
        session.add_all([recipe, endpoint])
        await session.commit()
        return {
            "tenant_id": tenant_id,
            "recipe_id": recipe.id,
            "endpoint_id": endpoint.id,
            "ingest_token": endpoint.ingest_token,
            "target_url": endpoint.target_url,
            "signing_secret": "whsec_test_secret_key",
        }



@pytest.mark.asyncio
async def test_webhook_ingestion_deduplicates_identical_events(
    db_session_factory, seeded_endpoint, monkeypatch
):
    """Ensure duplicate webhook events return deduplicated=True and only enqueue once."""
    enqueued_ids: list[uuid.UUID] = []

    async def fake_enqueue(delivery_id: uuid.UUID) -> None:
        enqueued_ids.append(delivery_id)

    async def override_db():
        async with db_session_factory() as session:
            yield session

    import routers.webhooks as webhooks_mod
    monkeypatch.setattr(webhooks_mod, "enqueue_outbound_delivery", fake_enqueue)

    app = FastAPI()
    app.include_router(webhooks_router)
    app.dependency_overrides[get_db_session] = override_db

    payload = {
        "id": "evt_dedup_001",
        "data": {"object": {"customer_email": "buyer@example.com", "amount_paid": 19900}},
    }
    headers = {"Idempotency-Key": "idem-key-001"}
    url = f"/api/v1/webhooks/ingest/{seeded_endpoint['ingest_token']}"

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        first_resp = await client.post(url, json=payload, headers=headers)
        second_resp = await client.post(url, json=payload, headers=headers)

    assert first_resp.status_code == 202
    assert second_resp.status_code == 202

    first_data = first_resp.json()
    second_data = second_resp.json()

    assert first_data["deduplicated"] is False
    assert second_data["deduplicated"] is True
    assert first_data["delivery_id"] == second_data["delivery_id"]
    assert len(enqueued_ids) == 1

    async with db_session_factory() as session:
        rows = (await session.execute(select(WebhookDeliveryLog))).scalars().all()
        assert len(rows) == 1
        assert rows[0].request_payload == {
            "email": "buyer@example.com",
            "amount": 19900,
        }


@pytest.mark.asyncio
async def test_outbound_delivery_sends_valid_hmac_signature_headers(
    db_session_factory, seeded_endpoint
):
    """Verify outbound HTTP dispatch signs requests with valid HMAC-SHA256 headers."""
    captured: dict[str, Any] = {}

    async def mock_handler(request: httpx.Request) -> httpx.Response:
        captured["body"] = request.content
        captured["signature"] = request.headers.get("X-Webhook-Signature")
        captured["timestamp"] = request.headers.get("X-Webhook-Timestamp")
        captured["delivery_id"] = request.headers.get("X-Webhook-Id")
        return httpx.Response(status_code=200, json={"received": True})

    async with db_session_factory() as session:
        delivery = WebhookDeliveryLog(
            id=uuid.uuid4(),
            tenant_id=seeded_endpoint["tenant_id"],
            endpoint_id=seeded_endpoint["endpoint_id"],
            idempotency_key="idem-sig-001",
            status="pending",
            attempt_count=0,
            request_payload={"email": "signed@example.com", "amount": 4900},
        )
        session.add(delivery)
        await session.commit()

        transport = httpx.MockTransport(mock_handler)
        async with httpx.AsyncClient(transport=transport) as http_client:
            outcome = await deliver_single_webhook(
                session, http_client, delivery.id, seeded_endpoint["endpoint_id"]
            )

        assert outcome == "delivered"
        assert delivery.status == "delivered"
        assert delivery.attempt_count == 1
        assert delivery.last_http_status == 200
        assert delivery.delivered_at is not None

        expected_sig = compute_hmac_signature(
            seeded_endpoint["signing_secret"],
            captured["timestamp"],
            captured["body"],
        )
        assert captured["signature"] == expected_sig
        assert hmac.compare_digest(captured["signature"], expected_sig)




@pytest.mark.asyncio
async def test_outbound_delivery_schedules_exponential_backoff_with_jitter(
    db_session_factory, seeded_endpoint
):
    """Verify exponential backoff is scheduled within expected jitter tolerances upon 500 error."""
    async def failing_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(status_code=500, text="Internal Server Error")

    async with db_session_factory() as session:
        delivery = WebhookDeliveryLog(
            id=uuid.uuid4(),
            tenant_id=seeded_endpoint["tenant_id"],
            endpoint_id=seeded_endpoint["endpoint_id"],
            idempotency_key="idem-retry-001",
            status="pending",
            attempt_count=0,
            request_payload={"email": "retry@example.com"},
        )
        session.add(delivery)
        await session.commit()

        before_run = datetime.now(timezone.utc)
        transport = httpx.MockTransport(failing_handler)
        async with httpx.AsyncClient(transport=transport) as http_client:
            outcome = await deliver_single_webhook(
                session, http_client, delivery.id, seeded_endpoint["endpoint_id"]
            )
        after_run = datetime.now(timezone.utc)

        assert outcome == "retrying"
        assert delivery.status == "retrying"
        assert delivery.attempt_count == 1
        assert delivery.last_http_status == 500
        assert delivery.delivered_at is None
        assert delivery.next_retry_at is not None

        min_allowed = before_run + timedelta(seconds=BASE_BACKOFF_SECONDS * 0.70)
        max_allowed = after_run + timedelta(seconds=BASE_BACKOFF_SECONDS * 1.30)
        assert min_allowed <= delivery.next_retry_at <= max_allowed


@pytest.mark.asyncio
async def test_outbound_delivery_marks_exhausted_after_max_attempts(
    db_session_factory, seeded_endpoint
):
    """Verify delivery transitions to 'exhausted' when attempt_count reaches MAX_ATTEMPTS."""
    async def failing_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(status_code=502, text="Bad Gateway")

    async with db_session_factory() as session:
        delivery = WebhookDeliveryLog(
            id=uuid.uuid4(),
            tenant_id=seeded_endpoint["tenant_id"],
            endpoint_id=seeded_endpoint["endpoint_id"],
            idempotency_key="idem-exhaust-001",
            status="retrying",
            attempt_count=MAX_ATTEMPTS - 1,
            request_payload={"email": "exhausted@example.com"},
        )
        session.add(delivery)
        await session.commit()

        transport = httpx.MockTransport(failing_handler)
        async with httpx.AsyncClient(transport=transport) as http_client:
            outcome = await deliver_single_webhook(
                session, http_client, delivery.id, seeded_endpoint["endpoint_id"]
            )

        assert outcome == "exhausted"
        assert delivery.status == "exhausted"
        assert delivery.attempt_count == MAX_ATTEMPTS
        assert delivery.next_retry_at is None
        assert delivery.last_http_status == 502
        assert "502" in delivery.last_error

