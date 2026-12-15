import re
import uuid
from datetime import datetime, timezone
from typing import Any

import pytest
import pytest_asyncio
from sqlalchemy import text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from models.integrations import Base, WebhookDeliveryLog, WebhookEndpoint
from services.workspace_quotas import (
    QuotaExceededError,
    assert_can_create_endpoint,
    assert_can_queue_deliveries,
)


class SqliteQuotaSession(AsyncSession):
    """Translates minimal Postgres type casts used in workspace_quotas.py for SQLite tests."""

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
async def quota_session_factory():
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
        class_=SqliteQuotaSession,
    )
    try:
        yield session_factory
    finally:
        await engine.dispose()


async def _insert_workspace(
    session: AsyncSession,
    tenant_id: uuid.UUID,
    *,
    plan_tier: str = "starter",
    subscription_status: str = "active",
    monthly_endpoint_limit: int = 10,
    monthly_delivery_limit: int = 100,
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
            "owner_email": "ops@example.com",
            "plan_tier": plan_tier,
            "subscription_status": subscription_status,
            "monthly_endpoint_limit": monthly_endpoint_limit,
            "monthly_delivery_limit": monthly_delivery_limit,
        },
    )



@pytest.mark.asyncio
async def test_active_plan_allows_endpoint_and_delivery_within_limits(quota_session_factory):
    tenant_id = uuid.uuid4()
    now_utc = datetime(2026, 12, 14, 18, 0, tzinfo=timezone.utc)

    async with quota_session_factory() as session:
        await _insert_workspace(
            session,
            tenant_id,
            plan_tier="growth",
            subscription_status="trialing",
            monthly_endpoint_limit=3,
            monthly_delivery_limit=5,
        )
        endpoint = WebhookEndpoint(
            id=uuid.uuid4(),
            tenant_id=tenant_id,
            recipe_id=None,
            ingest_token="tok_live_quota_ok_01",
            target_url="https://hooks.example.test/ok",
            signing_secret_hash="hash_ok_01",
            transform_config={},
            is_active=True,
        )
        session.add(endpoint)
        session.add(
            WebhookDeliveryLog(
                id=uuid.uuid4(),
                tenant_id=tenant_id,
                endpoint_id=endpoint.id,
                idempotency_key="idem-dec-1",
                status="delivered",
                attempt_count=1,
                request_payload={"ok": True},
                created_at=datetime(2026, 12, 2, 12, 0, tzinfo=timezone.utc),
            )
        )
        # Prior-month delivery should not count against December quota
        session.add(
            WebhookDeliveryLog(
                id=uuid.uuid4(),
                tenant_id=tenant_id,
                endpoint_id=endpoint.id,
                idempotency_key="idem-nov-1",
                status="delivered",
                attempt_count=1,
                request_payload={"ok": True},
                created_at=datetime(2026, 11, 25, 12, 0, tzinfo=timezone.utc),
            )
        )
        await session.commit()

        ep_snap = await assert_can_create_endpoint(session, tenant_id, additional_endpoints=2)
        assert ep_snap.endpoints_used == 1
        assert ep_snap.monthly_endpoint_limit == 3

        del_snap = await assert_can_queue_deliveries(
            session, tenant_id, additional_deliveries=4, now_utc=now_utc
        )
        assert del_snap.monthly_deliveries_used == 1
        assert del_snap.monthly_delivery_limit == 5


@pytest.mark.asyncio
async def test_inactive_subscription_blocks_endpoint_and_delivery(quota_session_factory):
    tenant_id = uuid.uuid4()

    async with quota_session_factory() as session:
        await _insert_workspace(
            session,
            tenant_id,
            plan_tier="starter",
            subscription_status="canceled",
            monthly_endpoint_limit=10,
            monthly_delivery_limit=100,
        )
        await session.commit()

        with pytest.raises(QuotaExceededError) as ep_exc:
            await assert_can_create_endpoint(session, tenant_id)
        assert ep_exc.value.code == "subscription_inactive"

        with pytest.raises(QuotaExceededError) as del_exc:
            await assert_can_queue_deliveries(session, tenant_id)
        assert del_exc.value.code == "subscription_inactive"


@pytest.mark.asyncio
async def test_endpoint_and_monthly_delivery_limit_breaches_raise(quota_session_factory):
    tenant_id = uuid.uuid4()
    now_utc = datetime(2026, 12, 14, 18, 0, tzinfo=timezone.utc)

    async with quota_session_factory() as session:
        await _insert_workspace(
            session,
            tenant_id,
            plan_tier="starter",
            subscription_status="active",
            monthly_endpoint_limit=1,
            monthly_delivery_limit=2,
        )
        endpoint = WebhookEndpoint(
            id=uuid.uuid4(),
            tenant_id=tenant_id,
            recipe_id=None,
            ingest_token="tok_live_quota_cap_01",
            target_url="https://hooks.example.test/cap",
            signing_secret_hash="hash_cap_01",
            transform_config={},
            is_active=True,
        )
        session.add(endpoint)
        for idx in range(2):
            session.add(
                WebhookDeliveryLog(
                    id=uuid.uuid4(),
                    tenant_id=tenant_id,
                    endpoint_id=endpoint.id,
                    idempotency_key=f"idem-cap-{idx}",
                    status="pending",
                    attempt_count=0,
                    request_payload={"idx": idx},
                    created_at=datetime(2026, 12, 10, 8, 0, tzinfo=timezone.utc),
                )
            )
        await session.commit()

        # Already at 1/1 endpoints
        with pytest.raises(QuotaExceededError) as ep_exc:
            await assert_can_create_endpoint(session, tenant_id, additional_endpoints=1)
        assert ep_exc.value.code == "endpoint_limit_exceeded"
        assert ep_exc.value.current_usage == 1
        assert ep_exc.value.limit == 1

        # Already at 2/2 December deliveries
        with pytest.raises(QuotaExceededError) as del_exc:
            await assert_can_queue_deliveries(
                session, tenant_id, additional_deliveries=1, now_utc=now_utc
            )
        assert del_exc.value.code == "monthly_delivery_limit_exceeded"
        assert del_exc.value.current_usage == 2
        assert del_exc.value.limit == 2

