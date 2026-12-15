import hashlib
import hmac
import json
import re
import time
import uuid
from typing import Any

import pytest
import pytest_asyncio
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from models.integrations import Base, IntegrationRecipe, WebhookEndpoint
from routers.stripe_billing import get_db_session
from routers.stripe_billing import router as stripe_router

TEST_WEBHOOK_SECRET = "whsec_test_stripe_signing_secret_98765"


def _build_stripe_signature(payload_bytes: bytes, secret: str, timestamp: int | None = None) -> str:
    ts = int(time.time()) if timestamp is None else timestamp
    signed_payload = f"{ts}.".encode("utf-8") + payload_bytes
    digest = hmac.new(secret.encode("utf-8"), signed_payload, hashlib.sha256).hexdigest()
    return f"t={ts},v1={digest}"


class SqliteCompatSession(AsyncSession):
    """Translates minimal Postgres SQL idioms used in stripe_billing.py for in-memory SQLite tests."""

    async def execute(self, statement: Any, params: Any = None, **kw: Any):  # type: ignore[override]
        if hasattr(statement, "text") and isinstance(statement.text, str):
            sql = statement.text.strip()
            upper = sql.upper()

            if upper.startswith("CREATE TABLE IF NOT EXISTS INTEGRATION_WORKSPACES"):
                sql = """
                CREATE TABLE IF NOT EXISTS integration_workspaces (
                    tenant_id TEXT PRIMARY KEY,
                    owner_email TEXT NOT NULL,
                    stripe_customer_id TEXT UNIQUE,
                    stripe_subscription_id TEXT UNIQUE,
                    plan_tier TEXT NOT NULL DEFAULT 'starter',
                    subscription_status TEXT NOT NULL DEFAULT 'active',
                    monthly_endpoint_limit INTEGER NOT NULL DEFAULT 10,
                    monthly_delivery_limit INTEGER NOT NULL DEFAULT 100000,
                    current_period_end TEXT,
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
                )
                """
            elif upper.startswith("CREATE TABLE IF NOT EXISTS STRIPE_WEBHOOK_EVENTS"):
                sql = """
                CREATE TABLE IF NOT EXISTS stripe_webhook_events (
                    event_id TEXT PRIMARY KEY,
                    event_type TEXT NOT NULL,
                    livemode INTEGER NOT NULL DEFAULT 0,
                    processed_at TEXT DEFAULT CURRENT_TIMESTAMP
                )
                """
            else:
                sql = re.sub(r"::[a-zA-Z0-9_]+", "", sql)
                sql = re.sub(r"\bNOW\(\)", "CURRENT_TIMESTAMP", sql, flags=re.IGNORECASE)
                sql = re.sub(
                    r"\bON CONFLICT\s*\(([^)]+)\)\s*DO NOTHING",
                    r"ON CONFLICT (\1) DO NOTHING",
                    sql,
                    flags=re.IGNORECASE,
                )
                sql = re.sub(
                    r"\bON CONFLICT\s*\(([^)]+)\)\s*DO UPDATE SET",
                    r"ON CONFLICT (\1) DO UPDATE SET",
                    sql,
                    flags=re.IGNORECASE,
                )
                sql = re.sub(
                    r"([a-zA-Z0-9_]+\.)?tenant_id\s*=\s*:([a-zA-Z0-9_]+)",
                    r"(\1tenant_id = :\2 OR \1tenant_id = replace(:\2, '-', ''))",
                    sql,
                )

            statement = sa_text(sql)

        return await super().execute(statement, params=params, **kw)


@pytest_asyncio.fixture
async def billing_session_factory(monkeypatch):
    monkeypatch.setenv("STRIPE_WEBHOOK_SECRET", TEST_WEBHOOK_SECRET)

    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(
        engine,
        expire_on_commit=False,
        class_=SqliteCompatSession,
    )
    try:
        yield session_factory
    finally:
        await engine.dispose()


@pytest_asyncio.fixture
async def seeded_recipe(billing_session_factory) -> IntegrationRecipe:
    async with billing_session_factory() as session:
        recipe = IntegrationRecipe(
            id=uuid.uuid4(),
            source_slug="stripe",
            source_name="Stripe",
            target_slug="gohighlevel",
            target_name="GoHighLevel",
            category="crm",
            summary="Route Stripe checkout events into GoHighLevel contacts.",
            field_mappings={"fields": {"email": "data.object.customer_email"}},
            sample_payload={"data": {"object": {"customer_email": "lead@example.com"}}},
            is_published=True,
        )
        session.add(recipe)
        await session.commit()
        return recipe




@pytest.mark.asyncio
async def test_rejects_invalid_and_expired_stripe_signatures(billing_session_factory):
    async def override_db():
        async with billing_session_factory() as session:
            yield session

    app = FastAPI()
    app.include_router(stripe_router)
    app.dependency_overrides[get_db_session] = override_db

    event_payload = {
        "id": "evt_test_bad_sig_001",
        "type": "checkout.session.completed",
        "livemode": False,
        "data": {"object": {"id": "cs_test_001"}},
    }
    raw_body = json.dumps(event_payload).encode("utf-8")
    stale_sig = _build_stripe_signature(raw_body, TEST_WEBHOOK_SECRET, timestamp=int(time.time()) - 900)
    wrong_secret_sig = _build_stripe_signature(raw_body, "whsec_wrong_secret")

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        stale_resp = await client.post(
            "/api/v1/billing/stripe/webhook",
            content=raw_body,
            headers={"Stripe-Signature": stale_sig, "Content-Type": "application/json"},
        )
        wrong_resp = await client.post(
            "/api/v1/billing/stripe/webhook",
            content=raw_body,
            headers={"Stripe-Signature": wrong_secret_sig, "Content-Type": "application/json"},
        )

    assert stale_resp.status_code == 400
    assert wrong_resp.status_code == 400


@pytest.mark.asyncio
async def test_checkout_completed_provisions_workspace_and_starter_endpoint(
    billing_session_factory, seeded_recipe
):
    async def override_db():
        async with billing_session_factory() as session:
            yield session

    app = FastAPI()
    app.include_router(stripe_router)
    app.dependency_overrides[get_db_session] = override_db

    tenant_id = str(uuid.uuid4())
    checkout_event = {
        "id": "evt_checkout_prov_001",
        "type": "checkout.session.completed",
        "livemode": False,
        "data": {
            "object": {
                "id": "cs_live_test_001",
                "customer": "cus_test_scale_01",
                "subscription": "sub_test_scale_01",
                "customer_email": "founder@scaleops.io",
                "metadata": {
                    "tenant_id": tenant_id,
                    "plan_tier": "scale",
                    "recipe_slug": "stripe-to-gohighlevel",
                    "target_url": "https://hooks.scaleops.io/ghl",
                },
            }
        },
    }
    raw_body = json.dumps(checkout_event).encode("utf-8")
    sig_header = _build_stripe_signature(raw_body, TEST_WEBHOOK_SECRET)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        first_resp = await client.post(
            "/api/v1/billing/stripe/webhook",
            content=raw_body,
            headers={"Stripe-Signature": sig_header, "Content-Type": "application/json"},
        )
        # Replay identical event ID to verify idempotent deduplication
        dup_resp = await client.post(
            "/api/v1/billing/stripe/webhook",
            content=raw_body,
            headers={"Stripe-Signature": sig_header, "Content-Type": "application/json"},
        )

    assert first_resp.status_code == 200
    first_data = first_resp.json()
    assert first_data["deduplicated"] is False
    assert first_data["tenant_id"] == tenant_id

    assert dup_resp.status_code == 200
    assert dup_resp.json()["deduplicated"] is True

    async with billing_session_factory() as session:
        ws_row = (
            await session.execute(
                sa_text(
                    """
                    SELECT owner_email, plan_tier, subscription_status,
                           monthly_endpoint_limit, monthly_delivery_limit
                    FROM integration_workspaces
                    WHERE tenant_id = :tenant_id
                    """
                ),
                {"tenant_id": tenant_id},
            )
        ).first()
        assert ws_row is not None
        assert ws_row.owner_email == "founder@scaleops.io"
        assert ws_row.plan_tier == "scale"
        assert ws_row.subscription_status == "active"
        assert ws_row.monthly_endpoint_limit == 100
        assert ws_row.monthly_delivery_limit == 2_500_000

        endpoints = (
            await session.execute(
                sa_text("SELECT id, target_url, is_active FROM webhook_endpoints WHERE tenant_id = :tid"),
                {"tid": tenant_id},
            )
        ).all()
        assert len(endpoints) == 1
        assert endpoints[0].target_url == "https://hooks.scaleops.io/ghl"
        assert bool(endpoints[0].is_active) is True



@pytest.mark.asyncio
async def test_subscription_deleted_deactivates_tenant_endpoints(billing_session_factory):
    async def override_db():
        async with billing_session_factory() as session:
            yield session

    app = FastAPI()
    app.include_router(stripe_router)
    app.dependency_overrides[get_db_session] = override_db

    tenant_uuid = uuid.uuid4()
    async with billing_session_factory() as session:
        await session.execute(
            sa_text(
                """
                CREATE TABLE IF NOT EXISTS integration_workspaces (
                    tenant_id TEXT PRIMARY KEY,
                    owner_email TEXT NOT NULL,
                    stripe_customer_id TEXT UNIQUE,
                    stripe_subscription_id TEXT UNIQUE,
                    plan_tier TEXT NOT NULL DEFAULT 'starter',
                    subscription_status TEXT NOT NULL DEFAULT 'active',
                    monthly_endpoint_limit INTEGER NOT NULL DEFAULT 10,
                    monthly_delivery_limit INTEGER NOT NULL DEFAULT 100000,
                    current_period_end TEXT,
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
                )
                """
            )
        )
        await session.execute(
            sa_text(
                """
                INSERT INTO integration_workspaces (
                    tenant_id, owner_email, stripe_customer_id, stripe_subscription_id,
                    plan_tier, subscription_status
                )
                VALUES (
                    :tid, 'cancel@example.com', 'cus_cancel_01', 'sub_cancel_01',
                    'growth', 'active'
                )
                """
            ),
            {"tid": str(tenant_uuid)},
        )
        endpoint = WebhookEndpoint(
            id=uuid.uuid4(),
            tenant_id=tenant_uuid,
            recipe_id=None,
            ingest_token="tok_live_cancel_test_01",
            target_url="https://hooks.example.com/cancel",
            signing_secret_hash="hash_cancel_01",
            transform_config={},
            is_active=True,
        )
        session.add(endpoint)
        await session.commit()

    cancel_event = {
        "id": "evt_sub_deleted_001",
        "type": "customer.subscription.deleted",
        "livemode": False,
        "data": {
            "object": {
                "id": "sub_cancel_01",
                "customer": "cus_cancel_01",
                "status": "canceled",
            }
        },
    }
    raw_body = json.dumps(cancel_event).encode("utf-8")
    sig_header = _build_stripe_signature(raw_body, TEST_WEBHOOK_SECRET)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        resp = await client.post(
            "/api/v1/billing/stripe/webhook",
            content=raw_body,
            headers={"Stripe-Signature": sig_header, "Content-Type": "application/json"},
        )

    assert resp.status_code == 200
    assert resp.json()["tenant_id"] == str(tenant_uuid)

    async with billing_session_factory() as session:
        ws_row = (
            await session.execute(
                sa_text("SELECT subscription_status FROM integration_workspaces WHERE tenant_id = :tid"),
                {"tid": str(tenant_uuid)},
            )
        ).first()
        assert ws_row is not None
        assert ws_row.subscription_status == "canceled"

        ep_rows = (
            await session.execute(
                sa_text("SELECT is_active FROM webhook_endpoints WHERE tenant_id = :tid"),
                {"tid": str(tenant_uuid)},
            )
        ).all()
        assert len(ep_rows) == 1
        assert bool(ep_rows[0].is_active) is False

