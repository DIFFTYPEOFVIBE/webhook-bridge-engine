import argparse
import asyncio
import json
import os
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import httpx

REPO_ROOT = Path(__file__).resolve().parent.parent

try:
    from dotenv import load_dotenv
    load_dotenv(dotenv_path=REPO_ROOT / ".env", override=False)
except ImportError:
    pass

DEFAULT_INDEXNOW_ENDPOINT = os.getenv("INDEXNOW_ENDPOINT", "https://www.bing.com/indexnow")
MAX_URLS_PER_BATCH = 10_000


def extract_urls_from_sitemap_xml(xml_content: str) -> list[str]:
    """Parse XML sitemap content and return list of unique <loc> URLs."""
    urls: list[str] = []
    try:
        root = ET.fromstring(xml_content)
        for elem in root.iter():
            tag_name = elem.tag.split("}")[-1] if "}" in elem.tag else elem.tag
            if tag_name == "loc" and elem.text:
                loc = elem.text.strip()
                if loc and loc.startswith(("http://", "https://")):
                    urls.append(loc)
    except ET.ParseError:
        import re
        matches = re.findall(r"<loc>(https?://[^<]+)</loc>", xml_content, re.IGNORECASE)
        urls = [m.strip() for m in matches if m.strip()]

    seen = set()
    deduped = []
    for u in urls:
        if u not in seen:
            seen.add(u)
            deduped.append(u)
    return deduped


def extract_host(url: str) -> str:
    parsed = urlparse(url)
    return parsed.netloc or parsed.path.split("/")[0]


async def fetch_sitemap_urls(sitemap_url: str, client: httpx.AsyncClient | None = None) -> list[str]:
    owns_client = client is None
    c = client or httpx.AsyncClient(timeout=30.0, follow_redirects=True)
    try:
        resp = await c.get(sitemap_url)
        resp.raise_for_status()
        return extract_urls_from_sitemap_xml(resp.text)


    finally:
        if owns_client:
            await c.aclose()


async def submit_sitemap_batches(
    sitemap_url: str,
    api_key: str,
    key_location: str | None = None,
    endpoint: str = DEFAULT_INDEXNOW_ENDPOINT,
    batch_size: int = 500,
    dry_run: bool = False,
    timeout: float = 30.0,
) -> dict[str, Any]:
    effective_batch_size = max(1, min(batch_size, MAX_URLS_PER_BATCH))

    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
        print(f"[submit_sitemap] Fetching sitemap from {sitemap_url}...")
        urls = await fetch_sitemap_urls(sitemap_url, client=client)
        total_urls = len(urls)
        print(f"[submit_sitemap] Discovered {total_urls} unique URLs in sitemap.")

        if not urls:
            return {
                "total_urls": 0, "batches_total": 0, "batches_succeeded": 0,
                "batches_failed": 0, "urls_submitted": 0, "urls_failed": 0, "endpoint": endpoint,
            }

        first_host = extract_host(urls[0])
        resolved_key_location = key_location or f"https://{first_host}/{api_key}.txt"

        batches_succeeded = 0
        batches_failed = 0
        urls_submitted = 0
        urls_failed = 0
        batch_details = []
        total_batches = (total_urls + effective_batch_size - 1) // effective_batch_size

        for i in range(0, total_urls, effective_batch_size):
            chunk = urls[i : i + effective_batch_size]
            batch_num = (i // effective_batch_size) + 1
            payload = {
                "host": first_host,
                "key": api_key,
                "keyLocation": resolved_key_location,
                "urlList": chunk,
            }

            if dry_run:
                print(f"[submit_sitemap][DRY RUN] Batch {batch_num}/{total_batches}: {len(chunk)} URLs -> {endpoint}")
                batches_succeeded += 1
                urls_submitted += len(chunk)
                batch_details.append({"batch_number": batch_num, "url_count": len(chunk), "status_code": 200, "status": "dry_run"})
                continue

            try:
                resp = await client.post(endpoint, json=payload, headers={"Content-Type": "application/json; charset=utf-8"})
                if resp.status_code in (200, 202):
                    batches_succeeded += 1
                    urls_submitted += len(chunk)
                    print(f"[submit_sitemap] Batch {batch_num}/{total_batches} ({len(chunk)} URLs): SUCCESS HTTP {resp.status_code}")
                    batch_details.append({"batch_number": batch_num, "url_count": len(chunk), "status_code": resp.status_code, "status": "success"})
                else:
                    batches_failed += 1
                    urls_failed += len(chunk)
                    print(f"[submit_sitemap] Batch {batch_num}/{total_batches} ({len(chunk)} URLs): FAILED HTTP {resp.status_code} - {resp.text[:200]}", file=sys.stderr)
                    batch_details.append({"batch_number": batch_num, "url_count": len(chunk), "status_code": resp.status_code, "error": resp.text[:500], "status": "failed"})
            except httpx.HTTPError as exc:
                batches_failed += 1
                urls_failed += len(chunk)
                print(f"[submit_sitemap] Batch {batch_num}/{total_batches} ({len(chunk)} URLs): EXCEPTION {type(exc).__name__}: {exc}", file=sys.stderr)
                batch_details.append({"batch_number": batch_num, "url_count": len(chunk), "status_code": None, "error": str(exc), "status": "failed"})

    return {
        "total_urls": total_urls,
        "batches_total": total_batches,
        "batches_succeeded": batches_succeeded,
        "batches_failed": batches_failed,
        "urls_submitted": urls_submitted,
        "urls_failed": urls_failed,
        "endpoint": endpoint,
        "batches": batch_details,
    }


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Fetch sitemap.xml and submit all URLs in batches to Bing / IndexNow.")
    site_url_env = os.getenv("NEXT_PUBLIC_SITE_URL") or os.getenv("SITE_URL") or "https://webhookmatrix.com"
    default_sitemap = f"{site_url_env.rstrip('/')}/sitemap.xml"

    parser.add_argument("--sitemap-url", type=str, default=default_sitemap, help="URL of XML sitemap.")
    parser.add_argument("--endpoint", type=str, default=DEFAULT_INDEXNOW_ENDPOINT, help="IndexNow submission endpoint.")
    parser.add_argument("--batch-size", type=int, default=500, help="Number of URLs per batch (default: 500).")
    parser.add_argument("--key", type=str, default=os.getenv("INDEXNOW_KEY"), help="IndexNow API key.")
    parser.add_argument("--key-location", type=str, default=os.getenv("INDEXNOW_KEY_LOCATION"), help="IndexNow keyLocation URL.")
    parser.add_argument("--dry-run", action="store_true", help="Parse sitemap without posting.")
    return parser.parse_args(argv)


async def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    if not args.key and not args.dry_run:
        print("Error: INDEXNOW_KEY is not defined in environment or arguments.", file=sys.stderr)
        return 1

    summary = await submit_sitemap_batches(
        sitemap_url=args.sitemap_url,
        api_key=args.key or "dry-run-key",
        key_location=args.key_location,
        endpoint=args.endpoint,
        batch_size=args.batch_size,
        dry_run=args.dry_run,
    )

    print("\n--- Summary ---")
    print(json.dumps({k: v for k, v in summary.items() if k != "batches"}, indent=2))
    return 1 if summary["batches_failed"] > 0 else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
