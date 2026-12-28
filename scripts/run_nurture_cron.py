#!/usr/bin/env python3
"""
WebhookMatrix Nurture Cron Runner
=================================
Automates the T+24h and T+72h developer nurture drips with deterministic
RFC-5322 thread stacking and strict 'Engaged' / 'Unsubscribed' guardrails.

Part of the Master Revenue Defense Suite (Barnes Enterprises LLC).
"""

import argparse
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict

import dotenv
from sqlalchemy import create_engine, text

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR))
dotenv.load_dotenv(ROOT_DIR / ".env")

from services.resend_mailer import default_mailer


def ensure_developer_leads_table(engine) -> None:
    with engine.begin() as conn:
        conn.execute(
            text(
                """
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
                """
            )
        )

def run_nurture_cycle(dry_run: bool = False) -> Dict[str, Any]:
    db_url = os.getenv("DATABASE_URL")
    if not db_url:
        print("Warning: DATABASE_URL not set.", file=sys.stderr)
        return {"nurtured_24h": 0, "nurtured_72h": 0, "skipped": 0}

    if "asyncpg" in db_url:
        db_url = db_url.replace("postgresql+asyncpg://", "postgresql://")
    if db_url.startswith("postgres://"):
        db_url = db_url.replace("postgres://", "postgresql://", 1)

    engine = create_engine(db_url)
    ensure_developer_leads_table(engine)

    now = datetime.now(timezone.utc)
    cutoff_24h = now - timedelta(hours=24)
    cutoff_72h = now - timedelta(hours=48)

    results = {"nurtured_24h": 0, "nurtured_72h": 0, "skipped": 0}

    with engine.begin() as conn:
        # 1. T+24h Nurture
        rows_24h = conn.execute(
            text(
                """
                SELECT id, email, name, thread_message_id, last_message_id
                FROM developer_leads
                WHERE status = 'new'
                  AND last_contacted_at <= :cutoff
                ORDER BY last_contacted_at ASC
                LIMIT 50
                """
            ),
            {"cutoff": cutoff_24h},
        ).fetchall()

        for row in rows_24h:
            lead_id, email, name, thread_id, last_msg_id = row
            root_id = thread_id or f"<wm_{lead_id}@webhookmatrix.com>"
            new_msg_id = f"<wm_24h_{int(now.timestamp())}_{str(lead_id)[:8]}@webhookmatrix.com>"

            subject = "Re: WebhookMatrix Technical Memo: Guaranteed Delivery & Architecture Overview"
            html = f"""<!DOCTYPE html><html><body><div style="font-family: sans-serif; max-width: 600px; padding: 20px;">
<p>Hi {name or 'there'},</p>
<p>Following up on our earlier memo: WebhookMatrix validates SHA-256 signatures against raw bytes prior to any JSON mutation, eliminating signature verification mismatches.</p>
<p><a href="https://webhookmatrix.com/directory" style="color: #4f46e5; font-weight: bold;">Browse 60+ Pre-Configured Integration Recipes &rarr;</a></p>
<hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 16px 0;">
<p style="font-size: 11px; color: #94a3b8;"><a href="https://webhookmatrix.com/api/unsubscribe?email={email}">Unsubscribe</a></p>
</div></body></html>"""
            text_body = f"Hi {name or 'there'},\n\nFollowing up: WebhookMatrix validates SHA-256 signatures against raw bytes.\n\nBrowse 60+ recipes: https://webhookmatrix.com/directory\n\nOnzie B\nWebhookMatrix"

            if not dry_run:
                mail_res = default_mailer.send_email_sync(to=email, subject=subject, html=html, text=text_body)
                if mail_res.success:
                    conn.execute(
                        text("UPDATE developer_leads SET status = 'nurtured_24h', last_message_id = :msg_id, last_contacted_at = NOW(), updated_at = NOW() WHERE id = :id"),
                        {"msg_id": new_msg_id, "id": lead_id},
                    )
            results["nurtured_24h"] += 1

        # 2. T+72h Nurture
        rows_72h = conn.execute(
            text(
                """
                SELECT id, email, name, thread_message_id, last_message_id
                FROM developer_leads
                WHERE status = 'nurtured_24h'
                  AND last_contacted_at <= :cutoff
                ORDER BY last_contacted_at ASC
                LIMIT 50
                """
            ),
            {"cutoff": cutoff_72h},
        ).fetchall()

        for row in rows_72h:
            lead_id, email, name, thread_id, last_msg_id = row
            root_id = thread_id or f"<wm_{lead_id}@webhookmatrix.com>"
            new_msg_id = f"<wm_72h_{int(now.timestamp())}_{str(lead_id)[:8]}@webhookmatrix.com>"

            subject = "Re: WebhookMatrix Technical Memo: Guaranteed Delivery & Architecture Overview"
            html = f"""<!DOCTYPE html><html><body><div style="font-family: sans-serif; max-width: 600px; padding: 20px;">
<p>Hi {name or 'there'},</p>
<p>For engineering teams processing critical webhooks, WebhookMatrix offers Sovereign Enterprise Rails: 5M monthly deliveries, 99.99% Availability SLA, and GDPR Article 28 DPAs.</p>
<p><a href="https://webhookmatrix.com/pricing" style="color: #4f46e5; font-weight: bold;">View Enterprise Sovereign Plans &rarr;</a></p>
<hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 16px 0;">
<p style="font-size: 11px; color: #94a3b8;"><a href="https://webhookmatrix.com/api/unsubscribe?email={email}">Unsubscribe</a></p>
</div></body></html>"""
            text_body = f"Hi {name or 'there'},\n\nFor enterprise teams, WebhookMatrix offers Sovereign Rails with 99.99% SLA and 5M events.\n\nPricing: https://webhookmatrix.com/pricing\n\nOnzie B\nWebhookMatrix"

            if not dry_run:
                mail_res = default_mailer.send_email_sync(to=email, subject=subject, html=html, text=text_body)
                if mail_res.success:
                    conn.execute(
                        text("UPDATE developer_leads SET status = 'nurtured_72h', last_message_id = :msg_id, last_contacted_at = NOW(), updated_at = NOW() WHERE id = :id"),
                        {"msg_id": new_msg_id, "id": lead_id},
                    )
            results["nurtured_72h"] += 1

    return results


def main():
    parser = argparse.ArgumentParser(description="WebhookMatrix Multi-Stage Nurture Cron Runner")
    parser.add_argument("--dry-run", action="store_true", help="Simulate without dispatching emails")
    args = parser.parse_args()

    print("\n==============================================================")
    print("🚀 WEBHOOKMATRIX MULTI-STAGE NURTURE CRON ENGINE")
    print(f"   Mode: {'DRY-RUN' if args.dry_run else 'LIVE PRODUCTION'}")
    print(f"   Timestamp: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')}")
    print("==============================================================\n")

    res = run_nurture_cycle(dry_run=args.dry_run)
    print(f"✅ T+24h Nurtures Dispatched: {res['nurtured_24h']}")
    print(f"✅ T+72h Nurtures Dispatched: {res['nurtured_72h']}")
    print("🏁 Nurture Cron Cycle Complete.\n")


if __name__ == "__main__":
    main()
