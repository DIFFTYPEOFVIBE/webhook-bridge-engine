import re
import uuid
from typing import Any

import pytest
import pytest_asyncio
from sqlalchemy import text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from models.integrations import Base, IntegrationRecipe
from scripts import verify_prelaunch as prelaunch_mod
from scripts.verify_prelaunch import check_required_env_vars, run_verification


class SqlitePrelaunchSession(AsyncSession):
    """Translates minimal Postgres catalog & filter syntax for SQLite prelaunch tests."""

    def __init__(self, *args: Any, simulated_tables: set[str] | None = None, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._simulated_tables = simulated_tables

    async def execute(self, statement: Any, params: Any = None, **kw: Any):  # type: ignore[override]
        if hasattr(statement, "text") and isinstance(statement.text, str):
            sql = statement.text.strip()
            upper = sql.upper()

            if "FROM PG_TABLES" in upper:
                names = sorted(self._simulated_tables or set())
                if not names:
                    return await super().execute(sa_text("SELECT '' AS tablename WHERE 1 = 0"))
                bind_params = {f"t_{i}": name for i, name in enumerate(names)}
                # Materialize virtual rows via UNION ALL for SQLite compatibility
                union_sql = " UNION ALL ".join(f"SELECT :t_{i} AS tablename" for i in range(len(names)))
                return await super().execute(sa_text(union_sql), bind_params)

            if "COUNT(*) FILTER (WHERE IS_PUBLISHED IS TRUE)" in upper:
                sql = """
                SELECT
                    COUNT(*) AS total_count,
                    COALESCE(SUM(CASE WHEN is_published IN (1, TRUE) THEN 1 ELSE 0 END), 0) AS published_count,
                    COALESCE(
                        SUM(
                            CASE
                                WHEN is_published IN (1, TRUE) AND indexnow_submitted_at IS NULL THEN 1
                                ELSE 0
                            END
                        ),
                        0
                    ) AS pending_indexnow_count
                FROM integration_recipes
                """
                return await super().execute(sa_text(sql))

            sql = re.sub(r"::[a-zA-Z0-9_]+", "", sql)
            statement = sa_text(sql)

        return await super().execute(statement, params=params, **kw)


@pytest_asyncio.fixture
async def prelaunch_engine_factory():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.execute(
            sa_text("ALTER TABLE integration_recipes ADD COLUMN indexnow_submitted_at TEXT")
        )

    def make_factory(simulated_tables: set[str]):
        return async_sessionmaker(
            engine,
            expire_on_commit=False,
            class_=lambda *args, **kwargs: SqlitePrelaunchSession(
                *args, simulated_tables=simulated_tables, **kwargs
            ),
        )

    try:
        yield engine, make_factory
    finally:
        await engine.dispose()


class _EngineProxy:
    def __init__(self, target: Any) -> None:
        self._target = target

    async def dispose(self) -> None:
        pass

    def __getattr__(self, name: str) -> Any:
        return getattr(self._target, name)


def _patch_prelaunch_engine(monkeypatch, engine, factory):
    proxy = _EngineProxy(engine)
    monkeypatch.setattr(
        prelaunch_mod,
        "create_async_engine",
        lambda *_args, **_kwargs: proxy,
    )
    monkeypatch.setattr(
        prelaunch_mod,
        "async_sessionmaker",
        lambda *_args, **_kwargs: factory,
    )




def test_check_required_env_vars_reports_missing_keys(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.delenv("STRIPE_WEBHOOK_SECRET", raising=False)
    monkeypatch.delenv("NEXT_PUBLIC_SITE_URL", raising=False)
    monkeypatch.delenv("SITE_URL", raising=False)
    monkeypatch.delenv("INDEXNOW_KEY", raising=False)

    report = check_required_env_vars()
    assert report["ok"] is False
    assert "DATABASE_URL" in report["missing"]
    assert "STRIPE_WEBHOOK_SECRET" in report["missing"]
    assert "INDEXNOW_KEY" in report["missing"]
    assert "NEXT_PUBLIC_SITE_URL or SITE_URL" in report["missing"]


@pytest.mark.asyncio
async def test_run_verification_fails_when_required_tables_missing(
    monkeypatch, prelaunch_engine_factory
):
    engine, make_factory = prelaunch_engine_factory
    monkeypatch.setenv("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
    monkeypatch.setenv("STRIPE_WEBHOOK_SECRET", "whsec_test_123")
    monkeypatch.setenv("NEXT_PUBLIC_SITE_URL", "https://example.com")
    monkeypatch.setenv("INDEXNOW_KEY", "indexnow_key_abc")

    partial_tables = {
        "integration_recipes",
        "webhook_endpoints",
        "webhook_delivery_logs",
    }
    _patch_prelaunch_engine(monkeypatch, engine, make_factory(partial_tables))

    ready, report = await run_verification(min_published_recipes=0)
    assert ready is False
    assert report["env"]["ok"] is True
    assert report["database"]["ok"] is False
    assert "integration_workspaces" in report["database"]["missing_tables"]
    assert "indexnow_batch_failures" in report["database"]["missing_tables"]


@pytest.mark.asyncio
async def test_run_verification_checks_published_recipe_count_and_passes(
    monkeypatch, prelaunch_engine_factory
):
    engine, make_factory = prelaunch_engine_factory
    monkeypatch.setenv("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
    monkeypatch.setenv("STRIPE_WEBHOOK_SECRET", "whsec_test_123")
    monkeypatch.setenv("NEXT_PUBLIC_SITE_URL", "https://example.com")
    monkeypatch.setenv("INDEXNOW_KEY", "indexnow_key_abc")

    all_tables = set(prelaunch_mod.REQUIRED_TABLES)
    factory = make_factory(all_tables)
    _patch_prelaunch_engine(monkeypatch, engine, factory)

    async with factory() as session:
        session.add(
            IntegrationRecipe(
                id=uuid.uuid4(),
                source_slug="stripe",
                source_name="Stripe",
                target_slug="slack",
                target_name="Slack",
                category="webhook",
                summary="Send Stripe events to Slack.",
                field_mappings={"fields": {"event": "type"}},
                sample_payload={"type": "invoice.paid"},
                is_published=True,
            )
        )
        session.add(
            IntegrationRecipe(
                id=uuid.uuid4(),
                source_slug="hubspot",
                source_name="HubSpot",
                target_slug="notion",
                target_name="Notion",
                category="crm",
                summary="Draft recipe not yet published.",
                field_mappings={"fields": {"email": "email"}},
                sample_payload={"email": "draft@example.com"},
                is_published=False,
            )
        )
        await session.commit()

    # Fails when requiring 2 published recipes but only 1 is published
    ready_high_floor, report_high = await run_verification(min_published_recipes=2)
    assert ready_high_floor is False
    assert report_high["database"]["total_recipes"] == 2
    assert report_high["database"]["published_recipes"] == 1
    assert report_high["database"]["pending_indexnow_recipes"] == 1

    # Passes when requiring 1 published recipe and all tables/env vars are present
    ready_ok, report_ok = await run_verification(min_published_recipes=1)
    assert ready_ok is True
    assert report_ok["database"]["ok"] is True

