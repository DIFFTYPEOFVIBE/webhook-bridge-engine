export interface CompetitorComparison {
  slug: string;
  competitorName: string;
  title: string;
  tagline: string;
  summary: string;
  pricingComparison: {
    webhookmatrix: string;
    competitor: string;
  };
  matrix: {
    feature: string;
    webhookmatrix: string;
    competitor: string;
  }[];
  keyDifferentiators: string[];
  faqs: { question: string; answer: string }[];
}

export const COMPARISONS: Record<string, CompetitorComparison> = {
  "webhookmatrix-vs-svix": {
    slug: "webhookmatrix-vs-svix",
    competitorName: "Svix",
    title: "WebhookMatrix vs Svix: Feature & Pricing Comparison",
    tagline: "High-volume B2B webhook delivery without usage-tier lock-in or proprietary protocol overhead.",
    summary: "While Svix provides an embedded webhook service, WebhookMatrix focuses on zero-loss reverse-proxy ingress, 50 sovereign regional compliance proxies, and transparent flat-rate pricing.",
    pricingComparison: {
      webhookmatrix: "$49/mo for 500k events ($199/mo for 5M events)",
      competitor: "$250/mo+ base with high per-event overage charges",
    },
    matrix: [
      { feature: "Immediate HTTP 202 Ingress", webhookmatrix: "Yes (<15ms)", competitor: "Yes" },
      { feature: "50 Sovereign Domestic Rails (PIX, SEPA, ACH)", webhookmatrix: "Included natively", competitor: "Multi-region enterprise only" },
      { feature: "Client-Side HMAC WebCrypto Validator", webhookmatrix: "Free & Built-in", competitor: "CLI / Docs only" },
      { feature: "Event Quota at $49/mo", webhookmatrix: "500,000 events", competitor: "Limited / Pay-as-you-go" },
      { feature: "PostgreSQL SKIP LOCKED Queueing", webhookmatrix: "Native open architecture", competitor: "Closed proprietary SaaS" },
    ],
    keyDifferentiators: [
      "No vendor lock-in: Operates as a transparent reverse-proxy forwarding directly to standard HTTP webhooks.",
      "Sovereign data residency: Domestic proxies keep event payloads within EU, Brazil, and Asian borders.",
      "Predictable billing: Generous 500k and 5M monthly tiers with no surprise surge charges.",
    ],
    faqs: [
      { question: "Can I migrate from Svix to WebhookMatrix without code changes?", answer: "Yes. Simply update your inbound webhook receiver URL to WebhookMatrix's ingress endpoint." },
      { question: "How does WebhookMatrix handle Svix signatures?", answer: "WebhookMatrix natively validates the 'svix-signature' header using base64 secret decoding." },
    ],
  },
  "webhookmatrix-vs-hookdeck": {
    slug: "webhookmatrix-vs-hookdeck",
    competitorName: "Hookdeck",
    title: "WebhookMatrix vs Hookdeck: Modern Webhook Ingress Compared",
    tagline: "Predictable flat-rate webhook queuing, 90-day payload retention, and domestic sovereign egress.",
    summary: "Both platforms eliminate webhook timeouts. WebhookMatrix distinguishes itself through domestic sovereign data routing in 50 countries and generous pricing tiers.",
    pricingComparison: {
      webhookmatrix: "500,000 events at $49/mo",
      competitor: "Tiered usage pricing scaling with volume",
    },
    matrix: [
      { feature: "Decoupled Queue Ingress", webhookmatrix: "Yes (HTTP 202)", competitor: "Yes" },
      { feature: "Free In-Browser HMAC Debugger", webhookmatrix: "Yes (Web Crypto API)", competitor: "No" },
      { feature: "Sovereign Ingress Hubs", webhookmatrix: "50 Countries", competitor: "US / EU only" },
      { feature: "Priority Exponential Backoff", webhookmatrix: "Yes (with 0.75-1.25x Jitter)", competitor: "Yes" },
    ],
    keyDifferentiators: [
      "10x higher event capacity on entry tiers.",
      "Integrated regional compliance matrices for PIX, PromptPay, and SEPA rails.",
    ],
    faqs: [
      { question: "Why choose WebhookMatrix over Hookdeck?", answer: "WebhookMatrix provides significantly higher volume allowances per dollar and native data residency support across 50 sovereign jurisdictions." },
    ],
  },
};
