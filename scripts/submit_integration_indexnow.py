import argparse
import asyncio
import json
import os
import uuid
from datetime import datetime, timezone
from typing import Any

import httpx
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

INDEXNOW_ENDPOINT = os.getenv("INDEXNOW_ENDPOINT", "https://api.indexnow.org/indexnow")
MAX_URLS_PER_BATCH = 10_000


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


def _normalize_site_url(raw_site_url: str) -> str:
    cleaned = raw_site_url.strip().rstrip("/")
    if not cleaned.startswith(("http://", "https://")):
        cleaned = f"https://{cleaned}"
    return cleaned


def _extract_host(site_url: str) -> str:
    without_scheme = site_url.split("://", 1)[1]
    return without_scheme.split("/", 1)[0]


async def ensure_indexnow_columns_and_table(session: AsyncSession) -> None:
    """Ensure tracking column on integration_recipes and indexnow_batch_failures table exist."""
    await session.execute(
        text(
            """
            ALTER TABLE integration_recipes
            ADD COLUMN IF NOT EXISTS indexnow_submitted_at TIMESTAMPTZ NULL
            """
        )
    )
    await session.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS indexnow_batch_failures (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                batch_label VARCHAR(120) NOT NULL,
                http_status INTEGER NULL,
                error_detail TEXT NOT NULL,
                url_count INTEGER NOT NULL,
                failed_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
                attempt_count INTEGER NOT NULL DEFAULT 1,
                resolved_at TIMESTAMPTZ NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
            """
        )
    )
    await session.commit()


async def fetch_pending_recipes(
    session: AsyncSession,
    include_submitted: bool = False,
    limit: int | None = None,
) -> list[dict[str, Any]]:
    """Fetch published integration recipes eligible for IndexNow submission."""
    sql = """
        SELECT
            id,
            source_slug,
            target_slug
        FROM integration_recipes
        WHERE is_published = TRUE
    """
    if not include_submitted:
        sql += " AND indexnow_submitted_at IS NULL"
    sql += " ORDER BY created_at ASC, source_slug ASC, target_slug ASC"
    if limit is not None and limit > 0:
        sql += f" LIMIT {int(limit)}"

    result = await session.execute(text(sql))
    return [dict(row._mapping) for row in result.fetchall()]


async def record_batch_failure(
    session: AsyncSession,
    batch_label: str,
    http_status: int | None,
    error_detail: str,
    urls: list[str],
) -> None:
    """Persist a failed IndexNow batch without marking URLs as submitted."""
    await session.execute(
        text(
            """
            INSERT INTO indexnow_batch_failures (
                id,
                batch_label,
                http_status,
                error_detail,
                url_count,
                failed_urls,
                attempt_count
            )
            VALUES (
                :id,
                :batch_label,
                :http_status,
                :error_detail,
                :url_count,
                CAST(:failed_urls AS jsonb),
                1
            )
            """
        ),
        {
            "id": str(uuid.uuid4()),
            "batch_label": batch_label,
            "http_status": http_status,
            "error_detail": error_detail[:2000],
            "url_count": len(urls),
            "failed_urls": json.dumps(urls),
        },
    )
    await session.commit()


async def mark_recipes_submitted(
    session: AsyncSession,
    recipe_ids: list[Any],
    submitted_at: datetime,
) -> None:
    """Mark successfully accepted recipe URLs as submitted to IndexNow."""
    if not recipe_ids:
        return
    await session.execute(
        text(
            """
            UPDATE integration_recipes
            SET indexnow_submitted_at = :submitted_at
            WHERE id = ANY(:recipe_ids)
            """
        ),
        {
            "submitted_at": submitted_at,
            "recipe_ids": recipe_ids,
        },
    )
    await session.commit()



async def submit_indexnow_batches(
    session_factory: async_sessionmaker[AsyncSession],
    site_url: str,
    api_key: str,
    key_location: str | None = None,
    batch_size: int = 500,
    include_submitted: bool = False,
    limit: int | None = None,
    dry_run: bool = False,
) -> dict[str, int]:
    """Submit published /integrations/[slug] URLs to IndexNow in batches."""
    effective_batch_size = max(1, min(batch_size, MAX_URLS_PER_BATCH))
    host = _extract_host(site_url)
    resolved_key_location = key_location or f"{site_url}/{api_key}.txt"

    async with session_factory() as session:
        await ensure_indexnow_columns_and_table(session)
        recipes = await fetch_pending_recipes(
            session,
            include_submitted=include_submitted,
            limit=limit,
        )

    if not recipes:
        return {"total_found": 0, "submitted": 0, "failed": 0}

    records: list[tuple[Any, str]] = [
        (r["id"], f"{site_url}/integrations/{r['source_slug']}-to-{r['target_slug']}")
        for r in recipes
    ]

    submitted_count = 0
    failed_count = 0

    async with httpx.AsyncClient(timeout=20.0) as client:
        for idx in range(0, len(records), effective_batch_size):
            chunk = records[idx : idx + effective_batch_size]
            chunk_ids = [item[0] for item in chunk]
            chunk_urls = [item[1] for item in chunk]
            batch_label = f"integrations-batch-{idx // effective_batch_size + 1}"

            body = {
                "host": host,
                "key": api_key,
                "keyLocation": resolved_key_location,
                "urlList": chunk_urls,
            }

            if dry_run:
                submitted_count += len(chunk_urls)
                continue

            try:
                response = await client.post(
                    INDEXNOW_ENDPOINT,
                    json=body,
                    headers={"Content-Type": "application/json; charset=utf-8"},
                )
                if response.status_code in (200, 202):
                    now_utc = datetime.now(timezone.utc)
                    async with session_factory() as session:
                        await mark_recipes_submitted(session, chunk_ids, now_utc)
                    submitted_count += len(chunk_urls)
                else:
                    failed_count += len(chunk_urls)
                    async with session_factory() as session:
                        await record_batch_failure(
                            session,
                            batch_label=batch_label,
                            http_status=response.status_code,
                            error_detail=f"IndexNow HTTP {response.status_code}: {response.text[:500]}",
                            urls=chunk_urls,
                        )
            except httpx.HTTPError as exc:
                failed_count += len(chunk_urls)
                async with session_factory() as session:
                    await record_batch_failure(
                        session,
                        batch_label=batch_label,
                        http_status=None,
                        error_detail=f"{type(exc).__name__}: {str(exc)[:500]}",
                        urls=chunk_urls,
                    )

    return {
        "total_found": len(records),
        "submitted": submitted_count,
        "failed": failed_count,
    }


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Submit published /integrations/[slug] URLs to IndexNow."
    )
    parser.add_argument("--batch-size", type=int, default=500, help="URLs per IndexNow POST batch.")
    parser.add_argument("--limit", type=int, default=None, help="Optional max recipes to process.")
    parser.add_argument(
        "--all",
        action="store_true",
        help="Re-submit even recipes with indexnow_submitted_at already populated.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print batch counts without calling IndexNow or mutating database state.",
    )
    return parser.parse_args()


async def main() -> None:
    args = _parse_args()
    database_url = os.getenv("DATABASE_URL")
    site_url_raw = os.getenv("NEXT_PUBLIC_SITE_URL") or os.getenv("SITE_URL")
    api_key = os.getenv("INDEXNOW_KEY")
    key_location = os.getenv("INDEXNOW_KEY_LOCATION")

    if not database_url:
        raise RuntimeError("DATABASE_URL environment variable is required.")
    if not site_url_raw:
        raise RuntimeError("NEXT_PUBLIC_SITE_URL or SITE_URL environment variable is required.")
    if not api_key and not args.dry_run:
        raise RuntimeError("INDEXNOW_KEY environment variable is required.")

    site_url = _normalize_site_url(site_url_raw)
    engine = create_async_engine(_normalize_database_url(database_url), echo=False)
    session_factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    try:
        summary = await submit_indexnow_batches(
            session_factory=session_factory,
            site_url=site_url,
            api_key=api_key or "dry-run-key",
            key_location=key_location,
            batch_size=args.batch_size,
            include_submitted=args.all,
            limit=args.limit,
            dry_run=args.dry_run,
        )
        print(json.dumps(summary, indent=2))
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())

