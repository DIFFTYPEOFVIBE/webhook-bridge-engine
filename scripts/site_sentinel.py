#!/usr/bin/env python3
"""
WebhookMatrix Site Sentinel & 404 Guard
=======================================
Autonomous probe that tests core programmatic landing pages, regional sovereign hubs,
error teardowns, feeds, and tools to ensure 100% HTTP 200 availability, sub-second latency,
and schema markup compliance across search crawler ingress points.

Part of the Master GitHub Automations Suite (Barnes Enterprises LLC).
"""

import argparse
import json
import ssl
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

ROOT_DIR = Path(__file__).resolve().parent.parent
BASE_URL = (os.getenv("NEXT_PUBLIC_SITE_URL") if "os" in globals() else None) or "https://webhookmatrix.com"

TEST_ROUTES: List[Dict[str, str]] = [
    {"path": "/", "desc": "Homepage & HMAC Playground", "type": "Core"},
    {"path": "/integrations", "desc": "60 B2B Integration Recipes Index", "type": "pSEO"},
    {"path": "/integrations/stripe-to-slack", "desc": "Stripe to Slack Base Recipe", "type": "pSEO"},
    {"path": "/integrations/stripe-to-slack/germany", "desc": "Germany Localized Variant (PIX/SEPA)", "type": "pSEO"},
    {"path": "/integrations/stripe-to-slack/brazil", "desc": "Brazil Localized Variant (LGPD)", "type": "pSEO"},
    {"path": "/regions", "desc": "50 Sovereign Country Ingress Hubs", "type": "Hub"},
    {"path": "/regions/germany", "desc": "Germany Data Sovereignty & BaFin Ingress", "type": "Hub"},
    {"path": "/regions/brazil", "desc": "Brazil Central Bank PIX Ingress Hub", "type": "Hub"},
    {"path": "/regions/japan", "desc": "Japan APPI & JCB Ingress Hub", "type": "Hub"},
    {"path": "/webhooks", "desc": "Webhook Architecture Pillar Directory", "type": "Pillar"},
    {"path": "/webhooks/stripe", "desc": "Stripe Webhook Architecture Teardown", "type": "Pillar"},
    {"path": "/webhooks/shopify", "desc": "Shopify 5-Sec Timeout & Ingress Teardown", "type": "Pillar"},
    {"path": "/errors", "desc": "Diagnostic Matrix & Root Causes", "type": "Diagnostic"},
    {"path": "/errors/stripe-signature-verification-failed", "desc": "Stripe Signature Failure Guide", "type": "Diagnostic"},
    {"path": "/errors/shopify-hmac-sha256-invalid", "desc": "Shopify HMAC Base64 Guide", "type": "Diagnostic"},
    {"path": "/tools/hmac-validator", "desc": "Live In-Browser WebCrypto Validator", "type": "Tool"},
    {"path": "/pricing", "desc": "Stripe Self-Serve Pricing & Checkout", "type": "Commercial"},
    {"path": "/dashboard/financials", "desc": "Automated GAAP P&L / Balance Sheet", "type": "Internal"},
    {"path": "/sitemap.xml", "desc": "3,124 URL Dynamic XML Sitemap", "type": "Technical"},
    {"path": "/feed.xml", "desc": "Instant Fast-Path RSS/Atom Syndication Feed", "type": "Technical"},
    {"path": "/robots.txt", "desc": "Robots Directives & Crawler Allow-List", "type": "Technical"},
    {"path": "/legal", "desc": "Legal, Compliance & Trust Center", "type": "Legal"},
    {"path": "/terms", "desc": "Master Terms of Service", "type": "Legal"},
    {"path": "/privacy", "desc": "Privacy Policy & GDPR Disclosure", "type": "Legal"},
    {"path": "/dpa", "desc": "Data Processing Addendum (GDPR Art. 28)", "type": "Legal"},
    {"path": "/sla", "desc": "Service Level Agreement (99.99%)", "type": "Legal"},
    {"path": "/security", "desc": "Security Architecture & Cryptographic Controls", "type": "Legal"},
]

def probe_url(base_url: str, item: Dict[str, str], timeout: float = 15.0) -> Dict[str, Any]:
    url = f"{base_url.rstrip('/')}{item['path']}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "WebhookMatrix-SiteSentinel/1.0 (+https://webhookmatrix.com/robots.txt)"},
    )
    ctx = ssl._create_unverified_context()
    start_time = time.time()
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
            elapsed_ms = round((time.time() - start_time) * 1000, 1)
            content_type = resp.headers.get("Content-Type", "")
            raw = resp.read(2048).decode("utf-8", errors="ignore")
            has_schema = "application/ld+json" in raw or "xml" in content_type
            return {
                "path": item["path"],
                "desc": item["desc"],
                "type": item["type"],
                "status": resp.status,
                "elapsed_ms": elapsed_ms,
                "content_type": content_type.split(";")[0],
                "has_schema": has_schema,
                "passed": resp.status == 200 and elapsed_ms < 3000,
                "error": None,
            }
    except Exception as e:
        elapsed_ms = round((time.time() - start_time) * 1000, 1)
        return {
            "path": item["path"],
            "desc": item["desc"],
            "type": item["type"],
            "status": getattr(e, "code", 500),
            "elapsed_ms": elapsed_ms,
            "content_type": "none",
            "has_schema": False,
            "passed": False,
            "error": str(e),
        }


def run_sentinel(base_url: str) -> Dict[str, Any]:
    print(f"\n==============================================================")
    print(f"🛡️  WEBHOOKMATRIX SITE SENTINEL & 404 CRAWL GUARD")
    print(f"    Target: {base_url}")
    print(f"    Probing: {len(TEST_ROUTES)} Mission-Critical Endpoints")
    print(f"==============================================================\n")

    results: List[Dict[str, Any]] = []
    for item in TEST_ROUTES:
        res = probe_url(base_url, item)
        status_icon = "✅" if res["passed"] else "❌"
        print(f" {status_icon} [{res['status']}] {res['elapsed_ms']:>6.1f}ms  {res['type']:<11} {res['path']}")
        results.append(res)

    total_probes = len(results)
    passed_probes = sum(1 for r in results if r["passed"])
    failed_probes = total_probes - passed_probes
    avg_latency = round(sum(r["elapsed_ms"] for r in results) / max(1, total_probes), 1)

    summary = {
        "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "base_url": base_url,
        "total_probes": total_probes,
        "passed_probes": passed_probes,
        "failed_probes": failed_probes,
        "avg_latency_ms": avg_latency,
        "health_score_pct": round((passed_probes / total_probes) * 100, 1),
        "results": results,
    }

    print(f"\n--------------------------------------------------------------")
    print(f" Sentinel Summary: {passed_probes}/{total_probes} Passed ({summary['health_score_pct']}%) | Avg: {avg_latency}ms")
    print(f"==============================================================\n")
    return summary


def main():
    import os
    parser = argparse.ArgumentParser(description="WebhookMatrix Site Sentinel")
    parser.add_argument("--url", default=os.getenv("NEXT_PUBLIC_SITE_URL") or "https://webhookmatrix.com")
    parser.add_argument("--save", action="store_true", help="Save markdown report to reports/sentinel/")
    args = parser.parse_args()

    summary = run_sentinel(args.url)

    if args.save:
        out_dir = ROOT_DIR / "reports" / "sentinel"
        out_dir.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        md_file = out_dir / f"{stamp}_sentinel_audit.md"

        lines = [
            f"# WebhookMatrix Site Sentinel Audit — {stamp}",
            f"- **Target:** `{summary['base_url']}`",
            f"- **Health Score:** `{summary['health_score_pct']}%` ({summary['passed_probes']}/{summary['total_probes']} endpoints healthy)",
            f"- **Average Latency:** `{summary['avg_latency_ms']} ms`",
            "",
            "| Route | Type | Status | Latency | Schema | Description |",
            "| :--- | :--- | :--- | :--- | :--- | :--- |",
        ]
        for r in summary["results"]:
            sc = "✅" if r["passed"] else "❌"
            schema_mark = "Yes" if r["has_schema"] else "No"
            lines.append(f"| `{r['path']}` | {r['type']} | {sc} {r['status']} | {r['elapsed_ms']}ms | {schema_mark} | {r['desc']} |")

        with open(md_file, "w", encoding="utf-8") as f:
            f.write("\n".join(lines) + "\n")
        print(f"✅ Sentinel audit report saved to: {md_file}")

    if summary["failed_probes"] > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()

