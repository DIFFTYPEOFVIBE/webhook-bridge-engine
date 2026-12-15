"""Programmatic catalog generator for 50+ high-intent B2B webhook integration recipes."""
from typing import Any

BASE_RECIPES: list[dict[str, Any]] = [
    {
        "source_slug": "stripe", "source_name": "Stripe", "target_slug": "slack", "target_name": "Slack",
        "category": "webhook", "summary": "Forward Stripe customer, invoice, and payment events into Slack channels with real-time alerting on WebhookMatrix.",
        "field_mappings": {"fields": {"event": "type", "customer_email": "data.object.customer_email", "amount": "data.object.amount_paid"}, "items": [{"sourcePath": "type", "targetField": "event", "transformType": "direct_path"}]},
        "sample_payload": {"id": "evt_stripe_1", "type": "invoice.payment_succeeded", "data": {"object": {"customer_email": "billing@acme.com", "amount_paid": 4900}}}, "is_published": True,
    },
    {
        "source_slug": "stripe", "source_name": "Stripe", "target_slug": "gohighlevel", "target_name": "GoHighLevel",
        "category": "crm", "summary": "Route Stripe checkout and invoice events into GoHighLevel contacts, pipeline stages, and tags with idempotent retries on WebhookMatrix.",
        "field_mappings": {"fields": {"email": "data.object.customer_email", "amount_cents": "data.object.amount_paid"}, "items": [{"sourcePath": "data.object.customer_email", "targetField": "email", "transformType": "lowercase_trim"}]},
        "sample_payload": {"id": "evt_stripe_ghl_1", "type": "checkout.session.completed", "data": {"object": {"customer_email": "prospect@client.io", "amount_paid": 29900}}}, "is_published": True,
    },
    {
        "source_slug": "shopify", "source_name": "Shopify", "target_slug": "google-sheets", "target_name": "Google Sheets",
        "category": "webhook", "summary": "Stream Shopify orders, order cancellations, and customer creations directly into Google Sheets rows on WebhookMatrix.",
        "field_mappings": {"fields": {"order_id": "id", "total_price": "total_price"}, "items": [{"sourcePath": "id", "targetField": "order_id", "transformType": "string"}]},
        "sample_payload": {"id": 98234123, "order_number": 1042, "email": "shopper@gmail.com", "total_price": "149.99"}, "is_published": True,
    },
    {
        "source_slug": "hubspot", "source_name": "HubSpot", "target_slug": "postgres", "target_name": "PostgreSQL",
        "category": "database", "summary": "Stream HubSpot CRM deal and contact webhook events into a normalized PostgreSQL table via signed JSON webhooks on WebhookMatrix.",
        "field_mappings": {"fields": {"hs_object_id": "objectId", "event_name": "subscriptionType"}, "items": [{"sourcePath": "objectId", "targetField": "hs_object_id", "transformType": "string"}]},
        "sample_payload": {"eventId": 10049281, "subscriptionType": "deal.propertyChange", "objectId": 8841209, "propertyName": "dealstage", "propertyValue": "closedwon"}, "is_published": True,
    },
    {
        "source_slug": "stripe", "source_name": "Stripe", "target_slug": "supabase", "target_name": "Supabase",
        "category": "database", "summary": "Sync Stripe subscription lifecycle webhooks into Supabase tables or Edge Functions with deduplicated event IDs on WebhookMatrix.",
        "field_mappings": {"fields": {"stripe_event_id": "id", "event_type": "type"}, "items": [{"sourcePath": "id", "targetField": "stripe_event_id", "transformType": "direct_path"}]},
        "sample_payload": {"id": "evt_1Q9subUpdated01", "type": "customer.subscription.updated", "data": {"object": {"customer": "cus_R123456789", "status": "active"}}}, "is_published": True,
    },
    {
        "source_slug": "typeform", "source_name": "Typeform", "target_slug": "slack", "target_name": "Slack",
        "category": "webhook", "summary": "Transform Typeform lead submissions into clean Slack webhook payloads for instant sales and ops channel alerts on WebhookMatrix.",
        "field_mappings": {"fields": {"form_id": "form_response.form_id"}, "items": [{"sourcePath": "form_response.form_id", "targetField": "form_id", "transformType": "direct_path"}]},
        "sample_payload": {"event_id": "tf_evt_1", "form_response": {"form_id": "form123", "hidden": {"email": "founder@startup.io"}}}, "is_published": True,
    },
    {
        "source_slug": "chargebee", "source_name": "Chargebee", "target_slug": "hubspot", "target_name": "HubSpot",
        "category": "billing", "summary": "Push Chargebee subscription renewals, upgrades, and cancellations into HubSpot company and deal records on WebhookMatrix.",
        "field_mappings": {"fields": {"customer_email": "content.customer.email"}, "items": [{"sourcePath": "content.customer.email", "targetField": "customer_email", "transformType": "lowercase_trim"}]},
        "sample_payload": {"id": "ev_cb_1", "content": {"customer": {"email": "billing@saas.com"}, "subscription": {"plan_id": "pro-tier", "mrr": 14900}}}, "is_published": True,
    },
    {
        "source_slug": "paddle", "source_name": "Paddle", "target_slug": "postgres", "target_name": "PostgreSQL",
        "category": "billing", "summary": "Capture Paddle billing webhook events into PostgreSQL with deterministic deduplication for SaaS revenue reporting on WebhookMatrix.",
        "field_mappings": {"fields": {"notification_id": "notification_id"}, "items": [{"sourcePath": "notification_id", "targetField": "notification_id", "transformType": "direct_path"}]},
        "sample_payload": {"notification_id": "ntf_pad_1", "event_type": "transaction.completed", "data": {"customer_id": "ctm_9988", "details": {"totals": {"total": "9900"}}}}, "is_published": True,
    },
]


PAIRS_CONFIG = [
    ("stripe", "Stripe", "airtable", "Airtable", "billing"),
    ("stripe", "Stripe", "notion", "Notion", "billing"),
    ("stripe", "Stripe", "hubspot", "HubSpot", "crm"),
    ("stripe", "Stripe", "postgres", "PostgreSQL", "database"),
    ("shopify", "Shopify", "slack", "Slack", "webhook"),
    ("shopify", "Shopify", "airtable", "Airtable", "webhook"),
    ("shopify", "Shopify", "klaviyo", "Klaviyo", "crm"),
    ("shopify", "Shopify", "hubspot", "HubSpot", "crm"),
    ("shopify", "Shopify", "postgres", "PostgreSQL", "database"),
    ("shopify", "Shopify", "discord", "Discord", "webhook"),
    ("hubspot", "HubSpot", "slack", "Slack", "webhook"),
    ("hubspot", "HubSpot", "airtable", "Airtable", "crm"),
    ("hubspot", "HubSpot", "notion", "Notion", "crm"),
    ("hubspot", "HubSpot", "supabase", "Supabase", "database"),
    ("typeform", "Typeform", "airtable", "Airtable", "webhook"),
    ("typeform", "Typeform", "notion", "Notion", "webhook"),
    ("typeform", "Typeform", "hubspot", "HubSpot", "crm"),
    ("typeform", "Typeform", "google-sheets", "Google Sheets", "webhook"),
    ("typeform", "Typeform", "postgres", "PostgreSQL", "database"),
    ("github", "GitHub", "slack", "Slack", "webhook"),
    ("github", "GitHub", "discord", "Discord", "webhook"),
    ("github", "GitHub", "linear", "Linear", "webhook"),
    ("github", "GitHub", "jira", "Jira", "webhook"),
    ("github", "GitHub", "notion", "Notion", "webhook"),
    ("clerk", "Clerk", "supabase", "Supabase", "database"),
    ("clerk", "Clerk", "postgres", "PostgreSQL", "database"),
    ("clerk", "Clerk", "slack", "Slack", "webhook"),
    ("clerk", "Clerk", "hubspot", "HubSpot", "crm"),
    ("auth0", "Auth0", "postgres", "PostgreSQL", "database"),
    ("auth0", "Auth0", "slack", "Slack", "webhook"),
    ("postmark", "Postmark", "slack", "Slack", "webhook"),
    ("postmark", "Postmark", "postgres", "PostgreSQL", "database"),
    ("sendgrid", "SendGrid", "postgres", "PostgreSQL", "database"),
    ("sendgrid", "SendGrid", "slack", "Slack", "webhook"),
    ("twilio", "Twilio", "slack", "Slack", "webhook"),
    ("twilio", "Twilio", "postgres", "PostgreSQL", "database"),
    ("calendly", "Calendly", "slack", "Slack", "webhook"),
    ("calendly", "Calendly", "hubspot", "HubSpot", "crm"),
    ("calendly", "Calendly", "airtable", "Airtable", "webhook"),
    ("calendly", "Calendly", "notion", "Notion", "webhook"),
    ("intercom", "Intercom", "slack", "Slack", "webhook"),
    ("intercom", "Intercom", "postgres", "PostgreSQL", "database"),
    ("linear", "Linear", "slack", "Slack", "webhook"),
    ("chargebee", "Chargebee", "slack", "Slack", "billing"),
    ("paddle", "Paddle", "slack", "Slack", "billing"),
    ("pipedrive", "Pipedrive", "slack", "Slack", "crm"),
    ("pipedrive", "Pipedrive", "postgres", "PostgreSQL", "database"),
    ("salesforce", "Salesforce", "slack", "Slack", "crm"),
    ("salesforce", "Salesforce", "postgres", "PostgreSQL", "database"),
    ("zoho", "Zoho CRM", "slack", "Slack", "crm"),
    ("clickup", "ClickUp", "slack", "Slack", "webhook"),
    ("asana", "Asana", "slack", "Slack", "webhook"),
]


def generate_recipes() -> list[dict[str, Any]]:
    recipes = list(BASE_RECIPES)
    seen = {(r["source_slug"], r["target_slug"]) for r in recipes}

    for src_slug, src_name, tgt_slug, tgt_name, category in PAIRS_CONFIG:
        if (src_slug, tgt_slug) in seen:
            continue
        seen.add((src_slug, tgt_slug))
        recipes.append({
            "source_slug": src_slug,
            "source_name": src_name,
            "target_slug": tgt_slug,
            "target_name": tgt_name,
            "category": category,
            "summary": f"Route real-time {src_name} webhook events into {tgt_name} with automated payload mapping and idempotent retries on WebhookMatrix.",
            "field_mappings": {
                "fields": {"event_id": "id", "event_type": "type", "timestamp": "created_at"},
                "items": [
                    {"sourcePath": "id", "targetField": "event_id", "transformType": "direct_path"},
                    {"sourcePath": "type", "targetField": "event_type", "transformType": "direct_path"},
                ],
            },
            "sample_payload": {
                "id": f"evt_{src_slug}_{tgt_slug}_01",
                "type": f"{src_slug}.event",
                "created_at": "2026-12-15T12:00:00Z",
                "data": {"status": "success"},
            },
            "is_published": True,
        })

    return recipes


CATALOG = generate_recipes()

