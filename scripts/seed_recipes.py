import asyncio
import os
from typing import Any

from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from models.integrations import IntegrationRecipe

INITIAL_RECIPES: list[dict[str, Any]] = [
    {
        "source_slug": "stripe",
        "source_name": "Stripe",
        "target_slug": "slack",
        "target_name": "Slack",
        "category": "webhook",
        "summary": "Forward Stripe customer, invoice, and payment events into Slack channels with real-time alerting.",
        "field_mappings": {
            "fields": {
                "event": "type",
                "customer_email": "data.object.customer_email",
                "amount": "data.object.amount_paid",
            },
            "items": [
                {"sourcePath": "type", "targetField": "event", "transformType": "direct_path"},
                {"sourcePath": "data.object.customer_email", "targetField": "customer_email", "transformType": "lowercase_trim"},
                {"sourcePath": "data.object.amount_paid", "targetField": "amount", "transformType": "integer"},
            ],
        },
        "sample_payload": {
            "id": "evt_stripe_slack_1",
            "type": "invoice.payment_succeeded",
            "data": {
                "object": {
                    "customer_email": "billing@example.com",
                    "amount_paid": 4900,
                }
            },
        },
        "is_published": True,
    },

    {
        "source_slug": "stripe",
        "source_name": "Stripe",
        "target_slug": "gohighlevel",
        "target_name": "GoHighLevel",
        "category": "crm",
        "summary": "Route Stripe checkout and invoice events into GoHighLevel contacts, pipeline stages, and tags with idempotent retries.",
        "field_mappings": {
            "fields": {
                "email": "data.object.customer_email",
                "full_name": "data.object.customer_name",
                "amount_cents": "data.object.amount_paid",
                "currency": "data.object.currency",
                "subscription_id": "data.object.subscription",
            },
            "items": [
                {"sourcePath": "data.object.customer_email", "targetField": "email", "transformType": "lowercase_trim"},
                {"sourcePath": "data.object.customer_name", "targetField": "full_name", "transformType": "direct_path"},
                {"sourcePath": "data.object.amount_paid", "targetField": "amount_cents", "transformType": "integer"},
                {"sourcePath": "data.object.currency", "targetField": "currency", "transformType": "uppercase"},
                {"sourcePath": "data.object.subscription", "targetField": "subscription_id", "transformType": "direct_path"},
            ],
        },
        "sample_payload": {
            "id": "evt_1Q9abcStripeInvoicePaid",
            "type": "invoice.paid",
            "data": {
                "object": {
                    "customer_email": "ops@agencyexample.com",
                    "customer_name": "Jordan Rivera",
                    "amount_paid": 9900,
                    "currency": "usd",
                    "subscription": "sub_1Q9xyzSubscription",
                }
            },
        },
        "is_published": True,
    },
    {
        "source_slug": "hubspot",
        "source_name": "HubSpot",
        "target_slug": "postgres",
        "target_name": "PostgreSQL",
        "category": "database",
        "summary": "Stream HubSpot CRM deal and contact webhook events into a normalized PostgreSQL table via signed JSON webhooks.",
        "field_mappings": {
            "fields": {
                "hs_object_id": "objectId",
                "event_name": "subscriptionType",
                "property_name": "propertyName",
                "property_value": "propertyValue",
                "occurred_at_ms": "occurredAt",
            },
            "items": [
                {"sourcePath": "objectId", "targetField": "hs_object_id", "transformType": "bigint"},
                {"sourcePath": "subscriptionType", "targetField": "event_name", "transformType": "direct_path"},
                {"sourcePath": "propertyName", "targetField": "property_name", "transformType": "direct_path"},
                {"sourcePath": "propertyValue", "targetField": "property_value", "transformType": "direct_path"},
                {"sourcePath": "occurredAt", "targetField": "occurred_at_ms", "transformType": "epoch_ms"},
            ],
        },
        "sample_payload": {
            "eventId": 10049281,
            "subscriptionType": "deal.propertyChange",
            "objectId": 8841209,
            "propertyName": "dealstage",
            "propertyValue": "closedwon",
            "occurredAt": 1765742100000,
        },
        "is_published": True,
    },
    {
        "source_slug": "stripe",
        "source_name": "Stripe",
        "target_slug": "supabase",
        "target_name": "Supabase",
        "category": "database",
        "summary": "Sync Stripe subscription lifecycle webhooks into Supabase tables or Edge Functions with deduplicated event IDs.",
        "field_mappings": {
            "fields": {
                "stripe_event_id": "id",
                "event_type": "type",
                "customer_id": "data.object.customer",
                "status": "data.object.status",
            },
            "items": [
                {"sourcePath": "id", "targetField": "stripe_event_id", "transformType": "direct_path"},
                {"sourcePath": "type", "targetField": "event_type", "transformType": "direct_path"},
                {"sourcePath": "data.object.customer", "targetField": "customer_id", "transformType": "direct_path"},
                {"sourcePath": "data.object.status", "targetField": "status", "transformType": "direct_path"},
            ],
        },
        "sample_payload": {
            "id": "evt_1Q9subUpdated01",
            "type": "customer.subscription.updated",
            "data": {
                "object": {
                    "customer": "cus_R123456789",
                    "status": "active",
                }
            },
        },
        "is_published": True,
    },
    {
        "source_slug": "typeform",
        "source_name": "Typeform",
        "target_slug": "slack",
        "target_name": "Slack",
        "category": "webhook",
        "summary": "Transform Typeform lead submissions into clean Slack webhook payloads for instant sales and ops channel alerts.",
        "field_mappings": {
            "fields": {
                "form_id": "form_response.form_id",
                "submitted_at": "form_response.submitted_at",
                "respondent_email": "form_response.hidden.email",
                "company_size": "form_response.hidden.company_size",
            },
            "items": [
                {"sourcePath": "form_response.form_id", "targetField": "form_id", "transformType": "direct_path"},
                {"sourcePath": "form_response.submitted_at", "targetField": "submitted_at", "transformType": "iso_timestamp"},
                {"sourcePath": "form_response.hidden.email", "targetField": "respondent_email", "transformType": "lowercase_trim"},
                {"sourcePath": "form_response.hidden.company_size", "targetField": "company_size", "transformType": "direct_path"},
            ],
        },
        "sample_payload": {
            "event_id": "tf_evt_982374",
            "event_type": "form_response",
            "form_response": {
                "form_id": "abc123Form",
                "submitted_at": "2026-12-14T20:15:00Z",
                "hidden": {
                    "email": "founder@b2bstack.io",
                    "company_size": "11-50",
                },
            },
        },
        "is_published": True,
    },
    {
        "source_slug": "chargebee",
        "source_name": "Chargebee",
        "target_slug": "hubspot",
        "target_name": "HubSpot",
        "category": "billing",
        "summary": "Push Chargebee subscription renewals, upgrades, and cancellations into HubSpot company and deal records.",
        "field_mappings": {
            "fields": {
                "event_id": "id",
                "event_type": "event_type",
                "customer_email": "content.customer.email",
                "plan_id": "content.subscription.plan_id",
                "mrr_cents": "content.subscription.mrr",
            },
            "items": [
                {"sourcePath": "id", "targetField": "event_id", "transformType": "direct_path"},
                {"sourcePath": "event_type", "targetField": "event_type", "transformType": "direct_path"},
                {"sourcePath": "content.customer.email", "targetField": "customer_email", "transformType": "lowercase_trim"},
                {"sourcePath": "content.subscription.plan_id", "targetField": "plan_id", "transformType": "direct_path"},
                {"sourcePath": "content.subscription.mrr", "targetField": "mrr_cents", "transformType": "integer"},
            ],
        },
        "sample_payload": {
            "id": "ev_cb_551290",
            "event_type": "subscription_renewed",
            "content": {
                "customer": {"email": "billing@acmecloud.com"},
                "subscription": {"plan_id": "scale-monthly-usd", "mrr": 14900},
            },
        },
        "is_published": True,
    },

    {
        "source_slug": "paddle",
        "source_name": "Paddle",
        "target_slug": "postgres",
        "target_name": "PostgreSQL",
        "category": "billing",
        "summary": "Capture Paddle billing webhook events into PostgreSQL with deterministic deduplication for SaaS revenue reporting.",
        "field_mappings": {
            "fields": {
                "notification_id": "notification_id",
                "event_type": "event_type",
                "customer_id": "data.customer_id",
                "total": "data.details.totals.total",
                "currency_code": "data.currency_code",
            },
            "items": [
                {"sourcePath": "notification_id", "targetField": "notification_id", "transformType": "direct_path"},
                {"sourcePath": "event_type", "targetField": "event_type", "transformType": "direct_path"},
                {"sourcePath": "data.customer_id", "targetField": "customer_id", "transformType": "direct_path"},
                {"sourcePath": "data.details.totals.total", "targetField": "total", "transformType": "string"},
                {"sourcePath": "data.currency_code", "targetField": "currency_code", "transformType": "uppercase"},
            ],
        },
        "sample_payload": {
            "notification_id": "ntf_01j8k9m2n3p4",
            "event_type": "transaction.completed",
            "data": {
                "customer_id": "ctm_01h9x8y7z6",
                "currency_code": "USD",
                "details": {"totals": {"total": "9900"}},
            },
        },
        "is_published": True,
    },
]


def _normalize_database_url(raw_url: str) -> str:
    url = raw_url.strip()
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql+asyncpg://", 1)
    elif url.startswith("postgresql://") and "+asyncpg" not in url:
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
    if "+asyncpg" in url:
        url = url.replace("sslmode=require", "ssl=require").replace("sslmode=prefer", "ssl=prefer")
        url = url.replace("&channel_binding=require", "").replace("channel_binding=require&", "").replace("channel_binding=require", "")
    return url


async def seed_recipes(session_factory: async_sessionmaker[AsyncSession]) -> int:
    async with session_factory() as session:
        stmt = pg_insert(IntegrationRecipe).values(INITIAL_RECIPES)
        upsert_stmt = stmt.on_conflict_do_update(
            index_elements=[IntegrationRecipe.source_slug, IntegrationRecipe.target_slug],
            set_={
                "source_name": stmt.excluded.source_name,
                "target_name": stmt.excluded.target_name,
                "category": stmt.excluded.category,
                "summary": stmt.excluded.summary,
                "field_mappings": stmt.excluded.field_mappings,
                "sample_payload": stmt.excluded.sample_payload,
                "is_published": stmt.excluded.is_published,
            },
        )
        await session.execute(upsert_stmt)
        await session.commit()
    return len(INITIAL_RECIPES)


async def main() -> None:
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise RuntimeError("DATABASE_URL environment variable is required.")

    engine = create_async_engine(_normalize_database_url(database_url), echo=False)
    session_factory = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    try:
        count = await seed_recipes(session_factory)
        print(f"Upserted {count} integration recipes.")
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())

