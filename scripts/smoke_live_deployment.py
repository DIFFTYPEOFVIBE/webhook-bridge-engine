import argparse
import asyncio
import json
import os
import re
import sys
import time
from typing import Any
from urllib.parse import urljoin, urlparse

import httpx

LOC_PATTERN = re.compile(r"<loc>\s*(.*?)\s*</loc>", re.IGNORECASE | re.DOTALL)
INTEGRATION_PATH_PATTERN = re.compile(r"/integrations/([a-zA-Z0-9._-]+)")


def _resolve_base_url(cli_base_url: str | None) -> str:
    candidate = (
        cli_base_url
        or os.getenv("SMOKE_BASE_URL")
        or os.getenv("NEXT_PUBLIC_SITE_URL")
        or os.getenv("SITE_URL")
        or ""
    ).strip()
    if not candidate:
        raise ValueError(
            "Provide --base-url or set SMOKE_BASE_URL / NEXT_PUBLIC_SITE_URL / SITE_URL."
        )
    if not candidate.startswith(("http://", "https://")):
        candidate = f"https://{candidate}"
    return candidate.rstrip("/")


def _extract_integration_url(sitemap_xml: str, base_url: str, explicit_slug: str | None) -> str:
    if explicit_slug:
        clean_slug = explicit_slug.strip().lstrip("/")
        if clean_slug.startswith("integrations/"):
            return urljoin(f"{base_url}/", clean_slug)
        return f"{base_url}/integrations/{clean_slug}"

    locs = [m.group(1).strip() for m in LOC_PATTERN.finditer(sitemap_xml)]
    for loc in locs:
        parsed = urlparse(loc)
        match = INTEGRATION_PATH_PATTERN.search(parsed.path)
        if match:
            if parsed.scheme and parsed.netloc:
                return loc
            return urljoin(f"{base_url}/", loc.lstrip("/"))

    raise ValueError("No /integrations/<slug> URL found in /sitemap.xml; pass --slug explicitly.")



async def run_smoke_checks(
    base_url: str,
    slug: str | None = None,
    timeout_seconds: float = 10.0,
) -> tuple[bool, dict[str, Any]]:
    checks: dict[str, Any] = {}
    overall_ok = True

    async with httpx.AsyncClient(timeout=timeout_seconds, follow_redirects=True) as client:
        # 1. Health endpoint check
        t0 = time.perf_counter()
        try:
            resp = await client.get(f"{base_url}/healthz")
            elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
            payload = resp.json() if "json" in resp.headers.get("content-type", "") else {}
            health_ok = resp.status_code == 200 and payload.get("status") == "ok"
            checks["healthz"] = {
                "ok": health_ok,
                "url": f"{base_url}/healthz",
                "status_code": resp.status_code,
                "latency_ms": elapsed_ms,
                "status_field": payload.get("status"),
            }
        except Exception as exc:
            elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
            health_ok = False
            checks["healthz"] = {
                "ok": False,
                "url": f"{base_url}/healthz",
                "latency_ms": elapsed_ms,
                "error": f"{type(exc).__name__}: {str(exc)[:300]}",
            }
        overall_ok = overall_ok and health_ok

        # 2. Sitemap XML check
        t1 = time.perf_counter()
        sitemap_body = ""
        try:
            resp = await client.get(f"{base_url}/sitemap.xml")
            elapsed_ms = round((time.perf_counter() - t1) * 1000, 2)
            sitemap_body = resp.text
            has_xml_marker = "<urlset" in sitemap_body or "<sitemapindex" in sitemap_body or "<loc>" in sitemap_body
            sitemap_ok = resp.status_code == 200 and has_xml_marker
            checks["sitemap_xml"] = {
                "ok": sitemap_ok,
                "url": f"{base_url}/sitemap.xml",
                "status_code": resp.status_code,
                "latency_ms": elapsed_ms,
                "bytes": len(sitemap_body.encode("utf-8")),
            }
        except Exception as exc:
            elapsed_ms = round((time.perf_counter() - t1) * 1000, 2)
            sitemap_ok = False
            checks["sitemap_xml"] = {
                "ok": False,
                "url": f"{base_url}/sitemap.xml",
                "latency_ms": elapsed_ms,
                "error": f"{type(exc).__name__}: {str(exc)[:300]}",
            }
        overall_ok = overall_ok and sitemap_ok

        # 3. Integration recipe page check
        t2 = time.perf_counter()
        try:
            target_url = _extract_integration_url(sitemap_body, base_url, slug)
            resp = await client.get(target_url)
            elapsed_ms = round((time.perf_counter() - t2) * 1000, 2)
            html_body = resp.text
            page_ok = resp.status_code == 200 and len(html_body.strip()) > 0
            checks["integration_page"] = {
                "ok": page_ok,
                "url": target_url,
                "status_code": resp.status_code,
                "latency_ms": elapsed_ms,
                "bytes": len(html_body.encode("utf-8")),
            }
        except Exception as exc:
            elapsed_ms = round((time.perf_counter() - t2) * 1000, 2)
            page_ok = False
            checks["integration_page"] = {
                "ok": False,
                "slug": slug,
                "latency_ms": elapsed_ms,
                "error": f"{type(exc).__name__}: {str(exc)[:300]}",
            }
        overall_ok = overall_ok and page_ok

    return overall_ok, {"base_url": base_url, "passed": overall_ok, "checks": checks}


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Run post-deployment smoke checks against /healthz, /sitemap.xml, and /integrations/[slug]."
    )
    parser.add_argument(
        "--base-url",
        default=None,
        help="Target deployment base URL (defaults to SMOKE_BASE_URL, NEXT_PUBLIC_SITE_URL, or SITE_URL).",
    )
    parser.add_argument(
        "--slug",
        default=None,
        help="Optional integration slug to check (auto-discovered from /sitemap.xml if omitted).",
    )
    parser.add_argument(
        "--timeout",
        type=float,
        default=10.0,
        help="Per-request timeout in seconds.",
    )
    return parser.parse_args()


async def main() -> int:
    args = _parse_args()
    base_url = _resolve_base_url(args.base_url)
    passed, report = await run_smoke_checks(
        base_url=base_url,
        slug=args.slug,
        timeout_seconds=args.timeout,
    )
    print(json.dumps(report, indent=2))
    return 0 if passed else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))

