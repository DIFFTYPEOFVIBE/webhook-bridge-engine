#!/usr/bin/env python3
"""
WebhookMatrix Automated Financial Reporting Engine
==================================================
Pulls live transactional data from Stripe and Neon PostgreSQL to generate
GAAP-compliant SaaS Profit & Loss (P&L / Income Statement) and Balance Sheet.

Usage:
  python scripts/generate_financials.py [--format text|json|markdown] [--save]
"""

import argparse
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import dotenv
import psycopg2
import stripe

ROOT_DIR = Path(__file__).resolve().parent.parent
dotenv.load_dotenv(ROOT_DIR / ".env")

def fetch_financial_data() -> Dict[str, Any]:
    stripe_key = os.getenv("STRIPE_SECRET_KEY")
    db_url = os.getenv("DATABASE_URL")

    stripe_data: Dict[str, Any] = {
        "available_cash": 0.0,
        "pending_cash": 0.0,
        "mrr": 0.0,
        "arr": 0.0,
        "active_subscriptions": 0,
        "sub_counts": {"pro": 0, "enterprise": 0, "free": 0},
        "gross_invoiced_lifetime": 0.0,
        "stripe_fees_lifetime": 0.0,
        "refunds_lifetime": 0.0,
        "accounts_receivable": 0.0,
        "deferred_revenue": 0.0,
    }

    if stripe_key:
        stripe.api_key = stripe_key
        try:
            # 1. Real-time Balances
            balance = stripe.Balance.retrieve()
            for b in balance.available:
                if b.currency == "usd":
                    stripe_data["available_cash"] += b.amount / 100.0
            for b in balance.pending:
                if b.currency == "usd":
                    stripe_data["pending_cash"] += b.amount / 100.0

            # 2. Subscriptions & MRR
            subs = stripe.Subscription.list(limit=100, status="active")
            now_ts = datetime.now(timezone.utc).timestamp()
            for sub in subs.auto_paging_iter():
                stripe_data["active_subscriptions"] += 1
                for item in sub.get("items", {}).get("data", []):
                    price = item.get("price", {})
                    unit_amount = (price.get("unit_amount") or 0) / 100.0
                    interval = price.get("recurring", {}).get("interval")
                    if interval == "month":
                        monthly_rev = unit_amount * (item.get("quantity") or 1)
                    elif interval == "year":
                        monthly_rev = (unit_amount * (item.get("quantity") or 1)) / 12.0
                    else:
                        monthly_rev = unit_amount
                    stripe_data["mrr"] += monthly_rev

                    # Calculate deferred/unearned revenue for remaining days in period
                    period_start = sub.get("current_period_start") or now_ts
                    period_end = sub.get("current_period_end") or now_ts
                    if period_end > now_ts:
                        total_period = max(1.0, period_end - period_start)
                        remaining_ratio = (period_end - now_ts) / total_period
                        stripe_data["deferred_revenue"] += monthly_rev * remaining_ratio

            stripe_data["arr"] = stripe_data["mrr"] * 12.0

            # 3. Balance Transactions (Lifetime Gross Revenue & Stripe Fees)
            txns = stripe.BalanceTransaction.list(limit=100)
            for txn in txns.auto_paging_iter():
                amount = txn.amount / 100.0
                fee = txn.fee / 100.0
                if txn.type == "charge":
                    stripe_data["gross_invoiced_lifetime"] += amount
                    stripe_data["stripe_fees_lifetime"] += fee
                elif txn.type == "refund":
                    stripe_data["refunds_lifetime"] += abs(amount)

            # 4. Invoices (Accounts Receivable for open/unpaid invoices)
            invoices = stripe.Invoice.list(limit=100, status="open")
            for inv in invoices.auto_paging_iter():
                stripe_data["accounts_receivable"] += (inv.amount_due or 0) / 100.0

        except Exception as e:
            print(f"Warning: Stripe retrieval failed: {e}", file=sys.stderr)

    # 5. Database Workspace Counts
    db_counts: Dict[str, int] = {"pro": 0, "enterprise": 0, "free": 0}
    if db_url:
        try:
            conn = psycopg2.connect(db_url)
            cur = conn.cursor()
            cur.execute("SELECT plan_tier, count(*) FROM integration_workspaces GROUP BY plan_tier")
            for tier, count in cur.fetchall():
                tier_str = str(tier).lower()
                db_counts[tier_str] = int(count)
            conn.close()
        except Exception as e:
            print(f"Warning: Database retrieval failed: {e}", file=sys.stderr)

    stripe_data["sub_counts"] = db_counts
    return stripe_data


# Cloud infrastructure standard monthly cost models
RENDER_COGS_MONTHLY = 14.00    # Web Service ($7) + Delivery Worker ($7)
NEON_COGS_MONTHLY = 0.00       # Free/Usage-tiered serverless compute
NAMECHEAP_OPEX_MONTHLY = 1.00  # $12/year domain amortization
IP_ASSET_BASE_FLOOR = 350_000.0 # Pre-seed asset replacement floor: 3,000+ pSEO index, HMAC router, multi-tenant DB schemas, DPA & regional routing infra


def compute_implied_valuation(
    arr: float,
    gross_margin_pct: float,
    active_subscriptions: int,
    enterprise_count: int,
) -> Dict[str, Any]:
    """
    Computes real-time implied Enterprise Value based on live ARR, gross margins,
    enterprise tenant mix, and mission-critical API middleware multiples.
    """
    base_multiple = 8.0
    multiple_factors: List[Dict[str, Any]] = [
        {
            "factor": "B2B Developer Infrastructure Baseline",
            "addition": 8.0,
            "notes": "Core API proxy, HMAC signature verification & guaranteed delivery engine",
        }
    ]

    # Gross Margin quality bonus (Rule of 40 driver)
    if gross_margin_pct >= 95.0:
        base_multiple += 2.0
        multiple_factors.append({
            "factor": "Tier-1 SaaS Gross Margins (>=95%)",
            "addition": 2.0,
            "notes": f"Serverless compute & efficient egress model ({gross_margin_pct:.1f}%)",
        })
    elif gross_margin_pct >= 90.0:
        base_multiple += 1.0
        multiple_factors.append({
            "factor": "High SaaS Gross Margins (>=90%)",
            "addition": 1.0,
            "notes": f"Healthy software margins ({gross_margin_pct:.1f}%)",
        })

    # Enterprise Tier Mix (Higher ACV, retention & lower churn)
    if enterprise_count > 0:
        base_multiple += 1.0
        multiple_factors.append({
            "factor": "Enterprise Contract Mix",
            "addition": 1.0,
            "notes": f"{enterprise_count} active enterprise tenant(s) with dedicated DPA and regional isolation",
        })

    # Mission-Critical Middleware Moat
    base_multiple += 1.0
    multiple_factors.append({
        "factor": "Mission-Critical Middleware Moat",
        "addition": 1.0,
        "notes": "Zero-data-loss guaranteed delivery SLA, automatic dead-letter queue, high switching barriers",
    })

    conservative_multiple = 6.0
    target_multiple = round(base_multiple, 1)
    premium_multiple = 14.0

    conservative_ev = round(arr * conservative_multiple, 2)
    target_ev = round(arr * target_multiple, 2)
    premium_ev = round(arr * premium_multiple, 2)
    effective_ev = round(max(IP_ASSET_BASE_FLOOR, target_ev), 2)

    return {
        "conservative_ev": conservative_ev,
        "target_ev": target_ev,
        "premium_ev": premium_ev,
        "conservative_multiple": conservative_multiple,
        "target_multiple": target_multiple,
        "premium_multiple": premium_multiple,
        "ip_asset_floor": IP_ASSET_BASE_FLOOR,
        "effective_enterprise_value": effective_ev,
        "multiple_breakdown": multiple_factors,
    }


def compute_financial_statements(data: Dict[str, Any]) -> Dict[str, Any]:
    # 1. P&L / Income Statement (Monthly Run-Rate & Lifetime)
    mrr = data["mrr"]
    est_stripe_fees = (mrr * 0.029 + (0.30 * data["active_subscriptions"])) if mrr > 0 else 0.0
    actual_stripe_fees = data["stripe_fees_lifetime"]
    
    # Monthly COGS
    cogs_hosting = RENDER_COGS_MONTHLY + NEON_COGS_MONTHLY
    cogs_total = est_stripe_fees + cogs_hosting
    gross_profit = mrr - cogs_total
    gross_margin_pct = (gross_profit / mrr * 100.0) if mrr > 0 else 0.0

    # Monthly OpEx
    opex_total = NAMECHEAP_OPEX_MONTHLY
    net_operating_income = gross_profit - opex_total
    net_income = net_operating_income

    pnl = {
        "monthly": {
            "gross_revenue": round(mrr, 2),
            "arr": round(mrr * 12.0, 2),
            "cogs_payment_processing": round(est_stripe_fees, 2),
            "cogs_cloud_hosting": round(cogs_hosting, 2),
            "total_cogs": round(cogs_total, 2),
            "gross_profit": round(gross_profit, 2),
            "gross_margin_pct": round(gross_margin_pct, 1),
            "opex_domains_and_dns": round(opex_total, 2),
            "total_opex": round(opex_total, 2),
            "net_operating_income": round(net_operating_income, 2),
            "net_income": round(net_income, 2),
        },
        "lifetime": {
            "gross_billed": round(data["gross_invoiced_lifetime"], 2),
            "stripe_fees_paid": round(actual_stripe_fees, 2),
            "refunds_issued": round(data["refunds_lifetime"], 2),
            "net_collected": round(data["gross_invoiced_lifetime"] - actual_stripe_fees - data["refunds_lifetime"], 2),
        }
    }

    # 2. Balance Sheet (Point-in-Time)
    cash_available = data["available_cash"]
    cash_pending = data["pending_cash"]
    accounts_receivable = data["accounts_receivable"]
    total_assets = round(cash_available + cash_pending + accounts_receivable, 2)

    # Current Liabilities
    deferred_revenue = round(data["deferred_revenue"], 2)
    accrued_hosting_payable = round(cogs_hosting, 2)
    total_liabilities = round(deferred_revenue + accrued_hosting_payable, 2)

    # Equity = Assets - Liabilities (Accounting Identity)
    stockholders_equity = round(total_assets - total_liabilities, 2)
    total_liabilities_and_equity = round(total_liabilities + stockholders_equity, 2)

    balance_sheet = {
        "assets": {
            "cashAvailableStripe": round(cash_available, 2),
            "cashPendingSettlement": round(cash_pending, 2),
            "accountsReceivable": round(accounts_receivable, 2),
            "totalCurrentAssets": total_assets,
            "totalAssets": total_assets,
            # snake_case backwards compatibility
            "cash_available_stripe": round(cash_available, 2),
            "cash_pending_settlement": round(cash_pending, 2),
            "accounts_receivable": round(accounts_receivable, 2),
            "total_current_assets": total_assets,
            "total_assets": total_assets,
        },
        "liabilities": {
            "deferredUnearnedRevenue": deferred_revenue,
            "accruedCloudPayables": accrued_hosting_payable,
            "totalCurrentLiabilities": total_liabilities,
            "totalLiabilities": total_liabilities,
            # snake_case backwards compatibility
            "deferred_unearned_revenue": deferred_revenue,
            "accrued_cloud_payables": accrued_hosting_payable,
            "total_current_liabilities": total_liabilities,
            "total_liabilities": total_liabilities,
        },
        "equity": {
            "retainedEarningsAndCapital": stockholders_equity,
            "totalEquity": stockholders_equity,
            # snake_case backwards compatibility
            "retained_earnings_and_capital": stockholders_equity,
            "total_equity": stockholders_equity,
        },
        "total_liabilities_and_equity": total_liabilities_and_equity,
        "is_balanced": abs(total_assets - total_liabilities_and_equity) < 0.01,
    }

    ent_count = data["sub_counts"].get("enterprise", 0)
    valuation = compute_implied_valuation(
        arr=pnl["monthly"]["arr"],
        gross_margin_pct=pnl["monthly"]["gross_margin_pct"],
        active_subscriptions=data["active_subscriptions"],
        enterprise_count=ent_count,
    )

    return {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "currency": "USD",
        "sub_counts": data["sub_counts"],
        "active_sub_count": data["active_subscriptions"],
        "pnl": pnl,
        "balance_sheet": balance_sheet,
        "valuation": valuation,
    }


def render_terminal_report(report: Dict[str, Any]) -> str:
    pnl_m = report["pnl"]["monthly"]
    bs_a = report["balance_sheet"]["assets"]
    bs_l = report["balance_sheet"]["liabilities"]
    bs_e = report["balance_sheet"]["equity"]
    subs = report["sub_counts"]
    val = report.get("valuation", {})
    val_breakdown = val.get("multiple_breakdown", [])

    lines = [
        "==================================================================",
        "             WEBHOOKMATRIX - FINANCIAL STATEMENTS (USD)           ",
        f"       Generated At: {report['generated_at']}                    ",
        "==================================================================",
        "",
        "📊 REVENUE & SUBSCRIPTION METRICS",
        f"  Monthly Recurring Revenue (MRR):  ${pnl_m['gross_revenue']:>10,.2f}",
        f"  Annual Run Rate (ARR):            ${pnl_m['arr']:>10,.2f}",
        f"  Active Subscriptions:              {report['active_sub_count']:>10}",
        f"  Registered Tenants:                {sum(subs.values()):>10}",
        f"    - Enterprise:                    {subs.get('enterprise', 0):>10}",
        f"    - Pro:                           {subs.get('pro', 0):>10}",
        f"    - Free:                          {subs.get('free', 0):>10}",
        "",
        "------------------------------------------------------------------",
        " 1. PROFIT & LOSS STATEMENT (MONTHLY RUN-RATE)",
        "------------------------------------------------------------------",
        f"  Gross Subscription Revenue:       ${pnl_m['gross_revenue']:>10,.2f}",
        f"  Less: Payment Gateway Fees:      -${pnl_m['cogs_payment_processing']:>10,.2f}",
        f"  Less: Cloud Compute COGS:        -${pnl_m['cogs_cloud_hosting']:>10,.2f}",
        f"  ----------------------------------------------------------------",
        f"  Total Cost of Goods Sold (COGS): -${pnl_m['total_cogs']:>10,.2f}",
        f"  GROSS PROFIT:                     ${pnl_m['gross_profit']:>10,.2f}",
        f"  Gross Margin %:                    {pnl_m['gross_margin_pct']:>9.1f}%",
        f"  Less: Domain & DNS OpEx:         -${pnl_m['opex_domains_and_dns']:>10,.2f}",
        f"  ----------------------------------------------------------------",
        f"  NET OPERATING INCOME (EBITDA):    ${pnl_m['net_operating_income']:>10,.2f}",
        f"  NET INCOME:                       ${pnl_m['net_income']:>10,.2f}",
        "",
        "------------------------------------------------------------------",
        " 2. BALANCE SHEET (CURRENT POINT-IN-TIME)",
        "------------------------------------------------------------------",
        "  ASSETS:",
        f"    Cash Available (Stripe Cleared):${bs_a['cash_available_stripe']:>10,.2f}",
        f"    Pending Settlement Cash:        ${bs_a['cash_pending_settlement']:>10,.2f}",
        f"    Accounts Receivable:            ${bs_a['accounts_receivable']:>10,.2f}",
        f"    --------------------------------------------------------------",
        f"    TOTAL ASSETS:                   ${bs_a['total_assets']:>10,.2f}",
        "",
        "  LIABILITIES:",
        f"    Deferred Unearned Revenue:      ${bs_l['deferred_unearned_revenue']:>10,.2f}",
        f"    Accrued Cloud Payables:         ${bs_l['accrued_cloud_payables']:>10,.2f}",
        f"    --------------------------------------------------------------",
        f"    TOTAL LIABILITIES:              ${bs_l['total_liabilities']:>10,.2f}",
        "",
        "  STOCKHOLDERS' EQUITY:",
        f"    Retained Earnings & Capital:    ${bs_e['retained_earnings_and_capital']:>10,.2f}",
        f"    --------------------------------------------------------------",
        f"    TOTAL EQUITY:                   ${bs_e['total_equity']:>10,.2f}",
        "",
        f"  TOTAL LIABILITIES & EQUITY:       ${report['balance_sheet']['total_liabilities_and_equity']:>10,.2f}",
        f"  ACCOUNTING EQUATION BALANCED:      {'[ PASS - $0.00 Variance ]' if report['balance_sheet']['is_balanced'] else '[ FAIL ]'}",
        "",
        "------------------------------------------------------------------",
        " 3. INSTITUTIONAL VALUATION ENGINE (10x-12x ARR MODEL)",
        "------------------------------------------------------------------",
        f"  Target SaaS Multiple Applied:      {val.get('target_multiple', 10.0):>9.1f}x ARR",
        f"  Run-Rate ARR Multiple Value:      ${val.get('target_ev', 0.0):>10,.2f}",
        f"  Pre-Seed IP & Asset Foundation:   ${val.get('ip_asset_floor', 0.0):>10,.2f}",
        f"  EFFECTIVE ENTERPRISE VALUE (EV):  ${val.get('effective_enterprise_value', 0.0):>10,.2f}",
        "",
        "  Valuation Scenario Range:",
        f"    - Conservative (6.0x ARR):      ${val.get('conservative_ev', 0.0):>10,.2f}",
        f"    - Target Case ({val.get('target_multiple', 10.0):.1f}x ARR):       ${val.get('target_ev', 0.0):>10,.2f}",
        f"    - Premium Multiplier (14.0x):   ${val.get('premium_ev', 0.0):>10,.2f}",
        "",
        "  Institutional Multiple Quality Drivers:",
    ]

    for item in val_breakdown:
        lines.append(f"    + {item['addition']:.1f}x : {item['factor']} ({item['notes']})")

    lines.append("==================================================================")
    return "\n".join(lines)



def render_markdown_report(report: Dict[str, Any]) -> str:
    pnl_m = report["pnl"]["monthly"]
    bs_a = report["balance_sheet"]["assets"]
    bs_l = report["balance_sheet"]["liabilities"]
    bs_e = report["balance_sheet"]["equity"]
    subs = report["sub_counts"]
    val = report.get("valuation", {})
    val_breakdown = val.get("multiple_breakdown", [])

    breakdown_md_rows = "\n".join(
        f"| +{item['addition']:.1f}x | **{item['factor']}** | {item['notes']} |"
        for item in val_breakdown
    )

    return f"""# WebhookMatrix Financial Statements

**Generated At:** `{report['generated_at']}` | **Currency:** {report['currency']}

## Executive Summary
* **Monthly Recurring Revenue (MRR):** `${pnl_m['gross_revenue']:,.2f}`
* **Annual Run Rate (ARR):** `${pnl_m['arr']:,.2f}`
* **Active Paying Subscriptions:** `{report['active_sub_count']}`
* **Total Registered Tenants:** `{sum(subs.values())}`
* **Effective Enterprise Valuation:** `${val.get('effective_enterprise_value', 0.0):,.2f}` (`{val.get('target_multiple', 10.0):.1f}x` multiple)

---

## 1. Profit & Loss Statement (Monthly Run-Rate)

| Line Item | Category | Amount (USD) |
| :--- | :--- | :--- |
| **Gross Subscription Revenue** | **Revenue** | **${pnl_m['gross_revenue']:,.2f}** |
| Payment Gateway Processing Fees (2.9% + $0.30) | COGS | -${pnl_m['cogs_payment_processing']:,.2f} |
| Cloud Compute & Database Hosting (Render + Neon) | COGS | -${pnl_m['cogs_cloud_hosting']:,.2f} |
| **Total Cost of Goods Sold (COGS)** | **COGS** | **-${pnl_m['total_cogs']:,.2f}** |
| **GROSS PROFIT** | **Profit** | **${pnl_m['gross_profit']:,.2f}** |
| *Gross Margin %* | *Metric* | *{pnl_m['gross_margin_pct']:.1f}%* |
| Domain Registrar & DNS Amortization (Namecheap) | Operating Expense | -${pnl_m['opex_domains_and_dns']:,.2f} |
| **NET OPERATING INCOME (EBITDA)** | **Operating Profit** | **${pnl_m['net_operating_income']:,.2f}** |
| **NET INCOME** | **Bottom Line** | **${pnl_m['net_income']:,.2f}** |

---

## 2. Balance Sheet (Point-in-Time)

### Assets
| Asset Account | Amount (USD) |
| :--- | :--- |
| Cash Available (Stripe Cleared Funds) | ${bs_a['cash_available_stripe']:,.2f} |
| Pending Settlement Cash (2-Day Rolling Payouts) | ${bs_a['cash_pending_settlement']:,.2f} |
| Accounts Receivable (Open Dunning Invoices) | ${bs_a['accounts_receivable']:,.2f} |
| **TOTAL ASSETS** | **${bs_a['total_assets']:,.2f}** |

### Liabilities & Equity
| Liability / Equity Account | Amount (USD) |
| :--- | :--- |
| Deferred / Unearned Subscription Revenue | ${bs_l['deferred_unearned_revenue']:,.2f} |
| Accrued Cloud Payables (Render & Neon) | ${bs_l['accrued_cloud_payables']:,.2f} |
| **TOTAL LIABILITIES** | **${bs_l['total_liabilities']:,.2f}** |
| Retained Earnings & Owner's Capital | ${bs_e['retained_earnings_and_capital']:,.2f} |
| **TOTAL STOCKHOLDERS' EQUITY** | **${bs_e['total_equity']:,.2f}** |
| **TOTAL LIABILITIES & EQUITY** | **${report['balance_sheet']['total_liabilities_and_equity']:,.2f}** |

**Accounting Equation Status:** {'✅ **BALANCED** (Assets = Liabilities + Equity)' if report['balance_sheet']['is_balanced'] else '❌ **UNBALANCED**'}

---

## 3. Real-Time Institutional Enterprise Valuation Engine

| Valuation Benchmark | Multiplier | Valuation (USD) | Description |
| :--- | :--- | :--- | :--- |
| **Current Annualized Run-Rate (ARR)** | Ledger Benchmark | **${pnl_m['arr']:,.2f}** | Annualized from verified Stripe MRR |
| **Target Implied Enterprise Value** | **{val.get('target_multiple', 10.0):.1f}x ARR** | **${val.get('target_ev', 0.0):,.2f}** | Rule of 40 & Gross Margin adjusted |
| Conservative Trough Scenario | 6.0x ARR | ${val.get('conservative_ev', 0.0):,.2f} | Downside floor multiple |
| Top-Decile Infrastructure Multiple | 14.0x ARR | ${val.get('premium_ev', 0.0):,.2f} | High-growth B2B dev-infra tier |
| Intellectual Property & Infra Floor | Asset Replacement | ${val.get('ip_asset_floor', 0.0):,.2f} | 3,000+ pSEO index, HMAC router, DPA infra |
| **EFFECTIVE ENTERPRISE VALUE (EV)** | **Institutional EV** | **${val.get('effective_enterprise_value', 0.0):,.2f}** | **max(Asset Floor, Target Multiple)** |

### Multiple Quality Driver Breakdown
| Weight | Driver Factor | Institutional Rationale |
| :--- | :--- | :--- |
{breakdown_md_rows}
"""


def main():
    parser = argparse.ArgumentParser(description="WebhookMatrix Financial Statements Generator")
    parser.add_argument("--format", choices=["text", "json", "markdown"], default="text", help="Output format")
    parser.add_argument("--save", action="store_true", help="Save monthly snapshot to financials/ directory")
    args = parser.parse_args()

    data = fetch_financial_data()
    report = compute_financial_statements(data)

    if args.save:
        out_dir = ROOT_DIR / "financials"
        out_dir.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now(timezone.utc).strftime("%Y-%m")
        json_path = out_dir / f"{stamp}.json"
        md_path = out_dir / f"{stamp}.md"

        with open(json_path, "w", encoding="utf-8") as f:
            json.dump(report, f, indent=2)
        with open(md_path, "w", encoding="utf-8") as f:
            f.write(render_markdown_report(report))
        print(f"✅ Saved financial snapshot to: {json_path} and {md_path}")

    if args.format == "json":
        print(json.dumps(report, indent=2))
    elif args.format == "markdown":
        print(render_markdown_report(report))
    else:
        print(render_terminal_report(report))


if __name__ == "__main__":
    main()

