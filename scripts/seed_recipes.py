import asyncio
import os
from typing import Any

from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from models.integrations import IntegrationRecipe
from scripts.recipe_catalog import CATALOG

INITIAL_RECIPES: list[dict[str, Any]] = CATALOG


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


async def seed_recipes(session_factory: async_sessionmaker[AsyncSession]) -> int:
    async with session_factory() as session:
        stmt = pg_insert(IntegrationRecipe).values(INITIAL_RECIPES)
        upsert_stmt = stmt.on_conflict_do_update(
            index_elements=[IntegrationRecipe.source_slug, IntegrationRecipe.target_slug],
            set_={
                "source_name": stmt.excluded.source_name,
                "target_name": stmt.excluded.target_name,
                "category": stmt.excluded.category,
                "summary": stmt.excluded.summary,
                "field_mappings": stmt.excluded.field_mappings,
                "sample_payload": stmt.excluded.sample_payload,
                "is_published": stmt.excluded.is_published,
            },
        )
        await session.execute(upsert_stmt)
        await session.commit()
    return len(INITIAL_RECIPES)


async def main() -> int:
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        raise RuntimeError("DATABASE_URL environment variable is required.")

    engine = create_async_engine(_normalize_database_url(db_url), echo=False)
    session_factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    try:
        count = await seed_recipes(session_factory)
        print(f"Upserted {count} integration recipes.")
        return count
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
