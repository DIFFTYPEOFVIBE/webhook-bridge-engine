import { NextResponse } from "next/server";
import { REGIONS_CATALOG } from "@/lib/regions";
import { PROVIDER_PILLARS } from "@/lib/providers_data";
import { ERROR_GUIDES } from "@/lib/errors_data";

export const revalidate = 3600;

export async function GET() {
  const regionsSummary = Object.values(REGIONS_CATALOG)
    .map((r) => `- ${r.name} (${r.flag}): ${r.complianceTitle}, Rails: ${r.localRails.join(", ")}`)
    .join("\n");

  const errorsSummary = Object.values(ERROR_GUIDES)
    .map((e) => `### ${e.title}\n- Code: ${e.errorCode}\n- Root Cause: ${e.rootCause}\n- Fix: https://webhookmatrix.com/errors/${e.slug}\n`)
    .join("\n");

  const content = `# WebhookMatrix Full Technical Reference & Architecture Manual

## Entity & Platform Identification
- Platform Name: WebhookMatrix
- Legal Entity: Barnes Enterprises LLC
- URL: https://webhookmatrix.com
- Domain Category: B2B Developer Tools, Webhook Reliability Infrastructure, API Gateways

## Architecture Overview
WebhookMatrix operates as a reverse-proxy and guaranteed delivery buffer for HTTP webhooks:
1. **Ingress Layer**: Accepts inbound POST requests from providers (Stripe, Shopify, GitHub, etc.), verifies HMAC signatures at the edge, persists the raw body to PostgreSQL queue, and returns HTTP 202 Accepted within 15 milliseconds.
2. **Persistence Queue**: PostgreSQL storage with status flags ('pending', 'processing', 'delivered', 'failed'). Workers claim deliveries with \`SELECT ... FOR UPDATE SKIP LOCKED\` to prevent concurrency collisions.
3. **Delivery Worker**: Dispatches events to customer destination endpoints with timeout controls (15s default), following capped exponential backoff with randomized jitter.
4. **Dead-Letter Storage & SLA Alerting**: Sustained failures are buffered into dead-letter storage and notify developers via Slack or Discord webhooks.

## Common Webhook Error Diagnostic Teardowns
${errorsSummary}

## Sovereign Regional Ingress Hubs (50 Countries)
WebhookMatrix routes webhooks through domestic egress proxies to satisfy localized data sovereignty laws:
${regionsSummary}

## Pricing & Commercial Plans
- Free: $0/mo (10,000 deliveries/mo, 2 endpoints)
- Pro: $49/mo (500,000 deliveries/mo, 25 endpoints, priority retries)
- Enterprise: $199/mo (5,000,000 deliveries/mo, unlimited endpoints, custom SLA, dedicated IPs)
Checkout Link: https://webhookmatrix.com/pricing
`;

  return new NextResponse(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
