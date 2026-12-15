import re
import uuid
from datetime import datetime, timezone
from typing import Any

import pytest
import pytest_asyncio
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from models.integrations import Base, WebhookDeliveryLog, WebhookEndpoint
from routers import webhooks_enforced as enforced_mod
from routers.webhooks_enforced import (
    enqueue_outbound_delivery,
    get_db_session,
)
from routers.webhooks_enforced import (
    router as enforced_router,
)


class SqliteEnforcedSession(AsyncSession):
    """Translates Postgres type casts used in workspace_quotas.py for SQLite tests."""

    async def execute(self, statement: Any, params: Any = None, **kw: Any):  # type: ignore[override]
        if hasattr(statement, "text") and isinstance(statement.text, str):
            sql = re.sub(r"::[a-zA-Z0-9_]+", "", statement.text)
            sql = re.sub(
                r"([a-zA-Z0-9_]+\.)?tenant_id\s*=\s*:([a-zA-Z0-9_]+)",
                r"(\1tenant_id = :\2 OR \1tenant_id = replace(:\2, '-', ''))",
                sql,
            )
            statement = sa_text(sql)
        return await super().execute(statement, params=params, **kw)


@pytest_asyncio.fixture
async def enforced_session_factory():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.execute(
            sa_text(
                """
                CREATE TABLE IF NOT EXISTS integration_workspaces (
                    tenant_id TEXT PRIMARY KEY,
                    owner_email TEXT NOT NULL,
                    stripe_customer_id TEXT,
                    stripe_subscription_id TEXT,
                    plan_tier TEXT NOT NULL DEFAULT 'starter',
                    subscription_status TEXT NOT NULL DEFAULT 'active',
                    monthly_endpoint_limit INTEGER NOT NULL DEFAULT 10,
                    monthly_delivery_limit INTEGER NOT NULL DEFAULT 100000,
                    current_period_end TEXT
                )
                """
            )
        )

    session_factory = async_sessionmaker(
        engine,
        expire_on_commit=False,
        class_=SqliteEnforcedSession,
    )
    try:
        yield session_factory
    finally:
        await engine.dispose()


async def _seed_workspace(
    session: AsyncSession,
    tenant_id: uuid.UUID,
    *,
    plan_tier: str = "starter",
    subscription_status: str = "active",
    monthly_endpoint_limit: int = 1,
    monthly_delivery_limit: int = 1,
) -> None:
    await session.execute(
        sa_text(
            """
            INSERT INTO integration_workspaces (
                tenant_id,
                owner_email,
                plan_tier,
                subscription_status,
                monthly_endpoint_limit,
                monthly_delivery_limit
            )
            VALUES (
                :tenant_id,
                :owner_email,
                :plan_tier,
                :subscription_status,
                :monthly_endpoint_limit,
                :monthly_delivery_limit
            )
            """
        ),
        {
            "tenant_id": str(tenant_id),
            "owner_email": "billing@example.com",
            "plan_tier": plan_tier,
            "subscription_status": subscription_status,
            "monthly_endpoint_limit": monthly_endpoint_limit,
            "monthly_delivery_limit": monthly_delivery_limit,
        },
    )



@pytest.mark.asyncio
async def test_create_endpoint_returns_429_when_endpoint_quota_exceeded(enforced_session_factory):
    async def override_db():
        async with enforced_session_factory() as session:
            yield session

    app = FastAPI()
    app.include_router(enforced_router)
    app.dependency_overrides[get_db_session] = override_db

    tenant_id = uuid.uuid4()
    async with enforced_session_factory() as session:
        await _seed_workspace(
            session,
            tenant_id,
            plan_tier="starter",
            subscription_status="active",
            monthly_endpoint_limit=1,
            monthly_delivery_limit=100,
        )
        session.add(
            WebhookEndpoint(
                id=uuid.uuid4(),
                tenant_id=tenant_id,
                recipe_id=None,
                ingest_token="tok_live_existing_ep_01",
                target_url="https://hooks.example.test/existing",
                signing_secret_hash="hash_existing_01",
                transform_config={},
                is_active=True,
            )
        )
        await session.commit()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        resp = await client.post(
            "/api/v1/webhooks/endpoints",
            json={
                "tenant_id": str(tenant_id),
                "target_url": "https://hooks.example.test/second",
                "field_mappings": {"email": "data.email"},
            },
        )

    assert resp.status_code == 429
    detail = resp.json()["detail"]
    assert detail["error"] == "quota_exceeded"
    assert detail["code"] == "endpoint_limit_exceeded"
    assert detail["current_usage"] == 1
    assert detail["limit"] == 1


@pytest.mark.asyncio
async def test_ingest_returns_429_for_new_event_when_delivery_quota_full_but_allows_dedup(
    enforced_session_factory,
):
    enqueued_ids: list[uuid.UUID] = []

    async def fake_enqueue(delivery_id: uuid.UUID) -> None:
        enqueued_ids.append(delivery_id)

    async def override_db():
        async with enforced_session_factory() as session:
            yield session

    app = FastAPI()
    app.include_router(enforced_router)
    app.dependency_overrides[get_db_session] = override_db
    app.dependency_overrides[enqueue_outbound_delivery] = lambda: fake_enqueue

    original_enqueue = enforced_mod.enqueue_outbound_delivery
    enforced_mod.enqueue_outbound_delivery = fake_enqueue

    tenant_id = uuid.uuid4()
    ingest_token = "tok_live_quota_ingest_01"
    now_utc = datetime.now(timezone.utc)

    try:
        async with enforced_session_factory() as session:
            await _seed_workspace(
                session,
                tenant_id,
                plan_tier="starter",
                subscription_status="active",
                monthly_endpoint_limit=10,
                monthly_delivery_limit=1,
            )
            endpoint = WebhookEndpoint(
                id=uuid.uuid4(),
                tenant_id=tenant_id,
                recipe_id=None,
                ingest_token=ingest_token,
                target_url="https://hooks.example.test/ingest",
                signing_secret_hash="hash_ingest_01",
                transform_config={},
                is_active=True,
            )
            session.add(endpoint)
            session.add(
                WebhookDeliveryLog(
                    id=uuid.uuid4(),
                    tenant_id=tenant_id,
                    endpoint_id=endpoint.id,
                    idempotency_key="idem-already-used",
                    status="delivered",
                    attempt_count=1,
                    request_payload={"id": "evt_used"},
                    created_at=now_utc,
                )
            )
            await session.commit()

        ingest_url = f"/api/v1/webhooks/ingest/{ingest_token}"
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://testserver") as client:
            # 1) Deduplicated event is still accepted (202) without breaching monthly limit
            dedup_resp = await client.post(
                ingest_url,
                json={"id": "evt_dedup", "hello": "world"},
                headers={"Idempotency-Key": "idem-already-used"},
            )
            # 2) Net-new event hits monthly_delivery_limit and returns 429
            overage_resp = await client.post(
                ingest_url,
                json={"id": "evt_overage", "hello": "overage"},
                headers={"Idempotency-Key": "idem-overage-01"},
            )

        assert dedup_resp.status_code == 202
        assert dedup_resp.json()["deduplicated"] is True
        assert len(enqueued_ids) == 0

        assert overage_resp.status_code == 429
        detail = overage_resp.json()["detail"]
        assert detail["error"] == "quota_exceeded"
        assert detail["code"] == "monthly_delivery_limit_exceeded"
        assert detail["current_usage"] == 1
        assert detail["limit"] == 1
    finally:
        enforced_mod.enqueue_outbound_delivery = original_enqueue

