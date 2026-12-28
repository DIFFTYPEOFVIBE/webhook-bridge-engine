import { NextResponse } from "next/server";

export const revalidate = 3600;

export async function GET() {
  const content = `# WebhookMatrix
> Enterprise-grade webhook ingestion bridge, programmatic retry engine, and 3,124 sovereign B2B SaaS integration blueprints.

## Overview
WebhookMatrix (https://webhookmatrix.com) is a high-throughput, multi-tenant webhook reliability platform that guarantees zero-drop webhook delivery for mission-critical B2B applications. It provides immediate HTTP 202 ingress acknowledgment (<15ms), decoupled PostgreSQL worker queues using FOR UPDATE SKIP LOCKED, domestic regional routing across 50 countries, and automated HMAC signature verification for Stripe, Shopify, GitHub, Clerk, and Svix.

## Core Capabilities
- **Guaranteed Ingress**: Decoupled HTTP 202 acknowledgment with immediate queue persistence preventing 504 Gateway Timeouts.
- **Adaptive Retries**: Capped exponential backoff with randomized jitter (0.75x–1.25x) protecting downstream APIs from HTTP 429 rate limits.
- **HMAC Signature Security**: Browser-based and edge cryptographic validation for Stripe-Signature, X-Shopify-Hmac-Sha256, and X-Hub-Signature-256.
- **Regional Data Sovereignty**: 50 sovereign ingress hubs complying with GDPR (Germany/EU), LGPD (Brazil), APPI (Japan), POPIA (South Africa), and PDPA (Singapore).
- **Dead-Letter Recovery**: Granular inspection, replay, and automated alerting via Slack.

## Pricing & Commercial Plans
- **Free Plan**: 10,000 webhook events/month, 2 endpoints, 72-hour retention, standard retries. Cost: $0/month.
- **Pro Plan**: 500,000 webhook events/month, 25 endpoints, 14-day retention, priority retries, SLA alerts. Cost: $49/month.
- **Enterprise Plan**: 5,000,000 webhook events/month, unlimited endpoints, 90-day retention, 99.99% uptime SLA, dedicated egress IPs, custom sovereign routing. Cost: $199/month.
- Upgrades available via self-serve Stripe checkout at https://webhookmatrix.com/pricing.

## Key Links & Resources
- Homepage & HMAC Playground: https://webhookmatrix.com/
- Free In-Browser HMAC Validator: https://webhookmatrix.com/tools/hmac-validator
- B2B Integration Recipes: https://webhookmatrix.com/integrations
- Sovereign Country Hubs: https://webhookmatrix.com/regions
- Architectural Pillars: https://webhookmatrix.com/webhooks
- Error Diagnostic Guides: https://webhookmatrix.com/errors
- Full XML Sitemap: https://webhookmatrix.com/sitemap.xml
- RSS / Syndication Feed: https://webhookmatrix.com/feed.xml
- Legal & Compliance Trust Center: https://webhookmatrix.com/legal
- Master Terms of Service: https://webhookmatrix.com/terms
- Privacy Policy (GDPR / CCPA): https://webhookmatrix.com/privacy
- Data Processing Addendum (GDPR Art. 28): https://webhookmatrix.com/dpa
- Service Level Agreement (99.99% Enterprise): https://webhookmatrix.com/sla
- Security Controls & Cryptographic Architecture: https://webhookmatrix.com/security
- Full Documentation: https://webhookmatrix.com/llms-full.txt
`;

  return new NextResponse(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
