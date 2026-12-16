#!/usr/bin/env python3
"""
WebhookMatrix Technical SEO Autopilot & Edge Pre-Warmer
========================================================
Executes technical SEO audits, validates OpenGraph Edge cards, checks Schema.org JSON-LD,
and pre-warms Edge CDN caches for Googlebot and Bingbot crawl speed optimization.

Part of the Master Technical SEO Suite (Barnes Enterprises LLC).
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
BASE_URL = "https://webhookmatrix.com"

AUDIT_PAGES: List[Dict[str, str]] = [
    {"url": f"{BASE_URL}/", "type": "Hero"},
    {"url": f"{BASE_URL}/integrations", "type": "Catalog"},
    {"url": f"{BASE_URL}/integrations/stripe-to-slack", "type": "Recipe"},
    {"url": f"{BASE_URL}/integrations/stripe-to-slack/germany", "type": "Localized-pSEO"},
    {"url": f"{BASE_URL}/integrations/stripe-to-slack/brazil", "type": "Localized-pSEO"},
    {"url": f"{BASE_URL}/regions/germany", "type": "Sovereign-Hub"},
    {"url": f"{BASE_URL}/regions/brazil", "type": "Sovereign-Hub"},
    {"url": f"{BASE_URL}/webhooks/stripe", "type": "Pillar"},
    {"url": f"{BASE_URL}/webhooks/shopify", "type": "Pillar"},
    {"url": f"{BASE_URL}/errors/stripe-signature-verification-failed", "type": "Diagnostic"},
    {"url": f"{BASE_URL}/tools/hmac-validator", "type": "Tool"},
    {"url": f"{BASE_URL}/pricing", "type": "Commercial"},
    {"url": f"{BASE_URL}/api/og?title=Stripe+to+Slack+Webhook+Delivery&badge=Germany", "type": "Edge-OG-Image"},
    {"url": f"{BASE_URL}/sitemap.xml", "type": "Sitemap"},
    {"url": f"{BASE_URL}/feed.xml", "type": "Syndication-Feed"},
    {"url": f"{BASE_URL}/robots.txt", "type": "Crawler-Policy"},
]


def audit_page(target: Dict[str, str], timeout: float = 15.0) -> Dict[str, Any]:
    url = target["url"]
    page_type = target["type"]
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Googlebot/2.1 (+http://www.google.com/bot.html)"},
    )
    ctx = ssl._create_unverified_context()
    start_time = time.time()
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
            status = resp.status
            content_type = resp.headers.get("Content-Type", "")
            raw = resp.read().decode("utf-8", errors="ignore")
            elapsed_ms = round((time.time() - start_time) * 1000, 1)

            has_jsonld = "application/ld+json" in raw
            has_canonical = "canonical" in raw
            has_og = "og:title" in raw or "og:image" in raw or page_type == "Edge-OG-Image"

            # 100-Point Audit Scoring
            score = 0
            if status == 200: score += 40
            if elapsed_ms < 1000: score += 20
            elif elapsed_ms < 2000: score += 10
            if has_jsonld or page_type in ["Edge-OG-Image", "Sitemap", "Syndication-Feed", "Crawler-Policy"]: score += 20
            if has_og: score += 10
            if has_canonical or page_type in ["Edge-OG-Image", "Sitemap", "Syndication-Feed", "Crawler-Policy"]: score += 10

            return {
                "url": url,
                "type": page_type,
                "status": status,
                "elapsed_ms": elapsed_ms,
                "content_type": content_type.split(";")[0],
                "score": score,
                "has_jsonld": has_jsonld,
                "has_og": has_og,
                "passed": score >= 80,
            }
    except Exception as e:
        elapsed_ms = round((time.time() - start_time) * 1000, 1)
        return {
            "url": url,
            "type": page_type,
            "status": getattr(e, "code", 500),
            "elapsed_ms": elapsed_ms,
            "content_type": "none",
            "score": 0,
            "has_jsonld": False,
            "has_og": False,
            "passed": False,
            "error": str(e),
        }

def run_seo_autopilot() -> Dict[str, Any]:
    print("\n==============================================================")
    print("🚀  WEBHOOKMATRIX TECHNICAL SEO AUTOPILOT & EDGE PRE-WARMER")
    print(f"    Target: {BASE_URL}")
    print(f"    Pages: {len(AUDIT_PAGES)} Key Edge Ingress Routes")
    print("==============================================================\n")

    results: List[Dict[str, Any]] = []
    for p in AUDIT_PAGES:
        res = audit_page(p)
        icon = "✅" if res["passed"] else "❌"
        path = p["url"].replace(BASE_URL, "") or "/"
        print(f" {icon} [{res['status']}] {res['score']:>3} pts | {res['elapsed_ms']:>6.1f}ms  {res['type']:<15} {path[:45]}")
        results.append(res)

    total = len(results)
    passed = sum(1 for r in results if r["passed"])
    avg_score = round(sum(r["score"] for r in results) / max(1, total), 1)
    avg_lat = round(sum(r["elapsed_ms"] for r in results) / max(1, total), 1)

    print(f"\n--------------------------------------------------------------")
    print(f" Overall SEO Health: {avg_score}/100 pts | {passed}/{total} Passed | Avg Latency: {avg_lat}ms")
    print("==============================================================\n")

    return {
        "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "total": total,
        "passed": passed,
        "avg_score": avg_score,
        "avg_latency_ms": avg_lat,
        "results": results,
    }


def main():
    parser = argparse.ArgumentParser(description="WebhookMatrix SEO Autopilot")
    parser.add_argument("--save", action="store_true", help="Save markdown report to reports/seo_autopilot/")
    args = parser.parse_args()

    audit = run_seo_autopilot()

    if args.save:
        out_dir = ROOT_DIR / "reports" / "seo_autopilot"
        out_dir.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        md_file = out_dir / f"{stamp}_seo_autopilot.md"

        lines = [
            f"# WebhookMatrix Technical SEO Autopilot Audit — {stamp}",
            f"- **SEO Audit Score:** `{audit['avg_score']}/100 pts`",
            f"- **Edge Latency Average:** `{audit['avg_latency_ms']} ms`",
            f"- **Healthy Landing Pages:** `{audit['passed']}/{audit['total']}`",
            "",
            "| Route | Type | Score | Status | Latency | JSON-LD | OpenGraph |",
            "| :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
        ]
        for r in audit["results"]:
            sc = "✅" if r["passed"] else "❌"
            path = r["url"].replace(BASE_URL, "") or "/"
            jld = "Yes" if r.get("has_jsonld") else "N/A"
            og = "Yes" if r.get("has_og") else "No"
            lines.append(f"| `{path[:45]}` | {r['type']} | **{r['score']} pts** | {sc} {r['status']} | {r['elapsed_ms']}ms | {jld} | {og} |")

        with open(md_file, "w", encoding="utf-8") as f:
            f.write("\n".join(lines) + "\n")
        print(f"✅ SEO Autopilot report saved to: {md_file}")


if __name__ == "__main__":
    main()

