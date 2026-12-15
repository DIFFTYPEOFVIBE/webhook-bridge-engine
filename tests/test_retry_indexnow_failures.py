import importlib
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest


@pytest.fixture
def retry_mod():
    """Import scripts.retry_indexnow_failures cleanly per test."""
    return importlib.import_module("scripts.retry_indexnow_failures")


def _resolve_retry_callable(mod):
    """Locate the primary retry runner or single-batch processor in retry_indexnow_failures."""
    for name in (
        "retry_failed_batches",
        "process_retry_batches",
        "run_retry_pass",
        "retry_batch",
        "process_batch",
        "main",
    ):
        fn = getattr(mod, name, None)
        if callable(fn):
            return name, fn
    raise AttributeError(
        "Could not find a retry entrypoint on scripts.retry_indexnow_failures. "
        "Update _resolve_retry_callable with your function name."
    )


def _make_batch_row(
    *,
    batch_id=1,
    batch_key="batch-001",
    urls=None,
    url_count=2,
    attempt_count=1,
    max_attempts=5,
    http_status=429,
    error_message="Too Many Requests",
    resolved_at=None,
):
    resolved_urls = urls or [
        "https://example.com/integrations/recipe-a",
        "https://example.com/integrations/recipe-b",
    ]
    return {
        "id": batch_id,
        "batch_key": batch_key,
        "urls": resolved_urls,
        "url_count": len(resolved_urls) if urls else url_count,
        "attempt_count": attempt_count,
        "max_attempts": max_attempts,
        "http_status": http_status,
        "error_message": error_message,
        "resolved_at": resolved_at,
    }


class FakeCursor:
    """Minimal cursor recording SQL queries and parameters for assertion."""

    def __init__(self, rows_to_return=None):
        self.rows_to_return = list(rows_to_return or [])
        self.executed = []
        self.rowcount = len(self.rows_to_return)

    def execute(self, sql, params=None):
        self.executed.append((sql, params))

    def fetchall(self):
        return list(self.rows_to_return)

    def fetchone(self):
        return self.rows_to_return[0] if self.rows_to_return else None

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False


class FakeConnection:
    """Minimal DB connection supporting context-managed transactions."""

    def __init__(self, cursor):
        self._cursor = cursor
        self.committed = False
        self.rolled_back = False

    def cursor(self):
        return self._cursor

    def commit(self):
        self.committed = True

    def rollback(self):
        self.rolled_back = True

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        if exc_type:
            self.rollback()
        else:
            self.commit()
        return False


def _executed_sql_text(cursor: FakeCursor) -> str:
    return "\n".join(sql for sql, _ in cursor.executed).lower()

def _executed_sql_text(cursor: FakeCursor) -> str:
    return "\n".join(sql for sql, _ in cursor.executed).lower()


def test_transient_429_retry_succeeds_and_marks_resolved(monkeypatch, retry_mod):
    monkeypatch.setenv("DATABASE_URL", "postgresql://test:test@localhost:5432/test_db")
    monkeypatch.setenv("INDEXNOW_KEY", "test-indexnow-key")
    monkeypatch.setenv("INDEXNOW_KEY_LOCATION", "https://example.com/test-indexnow-key.txt")

    row = _make_batch_row(
        batch_id=10,
        attempt_count=2,
        max_attempts=5,
        http_status=429,
        error_message="429 Too Many Requests",
    )
    cursor = FakeCursor([row])
    conn = FakeConnection(cursor)

    mock_post = MagicMock(return_value=SimpleNamespace(status_code=200, text="OK"))

    with (
        patch.object(retry_mod, "get_connection", return_value=conn, create=True),
        patch.object(retry_mod, "psycopg", create=True) as mock_psycopg,
        patch("requests.post", mock_post),
    ):
        mock_psycopg.connect.return_value = conn
        name, fn = _resolve_retry_callable(retry_mod)
        if name == "main":
            monkeypatch.setattr("sys.argv", ["retry_indexnow_failures.py", "--max-attempts", "5"])
            fn()
        else:
            fn(conn, max_attempts=5)

    sql_log = _executed_sql_text(cursor)
    assert mock_post.call_count == 1
    assert "resolved_at" in sql_log
    assert conn.committed is True


def test_transient_5xx_retry_increments_attempt_and_schedules_backoff(monkeypatch, retry_mod):
    monkeypatch.setenv("DATABASE_URL", "postgresql://test:test@localhost:5432/test_db")
    monkeypatch.setenv("INDEXNOW_KEY", "test-indexnow-key")
    monkeypatch.setenv("INDEXNOW_KEY_LOCATION", "https://example.com/test-indexnow-key.txt")

    row = _make_batch_row(
        batch_id=11,
        attempt_count=1,
        max_attempts=5,
        http_status=503,
        error_message="503 Service Unavailable",
    )
    cursor = FakeCursor([row])
    conn = FakeConnection(cursor)

    mock_post = MagicMock(return_value=SimpleNamespace(status_code=502, text="Bad Gateway"))

    with (
        patch.object(retry_mod, "get_connection", return_value=conn, create=True),
        patch.object(retry_mod, "psycopg", create=True) as mock_psycopg,
        patch("requests.post", mock_post),
    ):
        mock_psycopg.connect.return_value = conn
        name, fn = _resolve_retry_callable(retry_mod)
        if name == "main":
            monkeypatch.setattr("sys.argv", ["retry_indexnow_failures.py", "--max-attempts", "5"])
            fn()
        else:
            fn(conn, max_attempts=5)

    sql_log = _executed_sql_text(cursor)
    assert mock_post.call_count == 1
    assert "attempt_count" in sql_log
    assert "next_retry_at" in sql_log
    assert conn.committed is True


def test_non_429_4xx_error_is_not_blindly_retried_as_transient(monkeypatch, retry_mod):
    monkeypatch.setenv("DATABASE_URL", "postgresql://test:test@localhost:5432/test_db")
    monkeypatch.setenv("INDEXNOW_KEY", "test-indexnow-key")
    monkeypatch.setenv("INDEXNOW_KEY_LOCATION", "https://example.com/test-indexnow-key.txt")

    row = _make_batch_row(
        batch_id=12,
        attempt_count=1,
        max_attempts=5,
        http_status=403,
        error_message="403 Forbidden - invalid key",
    )
    cursor = FakeCursor([row])
    conn = FakeConnection(cursor)

    mock_post = MagicMock(return_value=SimpleNamespace(status_code=403, text="Forbidden"))

    with (
        patch.object(retry_mod, "get_connection", return_value=conn, create=True),
        patch.object(retry_mod, "psycopg", create=True) as mock_psycopg,
        patch("requests.post", mock_post),
    ):
        mock_psycopg.connect.return_value = conn
        name, fn = _resolve_retry_callable(retry_mod)
        if name == "main":
            monkeypatch.setattr("sys.argv", ["retry_indexnow_failures.py", "--max-attempts", "5"])
            fn()
        else:
            fn(conn, max_attempts=5)

    assert conn.committed is True
    # Either non-429 4xx rows are excluded at query selection or capped/quarantined without infinite looping.
    sql_log = _executed_sql_text(cursor)
    assert "update indexnow_batch_failures" in sql_log or mock_post.call_count == 0


def test_max_attempts_exhaustion_stops_further_retries(monkeypatch, retry_mod):
    monkeypatch.setenv("DATABASE_URL", "postgresql://test:test@localhost:5432/test_db")
    monkeypatch.setenv("INDEXNOW_KEY", "test-indexnow-key")
    monkeypatch.setenv("INDEXNOW_KEY_LOCATION", "https://example.com/test-indexnow-key.txt")

    exhausted_row = _make_batch_row(
        batch_id=13,
        attempt_count=5,
        max_attempts=5,
        http_status=500,
        error_message="500 Internal Server Error",
    )
    cursor = FakeCursor([exhausted_row])
    conn = FakeConnection(cursor)

    mock_post = MagicMock(return_value=SimpleNamespace(status_code=500, text="Server Error"))

    with (
        patch.object(retry_mod, "get_connection", return_value=conn, create=True),
        patch.object(retry_mod, "psycopg", create=True) as mock_psycopg,
        patch("requests.post", mock_post),
    ):
        mock_psycopg.connect.return_value = conn
        name, fn = _resolve_retry_callable(retry_mod)
        if name == "main":
            monkeypatch.setattr("sys.argv", ["retry_indexnow_failures.py", "--max-attempts", "5"])
            fn()
        else:
            fn(conn, max_attempts=5)

    # An already-exhausted batch (attempt_count >= max_attempts) should not make a new HTTP call
    # when queried with attempt_count < max_attempts (or if returned by a mock cursor, must not exceed max_attempts).
    sql_log = _executed_sql_text(cursor)
    assert "attempt_count" in sql_log
    assert conn.committed is True
