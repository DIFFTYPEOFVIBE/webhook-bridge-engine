from pathlib import Path
import pytest
import pytest_asyncio
from alembic import command
from alembic.config import Config
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from scripts.check_pipeline_health import run_diagnostics, _normalize_database_url


def test_normalize_database_url():
    assert _normalize_database_url("postgres://u:p@h/d").startswith("postgresql+asyncpg://")
    assert _normalize_database_url("postgresql://u:p@h/d").startswith("postgresql+asyncpg://")
    assert _normalize_database_url("sqlite+aiosqlite:///test.db").startswith("sqlite+aiosqlite://")


@pytest_asyncio.fixture
async def async_session(tmp_path: Path, monkeypatch):
    db_file = tmp_path / "test_diag.db"
    async_db_url = f"sqlite+aiosqlite:///{db_file}"
    monkeypatch.setenv("DATABASE_URL", async_db_url)

    repo_root = Path(__file__).resolve().parents[1]
    cfg = Config(str(repo_root / "alembic.ini"))

    import asyncio
    await asyncio.to_thread(command.upgrade, cfg, "head")

    engine = create_async_engine(async_db_url, echo=False)
    session_factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with session_factory() as session:
        yield session

    await engine.dispose()


@pytest.mark.asyncio
async def test_run_diagnostics_empty(async_session: AsyncSession):
    data = await run_diagnostics(async_session)
    assert data["unsubmitted_recipes"]["count"] == 0
    assert data["unresolved_failures"]["batch_count"] == 0
    assert data["unresolved_failures"]["url_count"] == 0
    assert data["retry_state_breakdown"] == []
    assert data["error_signatures"] == []
    assert data["transient_failures"] == []
    assert data["exhausted_failures"] == []


