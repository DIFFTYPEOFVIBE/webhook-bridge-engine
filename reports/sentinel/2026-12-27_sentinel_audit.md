# WebhookMatrix Site Sentinel Audit — 2026-12-27
- **Target:** `https://webhookmatrix.com`
- **Health Score:** `100.0%` (21/21 endpoints healthy)
- **Average Latency:** `178.3 ms`

| Route | Type | Status | Latency | Schema | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/` | Core | ✅ 200 | 98.3ms | No | Homepage & HMAC Playground |
| `/integrations` | pSEO | ✅ 200 | 124.8ms | No | 60 B2B Integration Recipes Index |
| `/integrations/stripe-to-slack` | pSEO | ✅ 200 | 88.6ms | No | Stripe to Slack Base Recipe |
| `/integrations/stripe-to-slack/germany` | pSEO | ✅ 200 | 95.2ms | No | Germany Localized Variant (PIX/SEPA) |
| `/integrations/stripe-to-slack/brazil` | pSEO | ✅ 200 | 177.7ms | No | Brazil Localized Variant (LGPD) |
| `/regions` | Hub | ✅ 200 | 114.4ms | No | 50 Sovereign Country Ingress Hubs |
| `/regions/germany` | Hub | ✅ 200 | 111.0ms | No | Germany Data Sovereignty & BaFin Ingress |
| `/regions/brazil` | Hub | ✅ 200 | 88.1ms | No | Brazil Central Bank PIX Ingress Hub |
| `/regions/japan` | Hub | ✅ 200 | 148.6ms | No | Japan APPI & JCB Ingress Hub |
| `/webhooks` | Pillar | ✅ 200 | 132.0ms | No | Webhook Architecture Pillar Directory |
| `/webhooks/stripe` | Pillar | ✅ 200 | 110.2ms | No | Stripe Webhook Architecture Teardown |
| `/webhooks/shopify` | Pillar | ✅ 200 | 76.7ms | No | Shopify 5-Sec Timeout & Ingress Teardown |
| `/errors` | Diagnostic | ✅ 200 | 78.7ms | No | Diagnostic Matrix & Root Causes |
| `/errors/stripe-signature-verification-failed` | Diagnostic | ✅ 200 | 116.0ms | No | Stripe Signature Failure Guide |
| `/errors/shopify-hmac-sha256-invalid` | Diagnostic | ✅ 200 | 184.0ms | No | Shopify HMAC Base64 Guide |
| `/tools/hmac-validator` | Tool | ✅ 200 | 52.0ms | No | Live In-Browser WebCrypto Validator |
| `/pricing` | Commercial | ✅ 200 | 40.9ms | No | Stripe Self-Serve Pricing & Checkout |
| `/dashboard/financials` | Internal | ✅ 200 | 1719.9ms | No | Automated GAAP P&L / Balance Sheet |
| `/sitemap.xml` | Technical | ✅ 200 | 39.1ms | Yes | 3,124 URL Dynamic XML Sitemap |
| `/feed.xml` | Technical | ✅ 200 | 117.1ms | Yes | Instant Fast-Path RSS/Atom Syndication Feed |
| `/robots.txt` | Technical | ✅ 200 | 30.6ms | No | Robots Directives & Crawler Allow-List |
