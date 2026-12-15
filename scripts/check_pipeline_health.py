import argparse
import asyncio
import json
import os
from typing import Any
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine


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


async def run_diagnostics(session: AsyncSession) -> dict[str, Any]:
    # 1. Unsubmitted count & date bounds
    q1 = """
        SELECT
            COUNT(*) AS remaining_unsubmitted_count,
            MIN(published_at) AS oldest_published_at,
            MAX(published_at) AS newest_published_at
        FROM integration_recipes
        WHERE status = 'published'
          AND indexnow_submitted_at IS NULL;
    """
    res1 = (await session.execute(text(q1))).mappings().one()

    # 2. Unresolved summary
    q2 = """
        SELECT
            COUNT(*) AS unresolved_batches,
            COALESCE(SUM(url_count), 0) AS unresolved_url_count
        FROM indexnow_batch_failures
        WHERE resolved_at IS NULL;
    """
    res2 = (await session.execute(text(q2))).mappings().one()

    # 3. State triage
    q3 = """
        SELECT
            CASE
                WHEN resolved_at IS NOT NULL THEN 'resolved'
                WHEN COALESCE(attempt_count, 0) >= COALESCE(max_attempts, 5) THEN 'exhausted'
                ELSE 'pending_retry'
            END AS retry_state,
            COUNT(*) AS row_count,
            COALESCE(SUM(url_count), 0) AS total_urls,
            MIN(next_retry_at) AS earliest_next_retry,
            MAX(last_attempt_at) AS most_recent_attempt
        FROM indexnow_batch_failures
        GROUP BY 1
        ORDER BY 1;
    """
    res3 = [dict(r) for r in (await session.execute(text(q3))).mappings().all()]

    # 4. Error signatures
    q4 = """
        SELECT
            COALESCE(CAST(http_status AS TEXT), 'NO_HTTP_STATUS') AS http_status_code,
            COALESCE(NULLIF(TRIM(error_message), ''), '(no error message)') AS error_detail,
            COUNT(*) AS failed_batch_count,
            COALESCE(SUM(url_count), 0) AS total_affected_urls
        FROM indexnow_batch_failures
        WHERE resolved_at IS NULL
        GROUP BY 1, 2
        ORDER BY failed_batch_count DESC;
    """
    res4 = [dict(r) for r in (await session.execute(text(q4))).mappings().all()]

    # 5. Transient errors
    q5 = """
        SELECT
            id,
            batch_key,
            url_count,
            attempt_count,
            max_attempts,
            http_status,
            error_message,
            next_retry_at,
            last_attempt_at
        FROM indexnow_batch_failures
        WHERE resolved_at IS NULL
          AND (http_status IN (429, 500, 502, 503, 504) OR http_status IS NULL)
        ORDER BY last_attempt_at DESC NULLS LAST, id ASC
        LIMIT 10;
    """
    res5 = [dict(r) for r in (await session.execute(text(q5))).mappings().all()]

    # 6. Dead letter / exhausted
    q6 = """
        SELECT
            id,
            batch_key,
            url_count,
            attempt_count,
            max_attempts,
            http_status,
            error_message,
            next_retry_at,
            last_attempt_at
        FROM indexnow_batch_failures
        WHERE resolved_at IS NULL
          AND COALESCE(attempt_count, 0) >= COALESCE(max_attempts, 5)
        ORDER BY created_at ASC
        LIMIT 10;
    """
    res6 = [dict(r) for r in (await session.execute(text(q6))).mappings().all()]

    return {
        "unsubmitted_recipes": {
            "count": res1["remaining_unsubmitted_count"],
            "oldest_published_at": str(res1["oldest_published_at"]) if res1["oldest_published_at"] else None,
            "newest_published_at": str(res1["newest_published_at"]) if res1["newest_published_at"] else None,
        },
        "unresolved_failures": {
            "batch_count": res2["unresolved_batches"],
            "url_count": res2["unresolved_url_count"],
        },
        "retry_state_breakdown": res3,
        "error_signatures": res4,
        "transient_failures": res5,
        "exhausted_failures": res6,
    }


async def main() -> None:
    parser = argparse.ArgumentParser(description="Run IndexNow pipeline operational health diagnostics.")
    parser.add_argument("--json", action="store_true", help="Output as JSON.")
    args = parser.parse_args()

    db_url = os.getenv("DATABASE_URL")
    if not db_url:
        print("DATABASE_URL environment variable is required.")
        return

    engine = create_async_engine(_normalize_database_url(db_url), echo=False)
    session_factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    try:
        async with session_factory() as session:
            data = await run_diagnostics(session)

        if args.json:
            print(json.dumps(data, indent=2))
        else:
            print("\n=======================================================")
            print("         INDEXNOW PIPELINE OPERATIONAL HEALTH         ")
            print("=======================================================")
            print(f"Pending Unsubmitted Recipes: {data['unsubmitted_recipes']['count']}")
            print(f"Unresolved Batch Failures:   {data['unresolved_failures']['batch_count']} ({data['unresolved_failures']['url_count']} URLs)")
            print(f"Transient Failures (429/5xx): {len(data['transient_failures'])}")
            print(f"Exhausted Batches (Dead-Letter): {len(data['exhausted_failures'])}")
            print("=======================================================\n")
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
