import asyncio
import time
from typing import Any

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(tags=["health"])

DB_PROBE_TIMEOUT_SECONDS = 2.0


async def get_db_session() -> AsyncSession:
    raise NotImplementedError("Override get_db_session with your async SQLAlchemy session dependency.")


@router.get("/healthz")
async def healthcheck(
    response: Response,
    db: AsyncSession = Depends(get_db_session),
) -> dict[str, Any]:
    """Verify database connectivity quickly for container and load-balancer probes."""
    started = time.perf_counter()
    try:
        await asyncio.wait_for(
            db.execute(text("SELECT 1")),
            timeout=DB_PROBE_TIMEOUT_SECONDS,
        )
        latency_ms = round((time.perf_counter() - started) * 1000, 2)
        response.status_code = status.HTTP_200_OK
        return {
            "status": "ok",
            "database": "up",
            "latency_ms": latency_ms,
        }
    except Exception as exc:
        latency_ms = round((time.perf_counter() - started) * 1000, 2)
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return {
            "status": "degraded",
            "database": "down",
            "latency_ms": latency_ms,
            "error": f"{type(exc).__name__}: {str(exc)[:200]}",
        }
