import argparse
import asyncio
import json
import os
import sys
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

REQUIRED_TABLES = (
    "integration_recipes",
    "webhook_endpoints",
    "webhook_delivery_logs",
    "integration_workspaces",
    "stripe_webhook_events",
    "indexnow_batch_failures",
)


def _normalize_database_url(raw_url: str) -> str:
    url = raw_url.strip()
    if url.startswith("postgresql+asyncpg://"):
        return url
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+asyncpg://", 1)
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+asyncpg://", 1)
    return url


def check_required_env_vars() -> dict[str, Any]:
    """Check required runtime environment variables without leaking secrets."""
    missing: list[str] = []
    present: list[str] = []

    for var_name in ("DATABASE_URL", "STRIPE_WEBHOOK_SECRET", "INDEXNOW_KEY"):
        if os.getenv(var_name, "").strip():
            present.append(var_name)
        else:
            missing.append(var_name)

    site_url = (os.getenv("NEXT_PUBLIC_SITE_URL") or os.getenv("SITE_URL") or "").strip()
    if site_url:
        present.append("SITE_URL/NEXT_PUBLIC_SITE_URL")
    else:
        missing.append("NEXT_PUBLIC_SITE_URL or SITE_URL")

    return {
        "ok": len(missing) == 0,
        "present": present,
        "missing": missing,
    }


async def check_database_schema_and_recipes(
    session: AsyncSession,
    min_published_recipes: int = 1,
) -> dict[str, Any]:
    """Verify required tables exist in public schema and count published recipes."""
    table_rows = (
        await session.execute(
            text(
                """
                SELECT tablename
                FROM pg_tables
                WHERE schemaname = 'public'
                  AND tablename = ANY(:tables)
                """
            ),
            {"tables": list(REQUIRED_TABLES)},
        )
    ).all()

    found_tables = {str(r.tablename) for r in table_rows}
    missing_tables = [t for t in REQUIRED_TABLES if t not in found_tables]

    total_recipes = 0
    published_recipes = 0
    unsubmitted_published_recipes = 0

    if "integration_recipes" in found_tables:
        counts_row = (
            await session.execute(
                text(
                    """
                    SELECT
                        COUNT(*)::int AS total_count,
                        COUNT(*) FILTER (WHERE is_published IS TRUE)::int AS published_count,
                        COUNT(*) FILTER (
                            WHERE is_published IS TRUE AND indexnow_submitted_at IS NULL
                        )::int AS pending_indexnow_count
                    FROM integration_recipes
                    """
                )
            )
        ).first()
        if counts_row is not None:
            total_recipes = int(counts_row.total_count)
            published_recipes = int(counts_row.published_count)
            unsubmitted_published_recipes = int(counts_row.pending_indexnow_count)

    meets_recipe_floor = published_recipes >= max(0, min_published_recipes)
    ok = len(missing_tables) == 0 and meets_recipe_floor

    return {
        "ok": ok,
        "found_tables": sorted(found_tables),
        "missing_tables": missing_tables,
        "total_recipes": total_recipes,
        "published_recipes": published_recipes,
        "pending_indexnow_recipes": unsubmitted_published_recipes,
        "min_published_recipes": min_published_recipes,
    }




async def run_verification(min_published_recipes: int = 1) -> tuple[bool, dict[str, Any]]:
    env_report = check_required_env_vars()
    database_url = os.getenv("DATABASE_URL", "").strip()

    if not database_url:
        report = {
            "ready": False,
            "env": env_report,
            "database": {
                "ok": False,
                "error": "DATABASE_URL missing; skipped database table and recipe check.",
            },
        }
        return False, report

    engine = create_async_engine(_normalize_database_url(database_url), echo=False)
    session_factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    try:
        async with session_factory() as session:
            db_report = await check_database_schema_and_recipes(
                session,
                min_published_recipes=min_published_recipes,
            )
    except Exception as exc:
        db_report = {
            "ok": False,
            "error": f"{type(exc).__name__}: {str(exc)[:500]}",
        }
    finally:
        await engine.dispose()

    overall_ready = bool(env_report["ok"] and db_report.get("ok"))
    report = {
        "ready": overall_ready,
        "env": env_report,
        "database": db_report,
    }
    return overall_ready, report


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Verify required environment variables, database tables, and published recipes."
    )
    parser.add_argument(
        "--min-published-recipes",
        type=int,
        default=1,
        help="Minimum published integration_recipes rows required to pass.",
    )
    return parser.parse_args()


async def main() -> int:
    args = _parse_args()
    ready, report = await run_verification(min_published_recipes=args.min_published_recipes)
    print(json.dumps(report, indent=2))
    return 0 if ready else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
