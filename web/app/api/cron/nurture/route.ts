import { NextRequest, NextResponse } from "next/server";
import {
  getDbPool,
  ensureLeadsTable,
  buildRfcHeaders,
  dispatchResendEmail,
  getNurture24hMemo,
  getNurture72hMemo,
  DeveloperLead,
} from "@/lib/emailAutomation";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return handleNurtureCron(req);
}

export async function POST(req: NextRequest) {
  return handleNurtureCron(req);
}

async function handleNurtureCron(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;
    // If CRON_SECRET is configured, enforce bearer token
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const pool = getDbPool();
    await ensureLeadsTable(pool);

    const now = new Date();
    const cutoff24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const cutoff72h = new Date(now.getTime() - 48 * 60 * 60 * 1000); // 48h after 24h nurture = 72h total

    const results = {
      nurtured_24h: 0,
      nurtured_72h: 0,
      skipped_engaged_or_optout: 0,
    };

    // 1. Process T+24h Nurture (status = 'new' AND last_contacted_at <= cutoff24h)
    const leads24h = await pool.query<DeveloperLead>(`
      SELECT * FROM developer_leads
      WHERE status = 'new'
        AND last_contacted_at <= $1
      ORDER BY last_contacted_at ASC
      LIMIT 50
    `, [cutoff24h]);

    for (const lead of leads24h.rows) {
      const template = getNurture24hMemo(lead);
      const rfc = buildRfcHeaders(lead, true);

      const sendRes = await dispatchResendEmail({
        to: lead.email,
        subject: template.subject,
        html: template.html,
        text: template.text,
        headers: rfc.headers,
      });

      if (sendRes.success) {
        await pool.query(`
          UPDATE developer_leads
          SET status = 'nurtured_24h',
              last_message_id = $1,
              last_contacted_at = NOW(),
              updated_at = NOW()
          WHERE id = $2
        `, [rfc.messageId, lead.id]);
        results.nurtured_24h++;
      }
    }

    // 2. Process T+72h Nurture (status = 'nurtured_24h' AND last_contacted_at <= cutoff72h)
    const leads72h = await pool.query<DeveloperLead>(`
      SELECT * FROM developer_leads
      WHERE status = 'nurtured_24h'
        AND last_contacted_at <= $1
      ORDER BY last_contacted_at ASC
      LIMIT 50
    `, [cutoff72h]);

    for (const lead of leads72h.rows) {
      const template = getNurture72hMemo(lead);
      const rfc = buildRfcHeaders(lead, true);

      const sendRes = await dispatchResendEmail({
        to: lead.email,
        subject: template.subject,
        html: template.html,
        text: template.text,
        headers: rfc.headers,
      });

      if (sendRes.success) {
        await pool.query(`
          UPDATE developer_leads
          SET status = 'nurtured_72h',
              last_message_id = $1,
              last_contacted_at = NOW(),
              updated_at = NOW()
          WHERE id = $2
        `, [rfc.messageId, lead.id]);
        results.nurtured_72h++;
      }
    }

    return NextResponse.json({
      status: "completed",
      timestamp: now.toISOString(),
      results,
    });
  } catch (err: any) {
    console.error("Nurture cron error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
