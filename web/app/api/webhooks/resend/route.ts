import { NextRequest, NextResponse } from "next/server";
import {
  getDbPool,
  ensureLeadsTable,
  buildRfcHeaders,
  dispatchResendEmail,
  DeveloperLead,
} from "@/lib/emailAutomation";
import { generateAutonomousResponse } from "@/lib/autonomousResponder";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ status: "ok", endpoint: "/api/webhooks/resend" });
}

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    const eventType = payload.type || payload.event || "email.received";
    const eventData = payload.data || payload;

    const pool = getDbPool();
    await ensureLeadsTable(pool);

    // 1. Handle Bounce / Complaint
    if (eventType === "email.bounced" || eventType === "email.complained") {
      const recipient = eventData.to?.[0] || eventData.recipient;
      if (recipient) {
        await pool.query(
          "UPDATE developer_leads SET status = 'bounced', updated_at = NOW() WHERE email = $1",
          [recipient.toLowerCase().trim()]
        );
      }
      return NextResponse.json({ status: "bounced_logged" });
    }

    // 2. Handle Inbound Reply / Received Email
    // Resend email.received webhook or reply payload
    const fromAddress = eventData.from || eventData.sender || "";
    const cleanFrom = fromAddress.match(/<([^>]+)>/)?.[1] || fromAddress.trim().toLowerCase();
    const subject = eventData.subject || "Re: WebhookMatrix Technical Memo";
    const textBody = eventData.text || eventData.html || "(No text content)";

    if (!cleanFrom) {
      return NextResponse.json({ status: "ignored_no_sender" });
    }

    // Lookup lead in Postgres
    const leadRes = await pool.query<DeveloperLead>(
      "SELECT * FROM developer_leads WHERE email = $1 LIMIT 1",
      [cleanFrom]
    );
    const existingLead = leadRes.rows[0] || null;

    // THE 'ENGAGED' GUARDRAIL: Hard Stop on all future automated nurture drip emails
    if (existingLead) {
      await pool.query(
        "UPDATE developer_leads SET status = 'engaged', updated_at = NOW() WHERE id = $1",
        [existingLead.id]
      );
    }

    // Formulate Autonomous AI / Deterministic Response in <30 seconds
    const aiResponse = await generateAutonomousResponse({
      fromEmail: cleanFrom,
      fromName: fromAddress.split("<")[0].replace(/"/g, "").trim(),
      subject,
      body: textBody,
      lead: existingLead,
    });

    // Build RFC-5322 Threading Headers
    const rfcHeaders = buildRfcHeaders(
      {
        id: existingLead?.id || "inquiry",
        email: cleanFrom,
        thread_message_id: existingLead?.thread_message_id || eventData.message_id,
        last_message_id: eventData.message_id || existingLead?.last_message_id,
      },
      true
    );

    // Dispatch the response
    const replySubject = subject.toLowerCase().startsWith("re:") ? subject : `Re: ${subject}`;
    const dispatchResult = await dispatchResendEmail({
      to: cleanFrom,
      subject: replySubject,
      html: aiResponse.html,
      text: aiResponse.text,
      headers: rfcHeaders.headers,
    });

    // Update last_message_id in database
    if (existingLead) {
      await pool.query(
        "UPDATE developer_leads SET last_message_id = $1, last_contacted_at = NOW(), updated_at = NOW() WHERE id = $2",
        [rfcHeaders.messageId, existingLead.id]
      );
    }

    // Optional Slack notification
    const slackUrl = process.env.SLACK_WEBHOOK_URL || process.env.INDEXNOW_ALERT_WEBHOOK_URL;
    if (slackUrl) {
      try {
        await fetch(slackUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: `🤖 *Autonomous AI Officer Responded* to \`${cleanFrom}\`\n*Subject:* ${subject}\n*Engine:* ${aiResponse.source.toUpperCase()}\n*Status:* \`engaged\` (Drips Halted)`,
          }),
        });
      } catch (slackErr) {
        // Ignore non-fatal Slack alert errors
      }
    }

    return NextResponse.json({
      status: "processed",
      lead_status: "engaged",
      ai_engine: aiResponse.source,
      dispatched: dispatchResult.success,
      resend_id: dispatchResult.id,
    });
  } catch (err: any) {
    console.error("Resend webhook error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
