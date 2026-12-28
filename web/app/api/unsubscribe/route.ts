import { NextRequest, NextResponse } from "next/server";
import { getDbPool, ensureLeadsTable } from "@/lib/emailAutomation";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const emailFromQuery = url.searchParams.get("email");

    let email = emailFromQuery;
    if (!email) {
      try {
        const body = await req.json();
        email = body.email;
      } catch {
        // May be form encoded or bodyless from MUA
      }
    }

    if (email) {
      const cleanEmail = email.trim().toLowerCase();
      const pool = getDbPool();
      await ensureLeadsTable(pool);
      await pool.query(
        "UPDATE developer_leads SET status = 'unsubscribed', updated_at = NOW() WHERE email = $1",
        [cleanEmail]
      );
    }

    return new Response("Unsubscribed successfully.", {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const email = url.searchParams.get("email");

  if (email) {
    try {
      const cleanEmail = email.trim().toLowerCase();
      const pool = getDbPool();
      await ensureLeadsTable(pool);
      await pool.query(
        "UPDATE developer_leads SET status = 'unsubscribed', updated_at = NOW() WHERE email = $1",
        [cleanEmail]
      );
    } catch (err) {
      console.warn("Error updating unsubscribe status on GET:", err);
    }
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Unsubscribed &bull; WebhookMatrix</title>
  <style>
    body {
      background-color: #0f172a;
      color: #f8fafc;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      padding: 20px;
      box-sizing: border-box;
    }
    .card {
      background-color: #1e293b;
      border: 1px solid #334155;
      border-radius: 12px;
      max-width: 480px;
      width: 100%;
      padding: 36px;
      text-align: center;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);
    }
    h1 {
      font-size: 20px;
      font-weight: 700;
      margin: 16px 0 8px 0;
      color: #ffffff;
    }
    p {
      font-size: 14px;
      color: #94a3b8;
      line-height: 1.6;
      margin: 0 0 24px 0;
    }
    .btn {
      display: inline-block;
      background-color: #4f46e5;
      color: #ffffff;
      padding: 10px 20px;
      border-radius: 6px;
      text-decoration: none;
      font-size: 13px;
      font-weight: 600;
      transition: background 0.15s ease;
    }
    .btn:hover {
      background-color: #4338ca;
    }
    .footer {
      margin-top: 28px;
      padding-top: 20px;
      border-top: 1px solid #334155;
      font-size: 11px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="card">
    <div style="font-size: 32px;">✅</div>
    <h1>You have been unsubscribed</h1>
    <p>
      ${email ? `<strong>${email}</strong> has been removed.` : "Your email has been removed."}<br>
      You will no longer receive automated technical memos or updates from WebhookMatrix.
    </p>
    <a href="https://webhookmatrix.com" class="btn">Return to WebhookMatrix</a>
    <div class="footer">
      Barnes Enterprises LLC &bull; High-Throughput Webhook Infrastructure<br>
      RFC-8058 One-Click Compliance Active
    </div>
  </div>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html" },
  });
}
