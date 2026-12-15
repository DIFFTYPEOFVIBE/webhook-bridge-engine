import asyncio

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import create_async_engine

from routers import healthz as healthz_mod
from routers.healthz import get_db_session
from routers.healthz import router as healthz_router


class _FailingSession:
    async def execute(self, statement, params=None, **kwargs):
        raise ConnectionRefusedError("connection refused by database host")


class _HangingSession:
    async def execute(self, statement, params=None, **kwargs):
        await asyncio.sleep(5.0)


@pytest.mark.asyncio
async def test_healthz_returns_200_when_database_is_up():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)

    async def override_db():
        async with engine.connect() as conn:
            yield conn

    app = FastAPI()
    app.include_router(healthz_router)
    app.dependency_overrides[get_db_session] = override_db

    try:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://testserver") as client:
            resp = await client.get("/healthz")
    finally:
        await engine.dispose()

    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["database"] == "up"
    assert isinstance(body["latency_ms"], (int, float))
    assert body["latency_ms"] >= 0


@pytest.mark.asyncio
async def test_healthz_returns_503_when_database_is_down():
    async def failing_db():
        yield _FailingSession()

    app = FastAPI()
    app.include_router(healthz_router)
    app.dependency_overrides[get_db_session] = failing_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        resp = await client.get("/healthz")

    assert resp.status_code == 503
    body = resp.json()
    assert body["status"] == "degraded"
    assert body["database"] == "down"
    assert "ConnectionRefusedError" in body["error"]


@pytest.mark.asyncio
async def test_healthz_returns_503_when_database_probe_times_out(monkeypatch):
    monkeypatch.setattr(healthz_mod, "DB_PROBE_TIMEOUT_SECONDS", 0.05)

    async def hanging_db():
        yield _HangingSession()

    app = FastAPI()
    app.include_router(healthz_router)
    app.dependency_overrides[get_db_session] = hanging_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        resp = await client.get("/healthz")

    assert resp.status_code == 503
    body = resp.json()
    assert body["status"] == "degraded"
    assert body["database"] == "down"
    assert "TimeoutError" in body["error"]
