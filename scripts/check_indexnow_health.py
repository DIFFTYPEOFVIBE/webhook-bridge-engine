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

HEALTH_SQL = """
WITH unresolved_failures AS (
    SELECT
        COUNT(*) AS unresolved_failure_batches,
        COALESCE(SUM(url_count), 0) AS unresolved_affected_urls,
        COUNT(*) FILTER (
            WHERE COALESCE(attempt_count, 0) >= COALESCE(max_attempts, 5)
        ) AS exhausted_batches,
        COUNT(*) FILTER (
            WHERE http_status >= 400
              AND http_status < 500
              AND http_status <> 429
        ) AS non_429_4xx_batches,
        COUNT(*) FILTER (
            WHERE http_status IS NULL
               OR http_status = 429
               OR http_status >= 500
        ) AS transient_error_batches
    FROM indexnow_batch_failures
    WHERE resolved_at IS NULL
),
unsubmitted_recipes AS (
    SELECT
        COUNT(*) AS unsubmitted_published_recipes,
        COUNT(*) FILTER (
            WHERE published_at < NOW() - INTERVAL '30 minutes'
        ) AS stale_unsubmitted_recipes
    FROM integration_recipes
    WHERE status = 'published'
      AND indexnow_submitted_at IS NULL
)
SELECT
    uf.unresolved_failure_batches,
    uf.unresolved_affected_urls,
    uf.exhausted_batches,
    uf.non_429_4xx_batches,
    uf.transient_error_batches,
    ur.unsubmitted_published_recipes,
    ur.stale_unsubmitted_recipes
FROM unresolved_failures uf
CROSS JOIN unsubmitted_recipes ur;
"""

ALERT_SQL = HEALTH_SQL


def _normalize_database_url(raw_url: str) -> str:
    url = raw_url.strip()
    if url.startswith("postgresql+asyncpg://"):
        return url.replace("postgresql+asyncpg://", "postgresql://", 1)
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql://", 1)
    return url


def _connect_db(database_url: str):
    clean_url = _normalize_database_url(database_url)
    try:
        import psycopg  # type: ignore

        return psycopg.connect(clean_url)
    except ImportError:
        import psycopg2  # type: ignore

        return psycopg2.connect(clean_url)


def execute_probe(database_url: str) -> Dict[str, Any]:
    with _connect_db(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(HEALTH_SQL)
            row = cur.fetchone()

    if row is None:
        return {
            "unresolved_failure_batches": 0,
            "unresolved_affected_urls": 0,
            "exhausted_batches": 0,
            "non_429_4xx_batches": 0,
            "transient_error_batches": 0,
            "unsubmitted_published_recipes": 0,
            "stale_unsubmitted_recipes": 0,
        }

    if isinstance(row, dict):
        res = dict(row)
        res.setdefault("unresolved_failure_batches", int(row.get("unresolved_failure_batches") or 0))
        res.setdefault("unresolved_affected_urls", int(row.get("unresolved_affected_urls") or 0))
        res.setdefault("exhausted_batches", int(row.get("exhausted_batches") or row.get("exhausted_batch_count") or 0))
        res.setdefault("exhausted_batch_count", int(row.get("exhausted_batch_count") or row.get("exhausted_batches") or 0))
        res.setdefault("non_429_4xx_batches", int(row.get("non_429_4xx_batches") or row.get("persistent_4xx_batch_count") or 0))
        res.setdefault("persistent_4xx_batch_count", int(row.get("persistent_4xx_batch_count") or row.get("non_429_4xx_batches") or 0))
        res.setdefault("transient_error_batches", int(row.get("transient_error_batches") or 0))
        res.setdefault("unsubmitted_published_recipes", int(row.get("unsubmitted_published_recipes") or 0))
        res.setdefault("stale_unsubmitted_recipes", int(row.get("stale_unsubmitted_recipes") or row.get("stale_unsubmitted_recipe_count") or 0))
        res.setdefault("stale_unsubmitted_recipe_count", int(row.get("stale_unsubmitted_recipe_count") or row.get("stale_unsubmitted_recipes") or 0))
        return res

    return {
        "unresolved_failure_batches": int(row[0] or 0),
        "unresolved_affected_urls": int(row[1] or 0),
        "exhausted_batches": int(row[2] or 0),
        "non_429_4xx_batches": int(row[3] or 0),
        "transient_error_batches": int(row[4] or 0),
        "unsubmitted_published_recipes": int(row[5] or 0),
        "stale_unsubmitted_recipes": int(row[6] or 0),
    }


def fetch_health_snapshot(database_url: str) -> Dict[str, Any]:
    return execute_probe(database_url)


def classify_alert_status(snapshot: dict) -> str:
    if int(snapshot.get("non_429_4xx_batches", snapshot.get("persistent_4xx_batch_count", 0)) or 0) > 0:
        return "ALERT_4XX_PAYLOAD_OR_AUTH"
    if int(snapshot.get("exhausted_batches", snapshot.get("exhausted_batch_count", 0)) or 0) > 0:
        return "ALERT_EXHAUSTED_BATCHES"
    if int(snapshot.get("stale_unsubmitted_recipes", snapshot.get("stale_unsubmitted_recipe_count", 0)) or 0) > 0:
        return "ALERT_STALE_UNSUBMITTED_RECIPES"
    return "OK"


determine_alert_status = classify_alert_status


def send_webhook_alert(webhook_url: str, payload: dict, timeout: float = 5.0, **kwargs) -> bool:
    if not webhook_url:
        return False
    actual_timeout = float(kwargs.get("timeout_seconds", timeout))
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
        with request.urlopen(req, timeout=actual_timeout) as resp:
            return 200 <= resp.status < 300
    except (error.URLError, TimeoutError, OSError) as exc:
        print(f"webhook_alert: FAILED ({exc})", file=sys.stderr)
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
