# WebhookMatrix — Programmatic Webhook Directory & Transformation Engine

High-throughput, multi-tenant webhook ingestion bridge, programmatic SEO (pSEO) matrix catalog, and guaranteed delivery retry engine.

## Architecture

```
                                  +------------------------------+
                                  | Inbound Webhook Provider     |
                                  | (Stripe, Shopify, HubSpot)   |
                                  +--------------+---------------+
                                                 |
                                     POST /api/v1/webhooks/ingest/{token}
                                                 v
                                  +------------------------------+
                                  | FastAPI Ingestion Router     |
                                  | - Payload size guard (5MB)   |
                                  | - HMAC signature validation  |
                                  | - SHA-256 idempotency key    |
                                  | - Rule-based JSON transform  |
                                  +--------------+---------------+
                                                 |
                                     Atomic UPSERT (SKIP LOCKED)
                                                 v
                                  +------------------------------+
                                  | PostgreSQL (Delivery Queue)  |
                                  | - Partial index retry queue  |
                                  | - Tenant isolation & audit   |
                                  +--------------+---------------+
                                                 |
                                        SELECT ... FOR UPDATE
                                             SKIP LOCKED
                                                 v
                                  +------------------------------+
                                  | Async Delivery Worker        |
                                  | - Bounded concurrency        |
                                  | - Exponential backoff+jitter |
                                  | - Stale processing recovery  |
                                  | - X-Webhook-Signature signing|
                                  +--------------+---------------+
                                                 |
                                          POST Target URL
                                                 v
                                  +------------------------------+
                                  | Target Destination           |
                                  | (Airtable, Slack, CRM, DB)   |
                                  +------------------------------+
```

## Directory Structure

```
webhook-bridge-engine/
├── models/
│   ├── __init__.py
│   └── integrations.py              # SQLAlchemy 2.0 models (Recipe, Endpoint, DeliveryLog)
├── services/
│   ├── __init__.py
│   └── webhook_transformer.py       # Nested dict/list path extraction, casting & transforms
├── routers/
│   ├── __init__.py
│   └── webhooks.py                  # FastAPI webhook ingestion with atomic deduplication
├── workers/
│   ├── __init__.py
│   └── webhook_delivery_worker.py   # Concurrency-limited background retry worker with jitter
├── tests/
│   ├── __init__.py
│   └── test_webhooks.py             # Pytest suite (dedup, HMAC, backoff jitter, exhaustion)
├── web/
│   └── app/
│       └── integrations/
│           └── [slug]/
│               └── page.tsx         # Next.js 15 App Router programmatic SEO page
├── main.py                          # FastAPI application entrypoint
├── requirements.txt                 # Backend Python dependencies
└── README.md
```

## Running Tests

```bash
cd webhook-bridge-engine
pytest tests/ -v
```
