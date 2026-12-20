# WebhookMatrix Site Sentinel Audit — 2026-12-20
- **Target:** `https://webhookmatrix.com`
- **Health Score:** `100.0%` (21/21 endpoints healthy)
- **Average Latency:** `172.3 ms`

| Route | Type | Status | Latency | Schema | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/` | Core | ✅ 200 | 140.2ms | No | Homepage & HMAC Playground |
| `/integrations` | pSEO | ✅ 200 | 84.3ms | No | 60 B2B Integration Recipes Index |
| `/integrations/stripe-to-slack` | pSEO | ✅ 200 | 152.1ms | No | Stripe to Slack Base Recipe |
| `/integrations/stripe-to-slack/germany` | pSEO | ✅ 200 | 127.1ms | No | Germany Localized Variant (PIX/SEPA) |
| `/integrations/stripe-to-slack/brazil` | pSEO | ✅ 200 | 123.0ms | No | Brazil Localized Variant (LGPD) |
| `/regions` | Hub | ✅ 200 | 129.4ms | No | 50 Sovereign Country Ingress Hubs |
| `/regions/germany` | Hub | ✅ 200 | 144.5ms | No | Germany Data Sovereignty & BaFin Ingress |
| `/regions/brazil` | Hub | ✅ 200 | 108.7ms | No | Brazil Central Bank PIX Ingress Hub |
| `/regions/japan` | Hub | ✅ 200 | 145.4ms | No | Japan APPI & JCB Ingress Hub |
| `/webhooks` | Pillar | ✅ 200 | 87.8ms | No | Webhook Architecture Pillar Directory |
| `/webhooks/stripe` | Pillar | ✅ 200 | 128.3ms | No | Stripe Webhook Architecture Teardown |
| `/webhooks/shopify` | Pillar | ✅ 200 | 91.3ms | No | Shopify 5-Sec Timeout & Ingress Teardown |
| `/errors` | Diagnostic | ✅ 200 | 132.6ms | No | Diagnostic Matrix & Root Causes |
| `/errors/stripe-signature-verification-failed` | Diagnostic | ✅ 200 | 76.4ms | No | Stripe Signature Failure Guide |
| `/errors/shopify-hmac-sha256-invalid` | Diagnostic | ✅ 200 | 136.9ms | No | Shopify HMAC Base64 Guide |
| `/tools/hmac-validator` | Tool | ✅ 200 | 72.6ms | No | Live In-Browser WebCrypto Validator |
| `/pricing` | Commercial | ✅ 200 | 74.5ms | No | Stripe Self-Serve Pricing & Checkout |
| `/dashboard/financials` | Internal | ✅ 200 | 1267.5ms | No | Automated GAAP P&L / Balance Sheet |
| `/sitemap.xml` | Technical | ✅ 200 | 173.5ms | Yes | 3,124 URL Dynamic XML Sitemap |
| `/feed.xml` | Technical | ✅ 200 | 94.8ms | Yes | Instant Fast-Path RSS/Atom Syndication Feed |
| `/robots.txt` | Technical | ✅ 200 | 128.3ms | No | Robots Directives & Crawler Allow-List |
