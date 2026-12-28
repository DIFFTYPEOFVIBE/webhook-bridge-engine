import { DeveloperLead } from "./emailAutomation";

export interface InboundInquiry {
  fromEmail: string;
  fromName?: string;
  subject: string;
  body: string;
  lead?: DeveloperLead | null;
}

export interface OfficerResponse {
  html: string;
  text: string;
  source: "ai" | "deterministic_fallback";
}

const FOUNDER_SIGNATURE_HTML = `
<div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 13px; color: #475569; line-height: 1.5;">
  <strong>Onzie B</strong><br>
  Founder &amp; Principal Infrastructure Architect<br>
  <strong>WebhookMatrix</strong> &bull; Barnes Enterprises LLC<br>
  <a href="https://webhookmatrix.com" style="color: #4f46e5; text-decoration: none;">webhookmatrix.com</a> &bull; <a href="https://webhookmatrix.com/legal" style="color: #64748b; text-decoration: none;">Trust &amp; Security Center</a>
</div>
`;

const FOUNDER_SIGNATURE_TEXT = `
--
Onzie B
Founder & Principal Infrastructure Architect
WebhookMatrix • Barnes Enterprises LLC
https://webhookmatrix.com
`;

export function formatExecutiveHtml(plainText: string): string {
  const paragraphs = plainText
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="margin: 0 0 14px 0; font-size: 14px; line-height: 1.6; color: #1e293b;">${p.replace(/\n/g, "<br>")}</p>`)
    .join("");

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #ffffff; margin: 0; padding: 16px; color: #1e293b;">
  <div style="max-width: 600px; margin: 0;">
    ${paragraphs}
    ${FOUNDER_SIGNATURE_HTML}
  </div>
</body>
</html>`;
}

export function evaluateDeterministicRules(inquiry: InboundInquiry): string {
  const q = inquiry.body.toLowerCase();
  const name = inquiry.lead?.name || (inquiry.fromName ? inquiry.fromName.split(" ")[0] : "");
  const greeting = name ? `Hi ${name},` : "Hello,";

  if (q.includes("hmac") || q.includes("signature") || q.includes("verify") || q.includes("secret")) {
    return `${greeting}

Thanks for reaching out about signature validation.

WebhookMatrix verifies HMAC-SHA256 signatures directly against the raw incoming byte stream before any JSON body parsing or middleware modification occurs. This prevents payload corruption caused by automated field reordering or whitespace stripping.

You can test this live with our in-browser WebCrypto tool:
https://webhookmatrix.com/tools/hmac-validator

Let me know if you need an example validation snippet in Python, TypeScript, or Go.`;
  }

  if (q.includes("retry") || q.includes("backoff") || q.includes("jitter") || q.includes("rate limit") || q.includes("429")) {
    return `${greeting}

Thanks for your question regarding our delivery retry policy.

When your destination server returns an HTTP 429, 500, 502, 503, or 504, our async worker schedules the message for exponential backoff retries with randomized decorrelated jitter (0.75x–1.25x) across 6 attempts (30s to 1800s).

If all 6 attempts exhaust, the webhook is moved to dead-letter state in PostgreSQL, and an automated alert is dispatched so no payload is ever silently dropped.`;
  }

  if (q.includes("pricing") || q.includes("cost") || q.includes("plan") || q.includes("quota") || q.includes("enterprise") || q.includes("sla")) {
    return `${greeting}

Thanks for inquiring about our pricing and enterprise tiers.

Our standard tiers are:
1. Developer Free: 10,000 monthly deliveries ($0/mo).
2. Pro Growth: 500,000 monthly deliveries, 25 endpoints ($49/mo).
3. Enterprise Sovereign: 5,000,000 monthly deliveries, unlimited endpoints, 99.99% sovereign SLA ($199/mo).

We also offer enterprise DPAs (GDPR Article 28 with SCCs) and dedicated egress IP whitelisting.`;
  }

  return `${greeting}

Thanks for your note regarding WebhookMatrix.

I have received your message and am reviewing the details of your integration setup. We engineered WebhookMatrix specifically to provide high-throughput, guaranteed delivery with sub-15ms ingress and zero permanent payload storage.

Could you share which inbound providers (e.g., Stripe, Shopify) you are bridging?`;
}


export async function generateAutonomousResponse(inquiry: InboundInquiry): Promise<OfficerResponse> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (apiKey) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);

      const promptContext = `
You are Onzie B, Founder & Lead Infrastructure Architect of WebhookMatrix (operated by Barnes Enterprises LLC).
You are responding to a developer or engineering team regarding WebhookMatrix (webhookmatrix.com).
WebhookMatrix is a high-throughput, multi-tenant webhook ingestion bridge, programmatic SEO matrix catalog, and guaranteed delivery retry engine.

Core System Invariants:
- <15ms Ingress Acknowledgment (HTTP 202)
- Zero permanent payload storage (transient PostgreSQL queueing for reliable delivery only)
- Atomic PostgreSQL FOR UPDATE SKIP LOCKED worker claims
- Exponential backoff with randomized jitter (0.75x–1.25x) over 6 attempts
- In-browser WebCrypto HMAC-SHA256 playground (/tools/hmac-validator)
- 60+ pre-configured B2B integration recipes (/directory)
- Developer Free ($0/mo, 10k), Pro Growth ($49/mo, 500k), Enterprise Sovereign ($199/mo, 5M, 99.99% SLA)

Developer Context:
- Email: ${inquiry.fromEmail}
- Name: ${inquiry.lead?.name || "Developer"}
- Company: ${inquiry.lead?.company || "Not specified"}
- Monthly Events: ${inquiry.lead?.monthly_events || 10000}
- Use Case: ${inquiry.lead?.use_case || "API Integration"}

User Inquiry:
Subject: ${inquiry.subject}
Message:
${inquiry.body}

Instructions:
1. Write a direct, authoritative, highly knowledgeable technical reply as Onzie B.
2. Be helpful, concise, and mathematically/architecturally accurate.
3. Suggest concrete next steps (e.g. testing the HMAC playground, trying a recipe, or upgrading quota).
4. Do not include your signature inside the reply text (it will be appended automatically).
`;

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: promptContext }],
          temperature: 0.3,
          max_tokens: 500,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        const textContent = data.choices?.[0]?.message?.content?.trim();
        if (textContent) {
          const fullText = textContent + "\n" + FOUNDER_SIGNATURE_TEXT;
          const fullHtml = formatExecutiveHtml(textContent);
          return { html: fullHtml, text: fullText, source: "ai" };
        }
      }
    } catch (err: any) {
      console.warn("Autonomous AI responder error / timeout, falling back to deterministic rules:", err.message);
    }
  }

  // Fallback engine
  const fallbackText = evaluateDeterministicRules(inquiry);
  const fullText = fallbackText + "\n" + FOUNDER_SIGNATURE_TEXT;
  const fullHtml = formatExecutiveHtml(fallbackText);
  return { html: fullHtml, text: fullText, source: "deterministic_fallback" };
}

