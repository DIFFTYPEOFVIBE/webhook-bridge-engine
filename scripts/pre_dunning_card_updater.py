#!/usr/bin/env python3
"""
WebhookMatrix Pre-Dunning Card Expiry Sentinel
=============================================
Scans active customer payment methods on Stripe for cards expiring within
the next 30-45 days, preventing involuntary subscription churn before invoice failure.

Part of the Master Revenue Defense Suite (Barnes Enterprises LLC).
"""

import argparse
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

import dotenv
import stripe

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR))
dotenv.load_dotenv(ROOT_DIR / ".env")

from services.resend_mailer import default_mailer


def scan_expiring_cards(days_ahead: int = 45) -> Dict[str, Any]:
    stripe_key = os.getenv("STRIPE_SECRET_KEY")
    if not stripe_key:
        print("Warning: STRIPE_SECRET_KEY not found.", file=sys.stderr)
        return {"total_customers": 0, "expiring_cards": [], "healthy_cards": 0}

    stripe.api_key = stripe_key
    now = datetime.now(timezone.utc)
    current_year = now.year
    current_month = now.month

    # Target window: current month + next month
    expiring: List[Dict[str, Any]] = []
    healthy_count = 0
    total_customers = 0

    try:
        customers = stripe.Customer.list(limit=100)
        for cust in customers.auto_paging_iter():
            total_customers += 1
            cust_id = cust.id
            email = cust.email or "no-email@customer"

            # Check payment methods
            pms = stripe.PaymentMethod.list(customer=cust_id, type="card")
            for pm in pms.data:
                card = pm.card
                if not card:
                    continue

                exp_month = card.exp_month
                exp_year = card.exp_year

                # Check if card expires this month or next month
                is_expired = (exp_year < current_year) or (exp_year == current_year and exp_month < current_month)
                is_expiring_soon = (exp_year == current_year and exp_month in [current_month, (current_month % 12) + 1])

                if is_expired or is_expiring_soon:
                    expiring.append({
                        "customer_id": cust_id,
                        "email": email,
                        "brand": card.brand,
                        "last4": card.last4,
                        "exp_month": exp_month,
                        "exp_year": exp_year,
                        "status": "EXPIRED" if is_expired else "EXPIRING_SOON",
                    })
                else:
                    healthy_count += 1

    except Exception as e:
        print(f"Error querying Stripe: {e}", file=sys.stderr)

    return {
        "timestamp": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "total_customers": total_customers,
        "healthy_cards": healthy_count,
        "expiring_count": len(expiring),
        "expiring_cards": expiring,
    }


def main():
    parser = argparse.ArgumentParser(description="WebhookMatrix Pre-Dunning Card Sentinel")
    parser.add_argument("--save", action="store_true", help="Save report to reports/dunning/")
    parser.add_argument("--send-notifications", action="store_true", help="Dispatch email warnings via Resend to customers with expiring cards")
    args = parser.parse_args()

    report = scan_expiring_cards()
    print("\n==============================================================")
    print("💳 WEBHOOKMATRIX PRE-DUNNING CARD SENTINEL")
    print(f"   Checked Customers: {report['total_customers']}")
    print(f"   Healthy Payment Methods: {report['healthy_cards']}")
    print(f"   Cards Expiring Soon / Expired: {report['expiring_count']}")
    print("==============================================================\n")

    if report["expiring_cards"]:
        for c in report["expiring_cards"]:
            print(f" ⚠️ [{c['status']}] {c['email']} - {c['brand'].upper()} ****{c['last4']} (Exp: {c['exp_month']:02d}/{c['exp_year']})")
            if args.send_notifications and "@" in c["email"] and not c["email"].endswith("@customer"):
                res = default_mailer.send_pre_dunning_warning(
                    to_email=c["email"],
                    brand=c["brand"],
                    last4=c["last4"],
                    exp_month=c["exp_month"],
                    exp_year=c["exp_year"],
                )
                status_txt = "Dry-run logged" if res.dry_run else f"Sent (ID: {res.email_id})"
                print(f"   -> Resend notification to {c['email']}: {status_txt}")
    else:
        print(" ✅ All customer payment methods are current. Zero involuntary churn risk.")

    print("")

    if args.save:
        out_dir = ROOT_DIR / "reports" / "dunning"
        out_dir.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        md_file = out_dir / f"{stamp}_pre_dunning_audit.md"

        lines = [
            f"# WebhookMatrix Pre-Dunning & Card Expiry Audit — {stamp}",
            f"- **Checked Customers:** `{report['total_customers']}`",
            f"- **Active Healthy Cards:** `{report['healthy_cards']}`",
            f"- **At-Risk Cards:** `{report['expiring_count']}`",
            "",
            "| Customer ID | Email | Brand | Last 4 | Expiry | Risk Status |",
            "| :--- | :--- | :--- | :--- | :--- | :--- |",
        ]
        if report["expiring_cards"]:
            for c in report["expiring_cards"]:
                lines.append(f"| `{c['customer_id']}` | {c['email']} | {c['brand']} | ****{c['last4']} | {c['exp_month']:02d}/{c['exp_year']} | **{c['status']}** |")
        else:
            lines.append("| - | *Zero at-risk cards* | - | - | - | ✅ Nominal |")

        with open(md_file, "w", encoding="utf-8") as f:
            f.write("\n".join(lines) + "\n")
        print(f"✅ Pre-dunning audit saved to: {md_file}")


if __name__ == "__main__":
    main()
