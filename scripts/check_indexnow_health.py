from datetime import datetime, timezone
import json
import os
import sys
from typing import Any, Dict
from urllib import error, request

try:
    import psycopg
    from psycopg.rows import dict_row
except ImportError:
    psycopg = None
    dict_row = None

ALERT_SQL = """
WITH metrics AS (
    SELECT
        COUNT(*) FILTER (
            WHERE resolved_at IS NULL
              AND COALESCE(attempt_count, 0) >= COALESCE(max_attempts, 5)
        ) AS exhausted_batch_count,
        COALESCE(SUM(url_count) FILTER (
            WHERE resolved_at IS NULL
              AND COALESCE(attempt_count, 0) >= COALESCE(max_attempts, 5)
        ), 0) AS exhausted_url_count,
        COUNT(*) FILTER (
            WHERE resolved_at IS NULL
              AND http_status >= 400
              AND http_status < 500
              AND http_status <> 429
        ) AS persistent_4xx_batch_count
    FROM indexnow_batch_failures
),
stale_recipes AS (
    SELECT
        COUNT(*) AS stale_unsubmitted_recipe_count,
        MIN(published_at) AS oldest_stale_published_at
    FROM integration_recipes
    WHERE status = 'published'
      AND indexnow_submitted_at IS NULL
      AND published_at <= NOW() - INTERVAL '30 minutes'
)
SELECT
    m.exhausted_batch_count,
    m.exhausted_url_count,
    m.persistent_4xx_batch_count,
    s.stale_unsubmitted_recipe_count,
    s.oldest_stale_published_at,
    CASE
        WHEN m.persistent_4xx_batch_count > 0 THEN 'ALERT_4XX_PAYLOAD_OR_AUTH'
        WHEN m.exhausted_batch_count > 0 THEN 'ALERT_EXHAUSTED_BATCHES'
        WHEN s.stale_unsubmitted_recipe_count > 0 THEN 'ALERT_STALE_UNSUBMITTED_RECIPES'
        ELSE 'OK'
    END AS alert_status
FROM metrics m
CROSS JOIN stale_recipes s;
"""


def _normalize_database_url(raw_url: str) -> str:
    url = raw_url.strip()
    if url.startswith("postgresql+asyncpg://"):
        return url.replace("postgresql+asyncpg://", "postgresql://", 1)
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql://", 1)
    return url


def execute_probe(database_url: str) -> Dict[str, Any]:
    dsn = _normalize_database_url(database_url)

    # 1. Try psycopg (v3)
    if psycopg is not None:
        conn_kwargs = {"row_factory": dict_row} if dict_row is not None else {}
        with psycopg.connect(dsn, **conn_kwargs) as conn:
            with conn.cursor() as cur:
                cur.execute(ALERT_SQL)
                row = cur.fetchone()
                return dict(row or {})

    # 2. Fallback to psycopg2 (v2)
    try:
        import psycopg2
        import psycopg2.extras

        with psycopg2.connect(dsn) as conn:
            with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                cur.execute(ALERT_SQL)
                row = cur.fetchone()
                return dict(row or {})
    except ImportError:
        raise RuntimeError("Neither 'psycopg' (v3) nor 'psycopg2' is installed.")


def fetch_health_snapshot(database_url: str) -> Dict[str, Any]:
    return execute_probe(database_url)


def determine_alert_status(snapshot: Dict[str, Any]) -> str:
    if snapshot.get("alert_status"):
        return snapshot["alert_status"]
    persistent_4xx = snapshot.get("non_429_4xx_batches") or snapshot.get("persistent_4xx_batch_count") or 0
    exhausted = snapshot.get("exhausted_batches") or snapshot.get("exhausted_batch_count") or 0
    stale = snapshot.get("stale_unsubmitted_recipes") or snapshot.get("stale_unsubmitted_recipe_count") or 0
    if persistent_4xx > 0:
        return "ALERT_4XX_PAYLOAD_OR_AUTH"
    if exhausted > 0:
        return "ALERT_EXHAUSTED_BATCHES"
    if stale > 0:
        return "ALERT_STALE_UNSUBMITTED_RECIPES"
    return "OK"


def send_webhook_alert(webhook_url: str, payload: dict, timeout_seconds: float = 10.0) -> bool:
    body = json.dumps(payload, default=str).encode("utf-8")
    req = request.Request(
        url=webhook_url,
        data=body,
        headers={
            "Content-Type": "application/json",
            "User-Agent": "indexnow-health-check/1.0",
        },
        method="POST",
    )
    try:
        with request.urlopen(req, timeout=timeout_seconds) as resp:
            return 200 <= resp.status < 300
    except (error.URLError, TimeoutError, ValueError) as exc:
        print(
            json.dumps({"webhook_alert": "FAILED", "detail": str(exc)}),
            file=sys.stderr,
        )
        return False


def main() -> int:
    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        print(
            json.dumps({"alert_status": "ERROR", "detail": "DATABASE_URL is not set"}),
            file=sys.stderr,
        )
        return 2

    try:
        payload = fetch_health_snapshot(database_url)
    except Exception as exc:
        print(
            json.dumps({"alert_status": "ERROR", "detail": str(exc)}),
            file=sys.stderr,
        )
        return 2

    payload = dict(payload or {})
    if payload.get("oldest_stale_published_at") is not None and hasattr(
        payload["oldest_stale_published_at"], "isoformat"
    ):
        payload["oldest_stale_published_at"] = payload["oldest_stale_published_at"].isoformat()

    alert_status = payload.get("alert_status")
    if not alert_status:
        alert_status = determine_alert_status(payload)
        payload["alert_status"] = alert_status

    payload["checked_at"] = datetime.now(timezone.utc).isoformat()
    payload["source"] = "scripts/check_indexnow_health.py"

    webhook_url = os.environ.get("INDEXNOW_ALERT_WEBHOOK_URL", "").strip()
    if alert_status != "OK" and webhook_url:
        try:
            timeout = float(os.environ.get("INDEXNOW_ALERT_WEBHOOK_TIMEOUT", "10.0"))
        except ValueError:
            timeout = 10.0
        delivered = send_webhook_alert(webhook_url, payload, timeout_seconds=timeout)
        payload["webhook_delivered"] = delivered
        if not delivered:
            print(
                json.dumps({"webhook_alert": "FAILED", "detail": "Webhook alert failed to deliver"}),
                file=sys.stderr,
            )

    print(json.dumps(payload, default=str))

    return 0 if alert_status == "OK" else 1

run_health_check = main
check_health = main


if __name__ == "__main__":
    sys.exit(main())
