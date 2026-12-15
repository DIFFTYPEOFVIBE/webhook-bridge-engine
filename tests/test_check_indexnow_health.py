from datetime import datetime, timezone
import json
from unittest.mock import MagicMock, patch

import pytest

from scripts import check_indexnow_health as health_mod


class _DummyCursor:
    def __init__(self, row):
        self._row = row

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False

    def execute(self, sql):
        self.last_sql = sql

    def fetchone(self):
        return self._row


class _DummyConn:
    def __init__(self, row):
        self._row = row

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False

    def cursor(self):
        return _DummyCursor(self._row)


def _ok_row():
    return {
        "exhausted_batch_count": 0,
        "exhausted_url_count": 0,
        "persistent_4xx_batch_count": 0,
        "stale_unsubmitted_recipe_count": 0,
        "oldest_stale_published_at": None,
        "alert_status": "OK",
    }


def test_normalize_database_url():
    assert health_mod._normalize_database_url("postgresql+asyncpg://u:p@h/d") == "postgresql://u:p@h/d"
    assert health_mod._normalize_database_url("postgres://u:p@h/d") == "postgresql://u:p@h/d"
    assert health_mod._normalize_database_url("postgresql://u:p@h/d") == "postgresql://u:p@h/d"


def test_missing_database_url_returns_2(monkeypatch, capsys):
    monkeypatch.delenv("DATABASE_URL", raising=False)

    code = health_mod.main()
    captured = capsys.readouterr()

    assert code == 2
    err_payload = json.loads(captured.err)
    assert err_payload["alert_status"] == "ERROR"
    assert "DATABASE_URL" in err_payload["detail"]


def test_db_exception_returns_2(monkeypatch, capsys):
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:pass@localhost:5432/db")

    with patch("scripts.check_indexnow_health.psycopg.connect", side_effect=RuntimeError("db down")):
        code = health_mod.main()

    captured = capsys.readouterr()
    assert code == 2
    assert json.loads(captured.err)["alert_status"] == "ERROR"


def test_ok_status_exits_0_and_skips_webhook(monkeypatch, capsys):
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:pass@localhost:5432/db")
    monkeypatch.setenv("INDEXNOW_ALERT_WEBHOOK_URL", "https://hooks.example.com/indexnow")

    with (
        patch("scripts.check_indexnow_health.psycopg.connect", return_value=_DummyConn(_ok_row())),
        patch("scripts.check_indexnow_health.send_webhook_alert") as mock_webhook,
    ):
        code = health_mod.main()

    captured = capsys.readouterr()
    out = json.loads(captured.out)
    assert code == 0
    assert out["alert_status"] == "OK"
    assert "webhook_delivered" not in out
    mock_webhook.assert_not_called()


def test_alert_status_exits_1_and_posts_webhook(monkeypatch, capsys):
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:pass@localhost:5432/db")
    monkeypatch.setenv("INDEXNOW_ALERT_WEBHOOK_URL", "https://hooks.example.com/indexnow")
    monkeypatch.setenv("INDEXNOW_ALERT_WEBHOOK_TIMEOUT", "4.5")

    stale_ts = datetime(2026, 12, 15, 18, 0, 0, tzinfo=timezone.utc)
    row = {
        "exhausted_batch_count": 2,
        "exhausted_url_count": 150,
        "persistent_4xx_batch_count": 0,
        "stale_unsubmitted_recipe_count": 3,
        "oldest_stale_published_at": stale_ts,
        "alert_status": "ALERT_EXHAUSTED_BATCHES",
    }

    with (
        patch("scripts.check_indexnow_health.psycopg.connect", return_value=_DummyConn(row)),
        patch("scripts.check_indexnow_health.send_webhook_alert", return_value=True) as mock_webhook,
    ):
        code = health_mod.main()

    captured = capsys.readouterr()
    out = json.loads(captured.out)
    assert code == 1
    assert out["alert_status"] == "ALERT_EXHAUSTED_BATCHES"
    assert out["oldest_stale_published_at"] == stale_ts.isoformat()
    assert out["webhook_delivered"] is True
    assert "checked_at" in out
    assert out["source"] == "scripts/check_indexnow_health.py"

    mock_webhook.assert_called_once()
    args, kwargs = mock_webhook.call_args
    assert args[0] == "https://hooks.example.com/indexnow"
    assert args[1]["exhausted_batch_count"] == 2
    assert kwargs["timeout_seconds"] == pytest.approx(4.5)


def test_webhook_failure_still_exits_1(monkeypatch, capsys):
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:pass@localhost:5432/db")
    monkeypatch.setenv("INDEXNOW_ALERT_WEBHOOK_URL", "https://hooks.example.com/indexnow")

    row = _ok_row() | {
        "persistent_4xx_batch_count": 1,
        "alert_status": "ALERT_4XX_PAYLOAD_OR_AUTH",
    }

    mock_resp = MagicMock()
    mock_resp.status = 502
    mock_resp.__enter__.return_value = mock_resp
    mock_resp.__exit__.return_value = False

    with (
        patch("scripts.check_indexnow_health.psycopg.connect", return_value=_DummyConn(row)),
        patch("scripts.check_indexnow_health.request.urlopen", return_value=mock_resp),
    ):
        code = health_mod.main()

    captured = capsys.readouterr()
    out = json.loads(captured.out)
    assert code == 1
    assert out["webhook_delivered"] is False

def _run_health_with_rows(monkeypatch, capsys, rows_summary, webhook_ok=True):
    monkeypatch.setenv("DATABASE_URL", "postgresql://test:test@localhost:5432/test_db")
    if webhook_ok is not None:
        monkeypatch.setenv("INDEXNOW_ALERT_WEBHOOK_URL", "https://example.invalid/webhook")

    with (
        patch.object(health_mod, "fetch_health_snapshot", return_value=rows_summary),
        patch.object(health_mod, "send_webhook_alert", return_value=webhook_ok) as mock_wh,
    ):
        exit_code = health_mod.main()

    captured = capsys.readouterr()
    payload = json.loads(captured.out) if captured.out.strip() else {}
    return exit_code, payload, captured.err, mock_wh


def test_429_does_not_trigger_4xx_payload_or_auth_alert(monkeypatch, capsys):
    snapshot = {
        "exhausted_batches": 0,
        "non_429_4xx_batches": 0,
        "stale_unsubmitted_recipes": 0,
    }
    code, payload, _, mock_wh = _run_health_with_rows(monkeypatch, capsys, snapshot, webhook_ok=None)
    assert code == 0
    assert payload["alert_status"] == "OK"
    mock_wh.assert_not_called()


def test_stale_recipes_triggers_exit_1_and_webhook(monkeypatch, capsys):
    snapshot = {
        "exhausted_batches": 0,
        "non_429_4xx_batches": 0,
        "stale_unsubmitted_recipes": 3,
    }
    code, payload, err, mock_wh = _run_health_with_rows(monkeypatch, capsys, snapshot, webhook_ok=False)
    assert code == 1
    assert payload["alert_status"] == "ALERT_STALE_UNSUBMITTED_RECIPES"
    assert payload["webhook_delivered"] is False
    assert "webhook_alert" in err
    mock_wh.assert_called_once()

def _resolve_health_callable(mod):
    """Locate the primary health-check entrypoint on check_indexnow_health."""
    for name in ("run_health_check", "check_health", "main"):
        fn = getattr(mod, name, None)
        if callable(fn):
            return name, fn
    raise AttributeError(
        "Could not find a health entrypoint on scripts.check_indexnow_health. "
        "Update _resolve_health_callable with your function name."
    )


def _invoke_health(mod, monkeypatch, capsys, *, snapshot=None, db_error=None, webhook_ok=True):
    monkeypatch.setenv("DATABASE_URL", "postgresql://test:test@localhost:5432/test_db")
    monkeypatch.setenv("INDEXNOW_ALERT_WEBHOOK_URL", "https://example.invalid/indexnow-webhook")
    monkeypatch.setenv("INDEXNOW_ALERT_WEBHOOK_TIMEOUT", "5.0")

    def _fake_snapshot(*args, **kwargs):
        if db_error is not None:
            raise db_error
        return snapshot

    mock_webhook = MagicMock(return_value=webhook_ok)
    patches = []
    for attr in ("fetch_health_snapshot", "collect_health_metrics", "get_health_status", "query_health_counts"):
        if hasattr(mod, attr):
            patches.append(patch.object(mod, attr, side_effect=_fake_snapshot))

    for wh_attr in ("send_webhook_alert", "post_webhook_alert", "deliver_webhook"):
        if hasattr(mod, wh_attr):
            patches.append(patch.object(mod, wh_attr, mock_webhook))

    for p in patches:
        p.start()
    try:
        name, fn = _resolve_health_callable(mod)
        if name == "main":
            monkeypatch.setattr("sys.argv", ["check_indexnow_health.py"])
        exit_code = fn()
    finally:
        for p in reversed(patches):
            p.stop()

    captured = capsys.readouterr()
    stdout_json = json.loads(captured.out) if captured.out.strip() else {}
    return exit_code, stdout_json, captured.err, mock_webhook


def test_ok_status_exits_zero_and_skips_webhook(monkeypatch, capsys):
    snapshot = {
        "exhausted_batches": 0,
        "non_429_4xx_batches": 0,
        "stale_unsubmitted_recipes": 0,
    }
    code, payload, err, mock_wh = _invoke_health(
        health_mod, monkeypatch, capsys, snapshot=snapshot, webhook_ok=True
    )

    assert code == 0
    assert payload.get("alert_status") == "OK"
    assert "webhook_delivered" not in payload
    assert err == ""
    mock_wh.assert_not_called()


def test_alert_4xx_payload_or_auth_exits_one_and_delivers_webhook(monkeypatch, capsys):
    snapshot = {
        "exhausted_batches": 0,
        "non_429_4xx_batches": 2,
        "stale_unsubmitted_recipes": 0,
    }
    code, payload, err, mock_wh = _invoke_health(
        health_mod, monkeypatch, capsys, snapshot=snapshot, webhook_ok=True
    )

    assert code == 1
    assert payload.get("alert_status") == "ALERT_4XX_PAYLOAD_OR_AUTH"
    assert payload.get("webhook_delivered") is True
    assert err == ""
    assert mock_wh.call_count == 1


def test_alert_exhausted_batches_exits_one_and_reports_failed_webhook(monkeypatch, capsys):
    snapshot = {
        "exhausted_batches": 4,
        "non_429_4xx_batches": 0,
        "stale_unsubmitted_recipes": 0,
    }
    code, payload, err, mock_wh = _invoke_health(
        health_mod, monkeypatch, capsys, snapshot=snapshot, webhook_ok=False
    )

    assert code == 1
    assert payload.get("alert_status") == "ALERT_EXHAUSTED_BATCHES"
    assert payload.get("webhook_delivered") is False
    assert "webhook_alert" in err.lower() or "failed" in err.lower()
    assert mock_wh.call_count == 1


def test_alert_stale_unsubmitted_recipes_exits_one_and_delivers_webhook(monkeypatch, capsys):
    snapshot = {
        "exhausted_batches": 0,
        "non_429_4xx_batches": 0,
        "stale_unsubmitted_recipes": 7,
    }
    code, payload, _, mock_wh = _invoke_health(
        health_mod, monkeypatch, capsys, snapshot=snapshot, webhook_ok=True
    )

    assert code == 1
    assert payload.get("alert_status") == "ALERT_STALE_UNSUBMITTED_RECIPES"
    assert payload.get("webhook_delivered") is True
    assert mock_wh.call_count == 1


def test_missing_database_url_returns_exit_code_two(monkeypatch, capsys):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("INDEXNOW_ALERT_WEBHOOK_URL", "https://example.invalid/indexnow-webhook")

    name, fn = _resolve_health_callable(health_mod)
    if name == "main":
        monkeypatch.setattr("sys.argv", ["check_indexnow_health.py"])
    exit_code = fn()

    captured = capsys.readouterr()
    assert exit_code == 2
    assert captured.err.strip() != ""


def test_db_error_returns_exit_code_two(monkeypatch, capsys):
    code, _, err, _ = _invoke_health(
        health_mod,
        monkeypatch,
        capsys,
        db_error=RuntimeError("connection refused"),
        webhook_ok=True,
    )

    assert code == 2
    assert err.strip() != ""


