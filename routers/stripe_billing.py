import hashlib
import hmac
import json
import os
import time
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/api/v1/billing/stripe", tags=["billing"])

DEFAULT_SIGNATURE_TOLERANCE_SECONDS = 300


async def get_db_session() -> AsyncSession:
    raise NotImplementedError("Override get_db_session with your async SQLAlchemy session dependency.")


def verify_stripe_signature(
    raw_body: bytes,
    signature_header: str,
    webhook_secret: str,
    tolerance_seconds: int = DEFAULT_SIGNATURE_TOLERANCE_SECONDS,
    now_epoch: int | None = None,
) -> bool:
    """Verify Stripe v1 HMAC-SHA256 webhook signature and timestamp tolerance."""
    if not signature_header or not webhook_secret:
        return False

    parts: dict[str, list[str]] = {}
    for item in signature_header.split(","):
        if "=" not in item:
            continue
        k, v = item.strip().split("=", 1)
        parts.setdefault(k.strip(), []).append(v.strip())

    timestamps = parts.get("t", [])
    v1_signatures = parts.get("v1", [])
    if not timestamps or not v1_signatures:
        return False

    try:
        signed_ts = int(timestamps[0])
    except ValueError:
        return False

    current_ts = int(time.time()) if now_epoch is None else now_epoch
    if abs(current_ts - signed_ts) > tolerance_seconds:
        return False

    signed_payload = f"{signed_ts}.".encode("utf-8") + raw_body
    expected_digest = hmac.new(
        webhook_secret.encode("utf-8"),
        signed_payload,
        hashlib.sha256,
    ).hexdigest()

    return any(hmac.compare_digest(expected_digest, sig) for sig in v1_signatures)


async def ensure_billing_tables(session: AsyncSession) -> None:
    """Create workspace billing & Stripe event audit tables if not yet migrated."""
    await session.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS integration_workspaces (
                tenant_id UUID PRIMARY KEY,
                owner_email VARCHAR(320) NOT NULL,
                stripe_customer_id VARCHAR(128) NULL UNIQUE,
                stripe_subscription_id VARCHAR(128) NULL UNIQUE,
                plan_tier VARCHAR(64) NOT NULL DEFAULT 'starter',
                subscription_status VARCHAR(40) NOT NULL DEFAULT 'active',
                monthly_endpoint_limit INTEGER NOT NULL DEFAULT 10,
                monthly_delivery_limit INTEGER NOT NULL DEFAULT 100000,
                current_period_end TIMESTAMPTZ NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
            """
        )
    )
    await session.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS stripe_webhook_events (
                event_id VARCHAR(128) PRIMARY KEY,
                event_type VARCHAR(128) NOT NULL,
                livemode BOOLEAN NOT NULL DEFAULT FALSE,
                processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
            """
        )
    )


def _plan_limits_for_tier(plan_tier: str) -> tuple[int, int]:
    normalized = (plan_tier or "starter").strip().lower()
    if normalized in ("scale", "agency", "pro"):
        return (100, 2_500_000)
    if normalized in ("growth", "team"):
        return (25, 500_000)
    return (10, 100_000)


def _resolve_tenant_uuid(metadata: dict[str, Any], customer_id: str | None) -> uuid.UUID:
    raw_tenant = str(metadata.get("tenant_id") or "").strip()
    if raw_tenant:
        try:
            return uuid.UUID(raw_tenant)
        except ValueError:
            pass

    seed = f"tenant:{customer_id or raw_tenant or uuid.uuid4()}"
    return uuid.uuid5(uuid.NAMESPACE_DNS, seed)



async def _provision_starter_endpoint_if_requested(
    session: AsyncSession,
    tenant_id: uuid.UUID,
    recipe_slug: str | None,
    target_url: str | None,
) -> None:
    """Optionally provision a starter webhook endpoint when checkout metadata supplies recipe + target_url."""
    if not target_url or not target_url.startswith(("https://", "http://localhost")):
        return

    recipe_id: str | None = None
    starter_fields: dict[str, Any] = {}

    if recipe_slug and "-to-" in recipe_slug:
        source_slug, target_slug = recipe_slug.strip().lower().split("-to-", 1)
        row = (
            await session.execute(
                text(
                    """
                    SELECT id::text AS id, field_mappings
                    FROM integration_recipes
                    WHERE source_slug = :source_slug
                      AND target_slug = :target_slug
                    LIMIT 1
                    """
                ),
                {"source_slug": source_slug, "target_slug": target_slug},
            )
        ).first()
        if row:
            recipe_id = row.id
            if isinstance(row.field_mappings, dict) and isinstance(row.field_mappings.get("fields"), dict):
                starter_fields = dict(row.field_mappings["fields"])

    ingest_token = f"tok_live_{uuid.uuid4().hex}{uuid.uuid4().hex[:16]}"
    signing_secret = f"whsec_{uuid.uuid4().hex}{uuid.uuid4().hex}"
    signing_secret_hash = hashlib.sha256(signing_secret.encode("utf-8")).hexdigest()
    transform_config = {
        "fields": starter_fields,
        "signing_secret": signing_secret,
    }

    await session.execute(
        text(
            """
            INSERT INTO webhook_endpoints (
                id,
                tenant_id,
                recipe_id,
                ingest_token,
                target_url,
                signing_secret_hash,
                transform_config,
                is_active
            )
            VALUES (
                :id,
                :tenant_id,
                :recipe_id,
                :ingest_token,
                :target_url,
                :signing_secret_hash,
                CAST(:transform_config AS jsonb),
                TRUE
            )
            """
        ),
        {
            "id": str(uuid.uuid4()),
            "tenant_id": str(tenant_id),
            "recipe_id": recipe_id,
            "ingest_token": ingest_token,
            "target_url": target_url,
            "signing_secret_hash": signing_secret_hash,
            "transform_config": json.dumps(transform_config),
        },
    )


async def _handle_checkout_completed(session: AsyncSession, obj: dict[str, Any]) -> str:
    metadata = obj.get("metadata") if isinstance(obj.get("metadata"), dict) else {}
    customer_details = (
        obj.get("customer_details") if isinstance(obj.get("customer_details"), dict) else {}
    )

    customer_id = obj.get("customer")
    subscription_id = obj.get("subscription")
    owner_email = (
        str(metadata.get("owner_email") or obj.get("customer_email") or customer_details.get("email") or "")
        .strip()
        .lower()
        or "billing@unknown.local"
    )
    plan_tier = str(metadata.get("plan_tier") or "starter").strip().lower()
    endpoint_limit, delivery_limit = _plan_limits_for_tier(plan_tier)
    tenant_id = _resolve_tenant_uuid(metadata, customer_id)

    await session.execute(
        text(
            """
            INSERT INTO integration_workspaces (
                tenant_id,
                owner_email,
                stripe_customer_id,
                stripe_subscription_id,
                plan_tier,
                subscription_status,
                monthly_endpoint_limit,
                monthly_delivery_limit,
                updated_at
            )
            VALUES (
                :tenant_id,
                :owner_email,
                :stripe_customer_id,
                :stripe_subscription_id,
                :plan_tier,
                'active',
                :monthly_endpoint_limit,
                :monthly_delivery_limit,
                NOW()
            )
            ON CONFLICT (tenant_id) DO UPDATE SET
                owner_email = EXCLUDED.owner_email,
                stripe_customer_id = COALESCE(EXCLUDED.stripe_customer_id, integration_workspaces.stripe_customer_id),
                stripe_subscription_id = COALESCE(EXCLUDED.stripe_subscription_id, integration_workspaces.stripe_subscription_id),
                plan_tier = EXCLUDED.plan_tier,
                subscription_status = 'active',
                monthly_endpoint_limit = EXCLUDED.monthly_endpoint_limit,
                monthly_delivery_limit = EXCLUDED.monthly_delivery_limit,
                updated_at = NOW()
            """
        ),
        {
            "tenant_id": str(tenant_id),
            "owner_email": owner_email,
            "stripe_customer_id": customer_id,
            "stripe_subscription_id": subscription_id,
            "plan_tier": plan_tier,
            "monthly_endpoint_limit": endpoint_limit,
            "monthly_delivery_limit": delivery_limit,
        },
    )

    await _provision_starter_endpoint_if_requested(
        session=session,
        tenant_id=tenant_id,
        recipe_slug=metadata.get("recipe_slug"),
        target_url=metadata.get("target_url"),
    )

    return str(tenant_id)



async def _handle_subscription_change(session: AsyncSession, obj: dict[str, Any]) -> str | None:
    metadata = obj.get("metadata") if isinstance(obj.get("metadata"), dict) else {}
    subscription_id = obj.get("id")
    customer_id = obj.get("customer")
    sub_status = str(obj.get("status") or "active").strip().lower()

    period_end_ts = obj.get("current_period_end")
    period_end_dt = (
        datetime.fromtimestamp(int(period_end_ts), tz=timezone.utc)
        if isinstance(period_end_ts, (int, float))
        else None
    )

    items_data = ((obj.get("items") or {}).get("data") or [])
    price_lookup_key = ""
    if items_data and isinstance(items_data[0], dict):
        price_obj = items_data[0].get("price") or {}
        if isinstance(price_obj, dict):
            price_lookup_key = str(price_obj.get("lookup_key") or price_obj.get("nickname") or "")

    plan_tier = str(metadata.get("plan_tier") or price_lookup_key or "starter").strip().lower()
    endpoint_limit, delivery_limit = _plan_limits_for_tier(plan_tier)

    row = (
        await session.execute(
            text(
                """
                UPDATE integration_workspaces
                SET
                    stripe_subscription_id = COALESCE(:subscription_id, stripe_subscription_id),
                    stripe_customer_id = COALESCE(:customer_id, stripe_customer_id),
                    plan_tier = :plan_tier,
                    subscription_status = :subscription_status,
                    monthly_endpoint_limit = :monthly_endpoint_limit,
                    monthly_delivery_limit = :monthly_delivery_limit,
                    current_period_end = COALESCE(:current_period_end, current_period_end),
                    updated_at = NOW()
                WHERE stripe_subscription_id = :subscription_id
                   OR stripe_customer_id = :customer_id
                RETURNING tenant_id::text AS tenant_id
                """
            ),
            {
                "subscription_id": subscription_id,
                "customer_id": customer_id,
                "plan_tier": plan_tier,
                "subscription_status": sub_status,
                "monthly_endpoint_limit": endpoint_limit,
                "monthly_delivery_limit": delivery_limit,
                "current_period_end": period_end_dt,
            },
        )
    ).first()

    if not row:
        return None

    tenant_id_str = row.tenant_id
    should_be_active = sub_status in ("active", "trialing")
    await session.execute(
        text(
            """
            UPDATE webhook_endpoints
            SET is_active = :is_active
            WHERE tenant_id = :tenant_id::uuid
            """
        ),
        {"is_active": should_be_active, "tenant_id": tenant_id_str},
    )

    return tenant_id_str


@router.post("/webhook", status_code=status.HTTP_200_OK)
async def stripe_billing_webhook(
    request: Request,
    db: AsyncSession = Depends(get_db_session),
    stripe_signature: str | None = Header(default=None, alias="Stripe-Signature"),
) -> dict[str, Any]:
    webhook_secret = os.getenv("STRIPE_WEBHOOK_SECRET", "").strip()
    if not webhook_secret:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="STRIPE_WEBHOOK_SECRET is not configured.",
        )

    raw_body = await request.body()
    if not verify_stripe_signature(
        raw_body=raw_body,
        signature_header=stripe_signature or "",
        webhook_secret=webhook_secret,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired Stripe signature.",
        )

    try:
        event: dict[str, Any] = json.loads(raw_body.decode("utf-8"))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Malformed JSON webhook payload.",
        ) from exc

    event_id = str(event.get("id") or "").strip()
    event_type = str(event.get("type") or "").strip()
    livemode = bool(event.get("livemode", False))
    data_obj = ((event.get("data") or {}).get("object") or {})

    if not event_id or not event_type or not isinstance(data_obj, dict):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing required Stripe event fields.",
        )

    await ensure_billing_tables(db)

    claimed = (
        await db.execute(
            text(
                """
                INSERT INTO stripe_webhook_events (event_id, event_type, livemode)
                VALUES (:event_id, :event_type, :livemode)
                ON CONFLICT (event_id) DO NOTHING
                RETURNING event_id
                """
            ),
            {"event_id": event_id, "event_type": event_type, "livemode": livemode},
        )
    ).first()

    if claimed is None:
        await db.commit()
        return {"received": True, "event_id": event_id, "deduplicated": True}

    provisioned_tenant_id: str | None = None
    if event_type == "checkout.session.completed":
        provisioned_tenant_id = await _handle_checkout_completed(db, data_obj)
    elif event_type in (
        "customer.subscription.created",
        "customer.subscription.updated",
        "customer.subscription.deleted",
    ):
        provisioned_tenant_id = await _handle_subscription_change(db, data_obj)

    await db.commit()
    return {
        "received": True,
        "event_id": event_id,
        "event_type": event_type,
        "tenant_id": provisioned_tenant_id,
        "deduplicated": False,
    }

