import json
import re
import uuid
from typing import Any

import httpx
import pytest
import pytest_asyncio
from sqlalchemy import text as sa_text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from models.integrations import Base, IntegrationRecipe
from scripts import retry_indexnow_failures as retry_mod
from scripts import submit_integration_indexnow as submit_mod
from scripts.retry_indexnow_failures import retry_failed_batches
from scripts.submit_integration_indexnow import submit_indexnow_batches


class _FakeResponse:
    def __init__(self, status_code: int, text_body: str = "") -> None:
        self.status_code = status_code
        self.text = text_body


class _ScriptedAsyncClient:
    """Minimal async context-managed HTTP client stub for deterministic IndexNow tests."""

    def __init__(self, outcomes: list[Any], recorded_calls: list[dict[str, Any]]) -> None:
        self._outcomes = list(outcomes)
        self._recorded_calls = recorded_calls

    async def __aenter__(self) -> "_ScriptedAsyncClient":
        return self

    async def __aexit__(self, exc_type, exc, tb) -> None:
        return None

    async def post(self, url: str, json: dict[str, Any] | None = None, headers: dict[str, str] | None = None):
        self._recorded_calls.append({"url": url, "json": json, "headers": headers})
        next_item = self._outcomes.pop(0) if self._outcomes else _FakeResponse(200, "")
        if isinstance(next_item, Exception):
            raise next_item
        return next_item


class SqliteIndexNowSession(AsyncSession):
    """Translates Postgres SQL idioms used in the IndexNow scripts for SQLite async tests."""

    async def execute(self, statement: Any, params: Any = None, **kw: Any):  # type: ignore[override]
        if hasattr(statement, "text") and isinstance(statement.text, str):
            sql = statement.text.strip()
            upper = sql.upper()

            if "ALTER TABLE INTEGRATION_RECIPES" in upper and "ADD COLUMN" in upper:
                cols = (await super().execute(sa_text("PRAGMA table_info(integration_recipes)"))).all()
                existing_cols = {str(r[1]) for r in cols}
                if "indexnow_submitted_at" not in existing_cols:
                    return await super().execute(
                        sa_text("ALTER TABLE integration_recipes ADD COLUMN indexnow_submitted_at TEXT")
                    )
                return await super().execute(sa_text("SELECT 1"))

            if "CREATE TABLE IF NOT EXISTS INDEXNOW_BATCH_FAILURES" in upper:
                sql = """
                CREATE TABLE IF NOT EXISTS indexnow_batch_failures (
                    id TEXT PRIMARY KEY,
                    batch_label TEXT NOT NULL,
                    http_status INTEGER,
                    error_detail TEXT NOT NULL,
                    url_count INTEGER NOT NULL,
                    failed_urls TEXT NOT NULL DEFAULT '[]',
                    attempt_count INTEGER NOT NULL DEFAULT 1,
                    resolved_at TEXT,
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP
                )
                """
                return await super().execute(sa_text(sql))

            sql = re.sub(
                r"\b([a-zA-Z0-9_]+\.)?id\s*=\s*:([a-zA-Z0-9_]+)",
                r"(\1id = :\2 OR \1id = replace(:\2, '-', ''))",
                sql,
            )

            # Handle `WHERE id = ANY(:recipe_ids)` in SQLite
            if "= ANY(:recipe_ids)" in sql and isinstance(params, dict) and "recipe_ids" in params:
                raw_ids = [str(rid) for rid in (params.get("recipe_ids") or [])]
                if not raw_ids:
                    return await super().execute(sa_text("SELECT 1 WHERE 0"))
                all_ids = []
                for rid in raw_ids:
                    all_ids.append(rid)
                    all_ids.append(rid.replace("-", ""))
                placeholders = ", ".join(f":rid_{i}" for i in range(len(all_ids)))
                sql = sql.replace("= ANY(:recipe_ids)", f"IN ({placeholders})")
                new_params = {k: v for k, v in params.items() if k != "recipe_ids"}
                for i, rid in enumerate(all_ids):
                    new_params[f"rid_{i}"] = rid
                params = new_params

            sql = re.sub(r"CAST\((:[a-zA-Z0-9_]+)\s+AS\s+jsonb\)", r"\1", sql, flags=re.IGNORECASE)
            sql = re.sub(r"::[a-zA-Z0-9_]+", "", sql)
            sql = re.sub(r"\bNOW\(\)", "CURRENT_TIMESTAMP", sql, flags=re.IGNORECASE)
            statement = sa_text(sql)

        return await super().execute(statement, params=params, **kw)


@pytest_asyncio.fixture
async def indexnow_session_factory():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(
        engine,
        expire_on_commit=False,
        class_=SqliteIndexNowSession,
    )
    try:
        yield session_factory
    finally:
        await engine.dispose()


async def _add_recipe(
    session: AsyncSession,
    source_slug: str,
    target_slug: str,
    *,
    is_published: bool = True,
) -> uuid.UUID:
    recipe_id = uuid.uuid4()
    recipe = IntegrationRecipe(
        id=recipe_id,
        source_slug=source_slug,
        source_name=source_slug.title(),
        target_slug=target_slug,
        target_name=target_slug.title(),
        category="webhook",
        summary=f"Route {source_slug} webhooks to {target_slug}.",
        field_mappings={"fields": {"id": "id"}},
        sample_payload={"id": "evt_123"},
        is_published=is_published,
    )
    session.add(recipe)
    return recipe_id



@pytest.mark.asyncio
async def test_submit_batches_accepts_200_and_marks_recipes_submitted(
    monkeypatch, indexnow_session_factory
):
    recorded_calls: list[dict[str, Any]] = []
    monkeypatch.setattr(
        submit_mod.httpx,
        "AsyncClient",
        lambda timeout=20.0: _ScriptedAsyncClient([_FakeResponse(200, "")], recorded_calls),
    )

    async with indexnow_session_factory() as session:
        r1 = await _add_recipe(session, "stripe", "slack", is_published=True)
        r2 = await _add_recipe(session, "hubspot", "notion", is_published=True)
        r3 = await _add_recipe(session, "draft", "hidden", is_published=False)
        await session.commit()

    summary = await submit_indexnow_batches(
        session_factory=indexnow_session_factory,
        site_url="https://hooks.example.com",
        api_key="idx_key_123",
        batch_size=50,
    )

    assert summary == {"total_found": 2, "submitted": 2, "failed": 0}
    assert len(recorded_calls) == 1
    sent_urls = recorded_calls[0]["json"]["urlList"]
    assert "https://hooks.example.com/integrations/stripe-to-slack" in sent_urls
    assert "https://hooks.example.com/integrations/hubspot-to-notion" in sent_urls
    assert "https://hooks.example.com/integrations/draft-to-hidden" not in sent_urls

    async with indexnow_session_factory() as session:
        rows = (
            await session.execute(
                sa_text(
                    "SELECT id, indexnow_submitted_at FROM integration_recipes"
                )
            )
        ).all()
        by_id = {str(uuid.UUID(str(row.id)) if len(str(row.id)) == 32 else row.id): row.indexnow_submitted_at for row in rows}
        assert by_id[str(r1)] is not None
        assert by_id[str(r2)] is not None
        assert by_id[str(r3)] is None

    # Second run with no new unsubmitted recipes should make zero HTTP calls
    second_calls: list[dict[str, Any]] = []
    monkeypatch.setattr(
        submit_mod.httpx,
        "AsyncClient",
        lambda timeout=20.0: _ScriptedAsyncClient([], second_calls),
    )
    second_summary = await submit_indexnow_batches(
        session_factory=indexnow_session_factory,
        site_url="https://hooks.example.com",
        api_key="idx_key_123",
    )
    assert second_summary == {"total_found": 0, "submitted": 0, "failed": 0}
    assert len(second_calls) == 0


@pytest.mark.asyncio
async def test_submit_batches_logs_failure_without_marking_submitted(
    monkeypatch, indexnow_session_factory
):
    recorded_calls: list[dict[str, Any]] = []
    monkeypatch.setattr(
        submit_mod.httpx,
        "AsyncClient",
        lambda timeout=20.0: _ScriptedAsyncClient(
            [_FakeResponse(503, "Service Unavailable")], recorded_calls
        ),
    )

    async with indexnow_session_factory() as session:
        r1 = await _add_recipe(session, "airtable", "postgres", is_published=True)
        await session.commit()

    summary = await submit_indexnow_batches(
        session_factory=indexnow_session_factory,
        site_url="https://hooks.example.com",
        api_key="idx_key_123",
    )

    assert summary == {"total_found": 1, "submitted": 0, "failed": 1}
    assert len(recorded_calls) == 1

    async with indexnow_session_factory() as session:
        recipe_row = (
            await session.execute(
                sa_text("SELECT indexnow_submitted_at FROM integration_recipes WHERE id = :id"),
                {"id": str(r1)},
            )
        ).first()
        assert recipe_row is not None
        assert recipe_row.indexnow_submitted_at is None

        failure_rows = (
            await session.execute(
                sa_text(
                    "SELECT http_status, url_count, failed_urls, attempt_count, resolved_at "
                    "FROM indexnow_batch_failures"
                )
            )
        ).all()
        assert len(failure_rows) == 1
        assert failure_rows[0].http_status == 503
        assert failure_rows[0].url_count == 1
        assert failure_rows[0].attempt_count == 1
        assert failure_rows[0].resolved_at is None
        parsed_urls = json.loads(failure_rows[0].failed_urls)
        assert parsed_urls == ["https://hooks.example.com/integrations/airtable-to-postgres"]


@pytest.mark.asyncio
async def test_retry_failed_batches_increments_attempts_and_resolves_on_success(
    monkeypatch, indexnow_session_factory
):
    async with indexnow_session_factory() as session:
        await submit_mod.ensure_indexnow_columns_and_table(session)
        r_ok = await _add_recipe(session, "shopify", "linear", is_published=True)
        r_fail = await _add_recipe(session, "intercom", "zendesk", is_published=True)

        ok_failure_id = "00000000-0000-0000-0000-000000000001"
        bad_failure_id = "ffffffff-ffff-ffff-ffff-ffffffffffff"

        await session.execute(
            sa_text(
                """
                INSERT INTO indexnow_batch_failures (
                    id, batch_label, http_status, error_detail, url_count, failed_urls, attempt_count
                )
                VALUES
                    (:id1, 'batch-ok', 500, 'HTTP 500', 1, :urls1, 1),
                    (:id2, 'batch-bad', 429, 'HTTP 429', 1, :urls2, 2)
                """
            ),
            {
                "id1": ok_failure_id,
                "urls1": json.dumps(["https://hooks.example.com/integrations/shopify-to-linear"]),
                "id2": bad_failure_id,
                "urls2": json.dumps(["https://hooks.example.com/integrations/intercom-to-zendesk"]),
            },
        )
        await session.commit()

    recorded_calls: list[dict[str, Any]] = []
    monkeypatch.setattr(
        retry_mod.httpx,
        "AsyncClient",
        lambda timeout=20.0: _ScriptedAsyncClient(
            [
                _FakeResponse(202, "Accepted"),
                httpx.ConnectTimeout("timed out"),
            ],
            recorded_calls,
        ),
    )

    result = await retry_failed_batches(
        session_factory=indexnow_session_factory,
        site_url="https://hooks.example.com",
        api_key="idx_key_123",
        max_attempts=5,
    )

    assert result == {
        "batches_processed": 2,
        "resolved": 1,
        "still_failing": 1,
        "urls_retried": 2,
    }
    assert len(recorded_calls) == 2

    async with indexnow_session_factory() as session:
        ok_row = (
            await session.execute(
                sa_text(
                    "SELECT attempt_count, resolved_at FROM indexnow_batch_failures WHERE id = :id"
                ),
                {"id": ok_failure_id},
            )
        ).first()
        assert ok_row is not None
        assert ok_row.attempt_count == 2
        assert ok_row.resolved_at is not None

        bad_row = (
            await session.execute(
                sa_text(
                    "SELECT attempt_count, resolved_at FROM indexnow_batch_failures WHERE id = :id"
                ),
                {"id": bad_failure_id},
            )
        ).first()
        assert bad_row is not None
        assert bad_row.attempt_count == 3
        assert bad_row.resolved_at is None

        ok_recipe = (
            await session.execute(
                sa_text("SELECT indexnow_submitted_at FROM integration_recipes WHERE id = :id"),
                {"id": str(r_ok)},
            )
        ).first()
        assert ok_recipe is not None
        assert ok_recipe.indexnow_submitted_at is not None

        bad_recipe = (
            await session.execute(
                sa_text("SELECT indexnow_submitted_at FROM integration_recipes WHERE id = :id"),
                {"id": str(r_fail)},
            )
        ).first()
        assert bad_recipe is not None
        assert bad_recipe.indexnow_submitted_at is None


