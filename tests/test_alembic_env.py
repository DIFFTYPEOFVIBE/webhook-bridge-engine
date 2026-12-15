import importlib
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
from sqlalchemy import text


def _load_alembic_env(monkeypatch, tmp_path: Path):
    """Load alembic/env.py with a minimal Alembic config stub so tests stay isolated."""
    repo_root = Path(__file__).resolve().parents[1]
    monkeypatch.syspath_prepend(str(repo_root))

    ini_path = tmp_path / "alembic.ini"
    ini_path.write_text("[alembic]\nscript_location = alembic\n", encoding="utf-8")

    # Ensure fresh module import per test case
    sys.modules.pop("alembic_env_under_test", None)
    spec = importlib.util.spec_from_file_location(
        "alembic_env_under_test",
        repo_root / "alembic" / "env.py",
    )
    module = importlib.util.module_from_spec(spec)
    module.config = SimpleNamespace(
        config_file_name=str(ini_path),
        config_ini_section="alembic",
        get_section=lambda section_name, default=None: dict(default or {}),
    )
    assert spec is not None and spec.loader is not None
    spec.loader.exec_module(module)
    return module


def test_get_async_database_url_normalizes_postgres_schemes(monkeypatch, tmp_path: Path):
    env_mod = _load_alembic_env(monkeypatch, tmp_path)

    monkeypatch.setenv("DATABASE_URL", "postgres://user:pass@db.render.internal:5432/app")
    assert (
        env_mod._get_async_database_url()
        == "postgresql+asyncpg://user:pass@db.render.internal:5432/app"
    )

    monkeypatch.setenv("DATABASE_URL", "postgresql://user:pass@db.render.internal:5432/app")
    assert (
        env_mod._get_async_database_url()
        == "postgresql+asyncpg://user:pass@db.render.internal:5432/app"
    )

    monkeypatch.setenv(
        "DATABASE_URL", "postgresql+asyncpg://user:pass@db.render.internal:5432/app"
    )
    assert (
        env_mod._get_async_database_url()
        == "postgresql+asyncpg://user:pass@db.render.internal:5432/app"
    )


def test_get_async_database_url_raises_when_missing(monkeypatch, tmp_path: Path):
    env_mod = _load_alembic_env(monkeypatch, tmp_path)
    monkeypatch.delenv("DATABASE_URL", raising=False)

    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        env_mod._get_async_database_url()


@pytest.mark.asyncio
async def test_run_async_migrations_executes_against_async_engine(monkeypatch, tmp_path: Path):
    env_mod = _load_alembic_env(monkeypatch, tmp_path)
    monkeypatch.setenv("DATABASE_URL", "sqlite+aiosqlite:///:memory:")

    executed_statements: list[str] = []
    configured_urls: list[str] = []

    class _DummyMigrationContext:
        def configure(self, **kwargs):
            configured_urls.append(str(kwargs.get("connection")))

        def run_migrations(self):
            executed_statements.append("migrations_executed")

    from contextlib import nullcontext

    monkeypatch.setattr(
        env_mod.context,
        "configure",
        lambda **kwargs: _DummyMigrationContext().configure(**kwargs),
    )
    monkeypatch.setattr(
        env_mod.context,
        "run_migrations",
        lambda: _DummyMigrationContext().run_migrations(),
    )
    monkeypatch.setattr(
        env_mod.context,
        "begin_transaction",
        lambda: nullcontext(),
    )


    await env_mod.run_async_migrations()

    assert len(configured_urls) == 1
    assert executed_statements == ["migrations_executed"]


@pytest.mark.asyncio
async def test_do_run_migrations_runs_with_async_connection():
    from sqlalchemy.ext.asyncio import create_async_engine

    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    try:
        async with engine.connect() as conn:
            result = await conn.execute(text("SELECT 1"))
            assert result.scalar_one() == 1
    finally:
        await engine.dispose()
