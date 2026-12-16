# WebhookMatrix Site Sentinel Audit — 2026-12-16
- **Target:** `https://webhookmatrix.com`
- **Health Score:** `100.0%` (21/21 endpoints healthy)
- **Average Latency:** `168.1 ms`

| Route | Type | Status | Latency | Schema | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/` | Core | ✅ 200 | 131.8ms | No | Homepage & HMAC Playground |
| `/integrations` | pSEO | ✅ 200 | 169.2ms | No | 60 B2B Integration Recipes Index |
| `/integrations/stripe-to-slack` | pSEO | ✅ 200 | 158.8ms | No | Stripe to Slack Base Recipe |
| `/integrations/stripe-to-slack/germany` | pSEO | ✅ 200 | 147.5ms | No | Germany Localized Variant (PIX/SEPA) |
| `/integrations/stripe-to-slack/brazil` | pSEO | ✅ 200 | 119.2ms | No | Brazil Localized Variant (LGPD) |
| `/regions` | Hub | ✅ 200 | 152.9ms | No | 50 Sovereign Country Ingress Hubs |
| `/regions/germany` | Hub | ✅ 200 | 117.9ms | No | Germany Data Sovereignty & BaFin Ingress |
| `/regions/brazil` | Hub | ✅ 200 | 104.3ms | No | Brazil Central Bank PIX Ingress Hub |
| `/regions/japan` | Hub | ✅ 200 | 100.7ms | No | Japan APPI & JCB Ingress Hub |
| `/webhooks` | Pillar | ✅ 200 | 137.9ms | No | Webhook Architecture Pillar Directory |
| `/webhooks/stripe` | Pillar | ✅ 200 | 125.0ms | No | Stripe Webhook Architecture Teardown |
| `/webhooks/shopify` | Pillar | ✅ 200 | 122.7ms | No | Shopify 5-Sec Timeout & Ingress Teardown |
| `/errors` | Diagnostic | ✅ 200 | 105.9ms | No | Diagnostic Matrix & Root Causes |
| `/errors/stripe-signature-verification-failed` | Diagnostic | ✅ 200 | 127.0ms | No | Stripe Signature Failure Guide |
| `/errors/shopify-hmac-sha256-invalid` | Diagnostic | ✅ 200 | 107.6ms | No | Shopify HMAC Base64 Guide |
| `/tools/hmac-validator` | Tool | ✅ 200 | 163.0ms | No | Live In-Browser WebCrypto Validator |
| `/pricing` | Commercial | ✅ 200 | 134.8ms | No | Stripe Self-Serve Pricing & Checkout |
| `/dashboard/financials` | Internal | ✅ 200 | 920.1ms | No | Automated GAAP P&L / Balance Sheet |
| `/sitemap.xml` | Technical | ✅ 200 | 197.6ms | Yes | 3,124 URL Dynamic XML Sitemap |
| `/feed.xml` | Technical | ✅ 200 | 133.0ms | Yes | Instant Fast-Path RSS/Atom Syndication Feed |
| `/robots.txt` | Technical | ✅ 200 | 53.6ms | No | Robots Directives & Crawler Allow-List |
