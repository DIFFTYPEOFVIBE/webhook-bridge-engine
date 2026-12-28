import { Pool } from "pg";
import crypto from "crypto";

export interface DeveloperLead {
  id: string;
  email: string;
  name?: string | null;
  company?: string | null;
  source: string;
  monthly_events: number;
  use_case?: string | null;
  status: "new" | "nurtured_24h" | "nurtured_72h" | "engaged" | "unsubscribed" | "bounced";
  thread_message_id?: string | null;
  last_message_id?: string | null;
  last_contacted_at: Date;
  created_at: Date;
  updated_at: Date;
  metadata?: Record<string, any>;
}

export const RESEND_API_URL = "https://api.resend.com/emails";
export const DEFAULT_FROM = process.env.RESEND_FROM_EMAIL || "WebhookMatrix <system@webhookmatrix.com>";
export const DEFAULT_REPLY_TO = process.env.RESEND_REPLY_TO || "onzieb@gmail.com";
export const SITE_URL = process.env.SITE_URL || "https://webhookmatrix.com";

export function getDbPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }
  return new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
    max: 5,
  });
}

export async function ensureLeadsTable(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS developer_leads (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email VARCHAR(320) NOT NULL UNIQUE,
      name VARCHAR(255) NULL,
      company VARCHAR(255) NULL,
      source VARCHAR(128) NOT NULL DEFAULT 'web_calculator',
      monthly_events INTEGER NOT NULL DEFAULT 10000,
      use_case VARCHAR(255) NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'new',
      thread_message_id VARCHAR(255) NULL,
      last_message_id VARCHAR(255) NULL,
      last_contacted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb
    );
    CREATE INDEX IF NOT EXISTS ix_developer_leads_status_contacted 
      ON developer_leads(status, last_contacted_at);
  `);
}

export function generateRfcMessageId(domain = "webhookmatrix.com"): string {
  const random = crypto.randomBytes(8).toString("hex");
  const timestamp = Date.now();
  return `<wm_${timestamp}_${random}@${domain}>`;
}

export function buildRfcHeaders(lead: {
  id: string;
  email: string;
  thread_message_id?: string | null;
  last_message_id?: string | null;
}, isFollowup = false): {
  messageId: string;
  headers: Record<string, string>;
} {
  const currentMessageId = generateRfcMessageId();
  const rootId = lead.thread_message_id || currentMessageId;

  const headers: Record<string, string> = {
    "Message-ID": currentMessageId,
    "X-Entity-Ref-ID": lead.id,
    "List-Unsubscribe": `<${SITE_URL}/api/unsubscribe?email=${encodeURIComponent(lead.email)}>, <mailto:unsubscribe@webhookmatrix.com?subject=unsubscribe>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };

  if (isFollowup && lead.thread_message_id) {
    headers["In-Reply-To"] = lead.last_message_id || lead.thread_message_id;
    headers["References"] = lead.thread_message_id;
  }

  return { messageId: currentMessageId, headers };
}

export async function dispatchResendEmail(params: {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
  replyTo?: string;
  from?: string;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.log(`[Resend DRY-RUN] To: ${params.to} | Subject: "${params.subject}"`);
    return { success: true, id: "dry_run_no_key" };
  }

  const payload: Record<string, any> = {
    from: params.from || DEFAULT_FROM,
    to: Array.isArray(params.to) ? params.to : [params.to],
    subject: params.subject,
    html: params.html,
    text: params.text,
    reply_to: params.replyTo || DEFAULT_REPLY_TO,
  };

  if (params.headers) {
    payload.headers = params.headers;
  }

  try {
    const res = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "User-Agent": "WebhookMatrix-Automation/1.0",
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const data = await res.json();
      return { success: true, id: data.id };
    } else {
      const errorText = await res.text();
      return { success: false, error: `Resend error ${res.status}: ${errorText}` };
    }
  } catch (err: any) {
    return { success: false, error: err.message || "Network request failed" };
  }
}


// --------------------------------------------------------------------------
// Multi-Stage Nurture Templates (WebhookMatrix Technical Blueprints)
// --------------------------------------------------------------------------

export function getInitialArchitectureMemo(lead: { name?: string | null; monthly_events: number; use_case?: string | null }) {
  const recipientGreeting = lead.name ? `Hi ${lead.name},` : "Hello,";
  const eventsFormatted = (lead.monthly_events || 10000).toLocaleString();
  const subject = `WebhookMatrix Technical Memo: Guaranteed Delivery & Architecture Overview`;

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b;">
  <div style="max-width: 620px; margin: 0 auto; background-color: #ffffff; border-radius: 10px; border: 1px solid #e2e8f0; padding: 32px;">
    <div style="font-size: 11px; font-weight: 700; color: #4f46e5; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">WebhookMatrix Technical Blueprint</div>
    <h2 style="font-size: 22px; font-weight: 800; color: #0f172a; margin: 0 0 16px 0;">Inbound Webhook Bridge &amp; Guaranteed Retry Architecture</h2>
    
    <p style="font-size: 14px; line-height: 1.6; margin-bottom: 14px;">${recipientGreeting}</p>
    <p style="font-size: 14px; line-height: 1.6; margin-bottom: 14px;">
      Thank you for exploring WebhookMatrix. Based on your target monthly volume of <strong>${eventsFormatted} events/month</strong>${lead.use_case ? ` (${lead.use_case})` : ""}, here is how WebhookMatrix protects your downstream API consumers:
    </p>

    <div style="background-color: #f1f5f9; border-radius: 8px; padding: 18px; margin: 20px 0; font-size: 13px; line-height: 1.6;">
      <div style="font-weight: 700; color: #0f172a; margin-bottom: 8px;">Key System Invariants:</div>
      <ul style="margin: 0; padding-left: 20px; color: #334155;">
        <li><strong>&lt;15ms Ingress Acknowledgment:</strong> Instant HTTP 202 to prevent upstream gateway timeouts.</li>
        <li><strong>Zero Permanent Payload Storage:</strong> Transient queueing only until acknowledged by your target.</li>
        <li><strong>PostgreSQL SKIP LOCKED Worker Pool:</strong> Eliminates duplicate delivery races under concurrency.</li>
        <li><strong>Exponential Backoff with Jitter:</strong> Up to 6 retries protecting downstream endpoints against 429s.</li>
      </ul>
    </div>

    <div style="text-align: center; margin: 24px 0;">
      <a href="${SITE_URL}/tools/hmac-validator" style="background-color: #4f46e5; color: #ffffff; padding: 12px 24px; border-radius: 6px; font-weight: 600; text-decoration: none; font-size: 14px; display: inline-block;">
        Launch HMAC WebCrypto Playground &rarr;
      </a>
    </div>

    <hr style="border: 0; border-top: 1px solid #f1f5f9; margin: 24px 0;" />
    <div style="font-size: 11px; color: #94a3b8;">
      Barnes Enterprises LLC &bull; WebhookMatrix Infrastructure Operations<br>
      <a href="${SITE_URL}/api/unsubscribe" style="color: #64748b;">Unsubscribe from technical memos</a>
    </div>
  </div>
</body>
</html>`;

  const text = `${recipientGreeting}\n\n` +
    `Thank you for exploring WebhookMatrix. Based on your target monthly volume of ${eventsFormatted} events/month, here is how our bridge architecture works:\n\n` +
    `• <15ms Ingress Acknowledgment (HTTP 202)\n` +
    `• Zero Permanent Payload Storage (transient queueing only)\n` +
    `• PostgreSQL SKIP LOCKED Worker Pool (concurrency safe)\n` +
    `• Exponential Backoff with Randomized Jitter (6 retries)\n\n` +
    `Test the live HMAC validator: ${SITE_URL}/tools/hmac-validator\n\n` +
    `Reply to this email with any technical questions.\n\n` +
    `Onzie B\nWebhookMatrix / Barnes Enterprises LLC`;

  return { subject, html, text };
}

export function getNurture24hMemo(lead: { name?: string | null }) {
  const recipientGreeting = lead.name ? `Hi ${lead.name},` : "Hello,";
  const subject = `Re: WebhookMatrix Technical Memo: Guaranteed Delivery & Architecture Overview`;

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b;">
  <div style="max-width: 620px; margin: 0 auto; background-color: #ffffff; border-radius: 10px; border: 1px solid #e2e8f0; padding: 32px;">
    <div style="font-size: 11px; font-weight: 700; color: #4f46e5; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">Follow-Up &bull; Technical Deep Dive</div>
    <h3 style="font-size: 18px; font-weight: 800; color: #0f172a; margin: 0 0 16px 0;">Solving HMAC Validation Failures and Retry Poisoning</h3>
    
    <p style="font-size: 14px; line-height: 1.6; margin-bottom: 14px;">${recipientGreeting}</p>
    <p style="font-size: 14px; line-height: 1.6; margin-bottom: 14px;">
      Following up on yesterday's architecture memo: the single most common failure point we observe across Stripe, Shopify, and HubSpot integrations is signature verification errors caused by upstream or middleware payload mutation.
    </p>

    <p style="font-size: 14px; line-height: 1.6; margin-bottom: 14px;">
      WebhookMatrix validates SHA-256 signatures directly against raw unparsed byte buffers before any JSON mutation takes place, guaranteeing that upstream tamper-checks never fail.
    </p>

    <div style="text-align: center; margin: 24px 0;">
      <a href="${SITE_URL}/directory" style="background-color: #4f46e5; color: #ffffff; padding: 12px 24px; border-radius: 6px; font-weight: 600; text-decoration: none; font-size: 14px; display: inline-block;">
        Browse 60+ Pre-Built Integration Recipes &rarr;
      </a>
    </div>

    <hr style="border: 0; border-top: 1px solid #f1f5f9; margin: 24px 0;" />
    <div style="font-size: 11px; color: #94a3b8;">
      Barnes Enterprises LLC &bull; WebhookMatrix Infrastructure Operations<br>
      <a href="${SITE_URL}/api/unsubscribe" style="color: #64748b;">Unsubscribe</a>
    </div>
  </div>
</body>
</html>`;

  const text = `${recipientGreeting}\n\n` +
    `Following up on yesterday's architecture memo: the most common webhook failure point is signature verification mismatch caused by middleware mutating the raw body.\n\n` +
    `WebhookMatrix validates signatures against raw bytes prior to transformation.\n\n` +
    `Browse 60+ pre-built recipes: ${SITE_URL}/directory\n\n` +
    `Hit reply if you'd like a sample transformation config for your stack.\n\n` +
    `Onzie B\nWebhookMatrix`;

  return { subject, html, text };
}

export function getNurture72hMemo(lead: { name?: string | null }) {
  const recipientGreeting = lead.name ? `Hi ${lead.name},` : "Hello,";
  const subject = `Re: WebhookMatrix Technical Memo: Guaranteed Delivery & Architecture Overview`;

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b;">
  <div style="max-width: 620px; margin: 0 auto; background-color: #ffffff; border-radius: 10px; border: 1px solid #e2e8f0; padding: 32px;">
    <div style="font-size: 11px; font-weight: 700; color: #4f46e5; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">Enterprise Scale &bull; 99.99% Sovereign SLA</div>
    <h3 style="font-size: 18px; font-weight: 800; color: #0f172a; margin: 0 0 16px 0;">Sovereign Infrastructure &amp; Dedicated Concurrency Allocation</h3>
    
    <p style="font-size: 14px; line-height: 1.6; margin-bottom: 14px;">${recipientGreeting}</p>
    <p style="font-size: 14px; line-height: 1.6; margin-bottom: 14px;">
      For engineering teams processing critical financial or CRM webhooks, WebhookMatrix offers dedicated Sovereign Rails:
    </p>

    <ul style="font-size: 13px; line-height: 1.6; color: #334155; margin-bottom: 20px;">
      <li><strong>5,000,000 deliveries/month</strong> on dedicated Neon PostgreSQL compute.</li>
      <li><strong>99.99% Availability SLA</strong> with contractually guaranteed credit remedies.</li>
      <li><strong>GDPR Article 28 DPA</strong> with EU Standard Contractual Clauses (SCCs).</li>
      <li><strong>Custom Dead-Letter Alerts:</strong> Real-time webhook &amp; Slack notifications before customer data is dropped.</li>
    </ul>

    <div style="text-align: center; margin: 24px 0;">
      <a href="${SITE_URL}/pricing" style="background-color: #0f172a; color: #ffffff; padding: 12px 24px; border-radius: 6px; font-weight: 600; text-decoration: none; font-size: 14px; display: inline-block;">
        View Enterprise Sovereign Plans &rarr;
      </a>
    </div>

    <hr style="border: 0; border-top: 1px solid #f1f5f9; margin: 24px 0;" />
    <div style="font-size: 11px; color: #94a3b8;">
      Barnes Enterprises LLC &bull; WebhookMatrix Enterprise Desk<br>
      <a href="${SITE_URL}/api/unsubscribe" style="color: #64748b;">Unsubscribe</a>
    </div>
  </div>
</body>
</html>`;

  const text = `${recipientGreeting}\n\n` +
    `For engineering teams processing critical webhooks, WebhookMatrix offers Sovereign Enterprise Rails:\n\n` +
    `• 5M monthly deliveries on dedicated compute\n` +
    `• 99.99% Availability SLA\n` +
    `• GDPR Article 28 DPA\n` +
    `• Custom Dead-Letter recovery and real-time alerts\n\n` +
    `Pricing & SLA details: ${SITE_URL}/pricing\n\n` +
    `Reply to this email if you need a custom DPA or dedicated IP allocation.\n\n` +
    `Onzie B\nWebhookMatrix`;

  return { subject, html, text };
}

