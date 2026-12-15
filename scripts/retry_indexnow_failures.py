import argparse
import asyncio
import json
import os
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urlparse

import httpx
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

INDEXNOW_ENDPOINT = os.getenv("INDEXNOW_ENDPOINT", "https://api.indexnow.org/indexnow")


def _normalize_database_url(raw_url: str) -> str:
    url = raw_url.strip()
    if url.startswith("postgresql+asyncpg://"):
        return url
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+asyncpg://", 1)
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+asyncpg://", 1)
    return url


def _normalize_site_url(raw_site_url: str) -> str:
    cleaned = raw_site_url.strip().rstrip("/")
    if not cleaned.startswith(("http://", "https://")):
        cleaned = f"https://{cleaned}"
    return cleaned


def _extract_host(site_url: str) -> str:
    without_scheme = site_url.split("://", 1)[1]
    return without_scheme.split("/", 1)[0]


def _parse_failed_urls(raw_urls: Any) -> list[str]:
    if isinstance(raw_urls, list):
        return [str(u).strip() for u in raw_urls if str(u).strip()]
    if isinstance(raw_urls, str) and raw_urls.strip():
        try:
            decoded = json.loads(raw_urls)
            if isinstance(decoded, list):
                return [str(u).strip() for u in decoded if str(u).strip()]
        except json.JSONDecodeError:
            pass
    return []


def _extract_slug_pair(url: str) -> tuple[str, str] | None:
    path = urlparse(url).path.rstrip("/")
    marker = "/integrations/"
    idx = path.rfind(marker)
    if idx == -1:
        return None
    slug = path[idx + len(marker) :]
    if "-to-" not in slug:
        return None
    source_slug, target_slug = slug.split("-to-", 1)
    if not source_slug or not target_slug or "-to-" in target_slug:
        return None
    return source_slug, target_slug


async def fetch_unresolved_batches(
    session: AsyncSession,
    max_attempts: int = 5,
    limit: int | None = None,
) -> list[dict[str, Any]]:
    """Fetch unresolved rows from indexnow_batch_failures eligible for retry."""
    sql = """
        SELECT
            id,
            batch_label,
            http_status,
            error_detail,
            url_count,
            failed_urls,
            attempt_count
        FROM indexnow_batch_failures
        WHERE resolved_at IS NULL
          AND attempt_count < :max_attempts
        ORDER BY created_at ASC, id ASC
    """
    if limit is not None and limit > 0:
        sql += f" LIMIT {int(limit)}"

    result = await session.execute(text(sql), {"max_attempts": max_attempts})
    return [dict(row._mapping) for row in result.fetchall()]


async def mark_batch_resolved(
    session: AsyncSession,
    failure_id: Any,
    http_status: int,
    urls: list[str],
    resolved_at: datetime,
) -> None:
    """Increment attempt_count, mark resolved_at, and stamp indexnow_submitted_at on recipes."""
    await session.execute(
        text(
            """
            UPDATE indexnow_batch_failures
            SET
                attempt_count = attempt_count + 1,
                http_status = :http_status,
                error_detail = '',
                resolved_at = :resolved_at
            WHERE id = :failure_id
            """
        ),
        {
            "failure_id": failure_id,
            "http_status": http_status,
            "resolved_at": resolved_at,
        },
    )

    slug_pairs = [pair for u in urls if (pair := _extract_slug_pair(u)) is not None]
    for source_slug, target_slug in slug_pairs:
        await session.execute(
            text(
                """
                UPDATE integration_recipes
                SET indexnow_submitted_at = :submitted_at
                WHERE source_slug = :source_slug
                  AND target_slug = :target_slug
                """
            ),
            {
                "submitted_at": resolved_at,
                "source_slug": source_slug,
                "target_slug": target_slug,
            },
        )

    await session.commit()



async def mark_batch_retry_failed(
    session: AsyncSession,
    failure_id: Any,
    http_status: int | None,
    error_detail: str,
) -> None:
    """Increment attempt_count and persist updated failure diagnostics while keeping resolved_at NULL."""
    await session.execute(
        text(
            """
            UPDATE indexnow_batch_failures
            SET
                attempt_count = attempt_count + 1,
                http_status = :http_status,
                error_detail = :error_detail
            WHERE id = :failure_id
            """
        ),
        {
            "failure_id": failure_id,
            "http_status": http_status,
            "error_detail": error_detail[:2000],
        },
    )
    await session.commit()


async def retry_failed_batches(
    session_factory: async_sessionmaker[AsyncSession],
    site_url: str,
    api_key: str,
    key_location: str | None = None,
    max_attempts: int = 5,
    limit: int | None = None,
    dry_run: bool = False,
) -> dict[str, int]:
    """Retry unresolved indexnow_batch_failures entries."""
    host = _extract_host(site_url)
    resolved_key_location = key_location or f"{site_url}/{api_key}.txt"

    async with session_factory() as session:
        batches = await fetch_unresolved_batches(
            session,
            max_attempts=max_attempts,
            limit=limit,
        )

    if not batches:
        return {"batches_processed": 0, "resolved": 0, "still_failing": 0, "urls_retried": 0}

    resolved_count = 0
    still_failing_count = 0
    urls_retried = 0

    async with httpx.AsyncClient(timeout=20.0) as client:
        for batch in batches:
            failure_id = batch["id"]
            urls = _parse_failed_urls(batch.get("failed_urls"))
            urls_retried += len(urls)

            if not urls:
                if not dry_run:
                    async with session_factory() as session:
                        await mark_batch_resolved(
                            session,
                            failure_id=failure_id,
                            http_status=200,
                            urls=[],
                            resolved_at=datetime.now(timezone.utc),
                        )
                resolved_count += 1
                continue

            payload = {
                "host": host,
                "key": api_key,
                "keyLocation": resolved_key_location,
                "urlList": urls,
            }

            if dry_run:
                resolved_count += 1
                continue

            try:
                response = await client.post(
                    INDEXNOW_ENDPOINT,
                    json=payload,
                    headers={"Content-Type": "application/json; charset=utf-8"},
                )
                if response.status_code in (200, 202):
                    async with session_factory() as session:
                        await mark_batch_resolved(
                            session,
                            failure_id=failure_id,
                            http_status=response.status_code,
                            urls=urls,
                            resolved_at=datetime.now(timezone.utc),
                        )
                    resolved_count += 1
                else:
                    async with session_factory() as session:
                        await mark_batch_retry_failed(
                            session,
                            failure_id=failure_id,
                            http_status=response.status_code,
                            error_detail=f"IndexNow HTTP {response.status_code}: {response.text[:500]}",
                        )
                    still_failing_count += 1
            except httpx.HTTPError as exc:
                async with session_factory() as session:
                    await mark_batch_retry_failed(
                        session,
                        failure_id=failure_id,
                        http_status=None,
                        error_detail=f"{type(exc).__name__}: {str(exc)[:500]}",
                    )
                still_failing_count += 1

    return {
        "batches_processed": len(batches),
        "resolved": resolved_count,
        "still_failing": still_failing_count,
        "urls_retried": urls_retried,
    }



def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Retry unresolved IndexNow batches recorded in indexnow_batch_failures."
    )
    parser.add_argument(
        "--max-attempts",
        type=int,
        default=5,
        help="Skip batches that have already reached this attempt_count.",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="Optional max number of failed batches to retry in one run.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Inspect pending failed batches without calling IndexNow or updating rows.",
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
        summary = await retry_failed_batches(
            session_factory=session_factory,
            site_url=site_url,
            api_key=api_key or "dry-run-key",
            key_location=key_location,
            max_attempts=args.max_attempts,
            limit=args.limit,
            dry_run=args.dry_run,
        )
        print(json.dumps(summary, indent=2))
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())

