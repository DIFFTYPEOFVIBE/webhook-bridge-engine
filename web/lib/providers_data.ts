export interface ProviderPillar {
  slug: string;
  name: string;
  tagline: string;
  signatureHeader: string;
  signatureAlgorithm: string;
  timeoutSeconds: number;
  retryWindowHours: number;
  maxAttempts: number;
  endpointDisablePolicy: string;
  architectureOverview: string;
  keyVulnerabilities: string[];
  recommendedRecipes: { slug: string; name: string }[];
  faqs: { question: string; answer: string }[];
}

export const PROVIDER_PILLARS: Record<string, ProviderPillar> = {
  stripe: {
    slug: "stripe",
    name: "Stripe",
    tagline: "Guaranteed Ingress, HMAC Anti-Replay, and 72-Hour Retries for Stripe Webhooks",
    signatureHeader: "Stripe-Signature",
    signatureAlgorithm: "HMAC-SHA256 over timestamp.payload",
    timeoutSeconds: 16,
    retryWindowHours: 72,
    maxAttempts: 15,
    endpointDisablePolicy: "Stripe auto-disables endpoints that fail continuously for several days.",
    architectureOverview: "Stripe expects an HTTP 2xx response within 16 seconds. If downstream processing fails, Stripe retries over 72 hours before dropping the event.",
    keyVulnerabilities: [
      "JSON Body Deserialization: Parsing request bodies before HMAC verification corrupts raw byte order.",
      "Timestamp Drift: Stripe signatures include a Unix timestamp. Clocks drifting by >300s fail validation.",
      "Synchronous Workflows: Generating PDFs or syncing CRMs synchronously blocks the 16s response window.",
    ],
    recommendedRecipes: [
      { slug: "stripe-to-slack", name: "Stripe to Slack (Payment Alerts)" },
      { slug: "stripe-to-postgres", name: "Stripe to PostgreSQL (Billing Ledger)" },
      { slug: "stripe-to-notion", name: "Stripe to Notion" },
      { slug: "stripe-to-hubspot", name: "Stripe to HubSpot" },
    ],
    faqs: [
      { question: "How long does Stripe retry failed webhooks?", answer: "Stripe retries failed deliveries over 72 hours with exponential backoff." },
      { question: "Why does Stripe disable webhook endpoints?", answer: "Stripe auto-disables endpoints failing continuously for multiple days." },
    ],
  },
  shopify: {
    slug: "shopify",
    name: "Shopify",
    tagline: "High-Throughput Order Ingestion, Base64 HMAC Verification, and Flash-Sale Resilience",
    signatureHeader: "X-Shopify-Hmac-Sha256",
    signatureAlgorithm: "Base64 HMAC-SHA256 over raw UTF-8 body",
    timeoutSeconds: 5,
    retryWindowHours: 48,
    maxAttempts: 19,
    endpointDisablePolicy: "Shopify deletes the webhook subscription after 19 consecutive failed attempts.",
    architectureOverview: "Shopify enforces a strict 5-second response limit. Unbuffered endpoints fail during high-volume sales bursts.",
    keyVulnerabilities: [
      "Strict 5-Second Timeout: Heavy sync tasks run inside the handler trigger fatal 504 timeouts.",
      "Base64 Digest Format: Shopify encodes its SHA256 digest into Base64; comparing raw hex digests causes false rejection.",
      "Automatic Deletion: After 19 failed retry attempts, Shopify permanently unregisters the webhook.",
    ],
    recommendedRecipes: [
      { slug: "shopify-to-google-sheets", name: "Shopify to Sheets (Live Orders)" },
      { slug: "shopify-to-airtable", name: "Shopify to Airtable" },
      { slug: "shopify-to-slack", name: "Shopify to Slack" },
      { slug: "shopify-to-postgres", name: "Shopify to PostgreSQL" },
    ],
    faqs: [
      { question: "What is Shopify's webhook timeout limit?", answer: "Shopify requires an HTTP response within 5 seconds before terminating the connection." },
      { question: "How many times does Shopify retry webhooks?", answer: "Shopify retries deliveries 19 times over 48 hours before auto-deleting the webhook." },
    ],
  },
  github: {
    slug: "github",
    name: "GitHub",
    tagline: "Cryptographic X-Hub-Signature Ingestion, CI/CD Buffering, and Audit Retention",
    signatureHeader: "X-Hub-Signature-256",
    signatureAlgorithm: "HMAC-SHA256 formatted as sha256=HEX",
    timeoutSeconds: 10,
    retryWindowHours: 24,
    maxAttempts: 5,
    endpointDisablePolicy: "GitHub displays red delivery error badges in repository settings.",
    architectureOverview: "GitHub webhooks stream repository pushes and releases with cryptographic SHA-256 headers.",
    keyVulnerabilities: [
      "Prefix Stripping: GitHub headers format digests with 'sha256='. Validating without stripping or prepending breaks verification.",
      "CI/CD Pipeline Flooding: Simultaneous commits trigger parallel bursts that overload internal CI runners.",
    ],
    recommendedRecipes: [
      { slug: "github-to-notion", name: "GitHub to Notion (Release Notes)" },
      { slug: "github-to-slack", name: "GitHub to Slack (Commit Alerts)" },
      { slug: "github-to-linear", name: "GitHub to Linear" },
      { slug: "github-to-postgres", name: "GitHub to PostgreSQL" },
    ],
    faqs: [
      { question: "How do I verify GitHub's X-Hub-Signature-256 header?", answer: "Compute HMAC-SHA256 over raw request bytes using your secret, prepend 'sha256=', and compare using constant-time comparison." },
    ],
  },
  clerk: {
    slug: "clerk",
    name: "Clerk",
    tagline: "Svix Anti-Replay Ingress, Base64 Secret Normalization, and Zero-Loss User Sync",
    signatureHeader: "svix-signature",
    signatureAlgorithm: "Base64 HMAC-SHA256 over msg_id.timestamp.payload",
    timeoutSeconds: 15,
    retryWindowHours: 24,
    maxAttempts: 10,
    endpointDisablePolicy: "Svix/Clerk pauses endpoints after sustained failure thresholds.",
    architectureOverview: "Clerk streams auth events via Svix infrastructure, combining svix-id, svix-timestamp, and payload into signed messages.",
    keyVulnerabilities: [
      "Secret Base64 Decoding: Clerk signing secrets begin with 'whsec_'. The trailing string must be base64-decoded into binary bytes before HMAC import.",
      "Multi-Signature Headers: Svix headers may include multiple space-delimited signatures during key rotation.",
    ],
    recommendedRecipes: [
      { slug: "clerk-to-supabase", name: "Clerk to Supabase (User Sync)" },
      { slug: "clerk-to-slack", name: "Clerk to Slack" },
      { slug: "clerk-to-postgres", name: "Clerk to PostgreSQL" },
      { slug: "clerk-to-hubspot", name: "Clerk to HubSpot" },
    ],
    faqs: [
      { question: "Why do Clerk webhook secrets start with whsec_?", answer: "Clerk uses Svix for webhook delivery. 'whsec_' is a human-readable prefix; the remainder is a base64-encoded secret key." },
    ],
  },
};
