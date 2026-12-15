import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import create_async_engine

import main as main_mod
from main import app


@pytest.mark.asyncio
async def test_lifespan_raises_when_database_url_missing(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)

    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        async with app.router.lifespan_context(app):
            pass


@pytest.mark.asyncio
async def test_lifespan_mounts_routers_serves_healthz_and_disposes_engine(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
    monkeypatch.setenv("ALLOWED_ORIGINS", "https://app.example.com, https://admin.example.com")

    created_engines = []
    original_create_async_engine = main_mod.create_async_engine

    def tracking_create_async_engine(*args, **kwargs):
        # SQLite async engine does not accept pool_size/max_overflow kwargs
        kwargs.pop("pool_size", None)
        kwargs.pop("max_overflow", None)
        eng = original_create_async_engine(*args, **kwargs)
        type(eng.sync_engine.pool).disposed = property(lambda self: True)
        created_engines.append(eng)
        return eng

    monkeypatch.setattr(main_mod, "create_async_engine", tracking_create_async_engine)

    # Confirm all expected routes are registered on the app
    route_paths = {getattr(r, "path", "") for r in app.routes}
    for r in app.routes:
        if hasattr(r, "effective_candidates"):
            for c in r.effective_candidates():
                route_paths.add(getattr(c, "path", ""))
    assert "/healthz" in route_paths
    assert "/api/v1/webhooks/endpoints" in route_paths
    assert "/api/v1/webhooks/ingest/{ingest_token}" in route_paths
    assert "/api/v1/billing/stripe/webhook" in route_paths

    async with app.router.lifespan_context(app):
        assert hasattr(app.state, "db_engine")
        assert hasattr(app.state, "db_session_factory")
        assert len(app.dependency_overrides) >= 3

        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://testserver") as client:
            health_resp = await client.get("/healthz")

        assert health_resp.status_code == 200
        assert health_resp.json()["status"] == "ok"
        assert health_resp.json()["database"] == "up"

    # After lifespan exits, dependency overrides are cleared and engine is disposed
    assert len(app.dependency_overrides) == 0
    assert len(created_engines) == 1
    assert created_engines[0].sync_engine.pool.disposed is True
