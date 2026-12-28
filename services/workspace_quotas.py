import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


class QuotaExceededError(Exception):
    """Raised when a workspace exceeds its plan endpoint cap, delivery cap, or subscription state."""

    def __init__(
        self,
        code: str,
        message: str,
        current_usage: int = 0,
        limit: int = 0,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.current_usage = current_usage
        self.limit = limit


@dataclass(frozen=True)
class WorkspaceQuotaSnapshot:
    tenant_id: uuid.UUID
    plan_tier: str
    subscription_status: str
    endpoints_used: int
    monthly_endpoint_limit: int
    monthly_deliveries_used: int
    monthly_delivery_limit: int


def _current_month_utc_bounds(now_utc: datetime | None = None) -> tuple[datetime, datetime]:
    """Return [start_of_month_utc, start_of_next_month_utc) in UTC."""
    now = (now_utc or datetime.now(timezone.utc)).astimezone(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    if month_start.month == 12:
        next_month_start = month_start.replace(year=month_start.year + 1, month=1)
    else:
        next_month_start = month_start.replace(month=month_start.month + 1)
    return month_start, next_month_start


async def get_workspace_quota_snapshot(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    now_utc: datetime | None = None,
) -> WorkspaceQuotaSnapshot:
    """Load current workspace limits and endpoint/delivery usage for the active billing month."""
    month_start, next_month_start = _current_month_utc_bounds(now_utc)

    ws_row = (
        await db.execute(
            text(
                """
                SELECT
                    tenant_id,
                    plan_tier,
                    subscription_status,
                    monthly_endpoint_limit,
                    monthly_delivery_limit
                FROM integration_workspaces
                WHERE tenant_id = :tenant_id
                LIMIT 1
                """
            ),
            {"tenant_id": str(tenant_id)},
        )
    ).first()

    if ws_row is None:
        raise QuotaExceededError(
            code="workspace_not_found",
            message=f"No active integration workspace found for tenant {tenant_id}.",
            current_usage=0,
            limit=0,
        )

    endpoints_used: int = (
        await db.execute(
            text(
                """
                SELECT COUNT(*)::int
                FROM webhook_endpoints
                WHERE tenant_id = :tenant_id
                """
            ),
            {"tenant_id": str(tenant_id)},
        )
    ).scalar_one()

    monthly_deliveries_used: int = (
        await db.execute(
            text(
                """
                SELECT COUNT(d.id)::int
                FROM webhook_delivery_logs d
                JOIN webhook_endpoints e ON e.id = d.endpoint_id
                WHERE e.tenant_id = :tenant_id
                  AND d.created_at >= :month_start
                  AND d.created_at < :next_month_start
                """
            ),
            {
                "tenant_id": str(tenant_id),
                "month_start": month_start,
                "next_month_start": next_month_start,
            },
        )
    ).scalar_one()

    return WorkspaceQuotaSnapshot(
        tenant_id=tenant_id,
        plan_tier=str(ws_row.plan_tier),
        subscription_status=str(ws_row.subscription_status),
        endpoints_used=int(endpoints_used),
        monthly_endpoint_limit=int(ws_row.monthly_endpoint_limit),
        monthly_deliveries_used=int(monthly_deliveries_used),
        monthly_delivery_limit=int(ws_row.monthly_delivery_limit),
    )



async def assert_can_create_endpoint(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    additional_endpoints: int = 1,
) -> WorkspaceQuotaSnapshot:
    """Verify subscription is active/trialing and endpoint quota allows additional_endpoints."""
    snapshot = await get_workspace_quota_snapshot(db, tenant_id=tenant_id)

    if snapshot.subscription_status not in ("active", "trialing"):
        raise QuotaExceededError(
            code="subscription_inactive",
            message=(
                f"Workspace subscription is '{snapshot.subscription_status}'; "
                "endpoint creation requires an active or trialing plan."
            ),
            current_usage=snapshot.endpoints_used,
            limit=snapshot.monthly_endpoint_limit,
        )

    projected = snapshot.endpoints_used + max(additional_endpoints, 1)
    if projected > snapshot.monthly_endpoint_limit:
        raise QuotaExceededError(
            code="endpoint_limit_exceeded",
            message=(
                f"Endpoint quota exceeded ({snapshot.endpoints_used}/{snapshot.monthly_endpoint_limit} used "
                f"on '{snapshot.plan_tier}' plan)."
            ),
            current_usage=snapshot.endpoints_used,
            limit=snapshot.monthly_endpoint_limit,
        )

    return snapshot


async def assert_can_queue_deliveries(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    additional_deliveries: int = 1,
    now_utc: datetime | None = None,
) -> WorkspaceQuotaSnapshot:
    """Verify subscription is active/trialing and monthly delivery quota has room."""
    snapshot = await get_workspace_quota_snapshot(db, tenant_id=tenant_id, now_utc=now_utc)

    if snapshot.subscription_status not in ("active", "trialing"):
        raise QuotaExceededError(
            code="subscription_inactive",
            message=(
                f"Workspace subscription is '{snapshot.subscription_status}'; "
                "webhook deliveries are paused."
            ),
            current_usage=snapshot.monthly_deliveries_used,
            limit=snapshot.monthly_delivery_limit,
        )

    projected = snapshot.monthly_deliveries_used + max(additional_deliveries, 1)
    if projected > snapshot.monthly_delivery_limit:
        raise QuotaExceededError(
            code="monthly_delivery_limit_exceeded",
            message=(
                f"Monthly delivery quota exceeded ({snapshot.monthly_deliveries_used}/"
                f"{snapshot.monthly_delivery_limit} used on '{snapshot.plan_tier}' plan)."
            ),
            current_usage=snapshot.monthly_deliveries_used,
            limit=snapshot.monthly_delivery_limit,
        )

    return snapshot


async def notify_quota_threshold_if_needed(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    snapshot: WorkspaceQuotaSnapshot,
) -> None:
    """If delivery usage reaches 80% or 100%, dispatch upgrade alert to workspace owner."""
    if snapshot.monthly_delivery_limit <= 0:
        return
    usage_pct = int((snapshot.monthly_deliveries_used / snapshot.monthly_delivery_limit) * 100)
    if usage_pct < 80:
        return

    threshold = 100 if usage_pct >= 100 else 80
    try:
        ws_row = (
            await db.execute(
                text("SELECT owner_email FROM integration_workspaces WHERE tenant_id = :tid LIMIT 1"),
                {"tid": str(tenant_id)},
            )
        ).first()
        if ws_row and getattr(ws_row, "owner_email", None):
            from services.resend_mailer import default_mailer
            await default_mailer.send_quota_threshold_warning(
                to_email=ws_row.owner_email,
                plan_tier=snapshot.plan_tier,
                current_deliveries=snapshot.monthly_deliveries_used,
                delivery_limit=snapshot.monthly_delivery_limit,
                threshold_pct=threshold,
            )
    except Exception:
        # Non-blocking notification
        pass


