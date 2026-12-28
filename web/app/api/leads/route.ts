import { NextRequest, NextResponse } from "next/server";
import {
  getDbPool,
  ensureLeadsTable,
  buildRfcHeaders,
  dispatchResendEmail,
  getInitialArchitectureMemo,
  DeveloperLead,
} from "@/lib/emailAutomation";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const pool = getDbPool();
    await ensureLeadsTable(pool);
    const countRes = await pool.query(
      "SELECT status, COUNT(*)::int FROM developer_leads GROUP BY status"
    );
    const totalRes = await pool.query("SELECT COUNT(*)::int FROM developer_leads");
    return NextResponse.json({
      total: totalRes.rows[0]?.count || 0,
      breakdown: countRes.rows,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = body.email ? String(body.email).trim().toLowerCase() : "";
    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Valid email address is required." }, { status: 400 });
    }

    const name = body.name ? String(body.name).trim() : null;
    const company = body.company ? String(body.company).trim() : null;
    const source = body.source ? String(body.source).trim() : "web_lead_capture";
    const monthlyEvents = parseInt(body.monthly_events || body.volume || 10000, 10);
    const useCase = body.use_case ? String(body.use_case).trim() : null;

    const pool = getDbPool();
    await ensureLeadsTable(pool);

    // Upsert lead into developer_leads
    const upsertRes = await pool.query<DeveloperLead>(`
      INSERT INTO developer_leads (
        email, name, company, source, monthly_events, use_case, status, last_contacted_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, 'new', NOW(), NOW())
      ON CONFLICT (email) DO UPDATE SET
        name = COALESCE(EXCLUDED.name, developer_leads.name),
        company = COALESCE(EXCLUDED.company, developer_leads.company),
        monthly_events = EXCLUDED.monthly_events,
        use_case = COALESCE(EXCLUDED.use_case, developer_leads.use_case),
        updated_at = NOW()
      RETURNING *
    `, [email, name, company, source, monthlyEvents, useCase]);

    const lead = upsertRes.rows[0];

    // Build RFC-5322 Thread Root Message-ID
    const rfc = buildRfcHeaders(lead, false);

    // Generate Initial Technical Architecture Memo
    const template = getInitialArchitectureMemo({
      name: lead.name,
      monthly_events: lead.monthly_events,
      use_case: lead.use_case,
    });

    // Dispatch via Resend
    const sendRes = await dispatchResendEmail({
      to: lead.email,
      subject: template.subject,
      html: template.html,
      text: template.text,
      headers: rfc.headers,
    });

    // Store thread_message_id and last_message_id in database
    await pool.query(`
      UPDATE developer_leads
      SET thread_message_id = $1,
          last_message_id = $1,
          last_contacted_at = NOW(),
          updated_at = NOW()
      WHERE id = $2
    `, [rfc.messageId, lead.id]);

    return NextResponse.json({
      status: "created",
      lead_id: lead.id,
      email: lead.email,
      thread_message_id: rfc.messageId,
      dispatched: sendRes.success,
      resend_id: sendRes.id,
    }, { status: 201 });
  } catch (err: any) {
    console.error("Lead capture error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
