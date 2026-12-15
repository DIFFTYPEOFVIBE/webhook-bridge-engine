import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from routers import healthz as healthz_mod
from routers import seo as seo_mod
from routers import stripe_billing as stripe_billing_mod
from routers import webhooks_enforced as webhooks_enforced_mod
from routers.healthz import router as healthz_router
from routers.seo import router as seo_router
from routers.stripe_billing import router as stripe_billing_router
from routers.webhooks_enforced import router as webhooks_enforced_router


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


def _allowed_origins() -> list[str]:
    raw = os.getenv("ALLOWED_ORIGINS", "")
    if not raw.strip():
        return []
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    database_url = os.getenv("DATABASE_URL", "").strip()
    if not database_url:
        raise RuntimeError("DATABASE_URL environment variable is required to start the API.")

    engine = create_async_engine(
        _normalize_database_url(database_url),
        pool_pre_ping=True,
        pool_size=10,
        max_overflow=20,
        echo=False,
    )
    session_factory = async_sessionmaker(
        engine,
        expire_on_commit=False,
        class_=AsyncSession,
    )
    from models.integrations import Base
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    try:
        from scripts.seed_recipes import seed_recipes
        await seed_recipes(session_factory)
    except Exception:
        pass


    async def provide_db_session() -> AsyncIterator[AsyncSession]:
        async with session_factory() as session:
            yield session

    app.state.db_engine = engine
    app.state.db_session_factory = session_factory

    app.dependency_overrides[webhooks_enforced_mod.get_db_session] = provide_db_session
    app.dependency_overrides[stripe_billing_mod.get_db_session] = provide_db_session
    app.dependency_overrides[healthz_mod.get_db_session] = provide_db_session
    app.dependency_overrides[seo_mod.get_db_session] = provide_db_session

    try:
        yield
    finally:
        app.dependency_overrides.clear()
        await engine.dispose()


app = FastAPI(
    title="Webhook Integration & Billing API",
    version="1.0.0",
    lifespan=lifespan,
)

origins = _allowed_origins()
if origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

app.include_router(healthz_router)
app.include_router(webhooks_enforced_router)
app.include_router(stripe_billing_router)
app.include_router(seo_router)




if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", "10000"))
    uvicorn.run(app, host="0.0.0.0", port=port, proxy_headers=True, forwarded_allow_ips="*")

