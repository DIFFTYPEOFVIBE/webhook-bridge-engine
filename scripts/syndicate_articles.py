#!/usr/bin/env python3
"""
WebhookMatrix Article Syndication Engine
========================================
Publishes technical webhook teardowns and troubleshooting guides to developer platforms
(Dev.to, Hashnode) with automatic canonical URL tagging to transfer high-domain-authority
link equity back to https://webhookmatrix.com without duplicate-content penalties.

Environment Variables:
  - DEVTO_API_KEY: Personal API key from https://dev.to/settings/extensions
  - HASHNODE_ACCESS_TOKEN: Developer token from https://hashnode.com/settings/developer
  - HASHNODE_PUBLICATION_ID: ID of your Hashnode blog/publication
"""

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List

STATE_FILE = Path(__file__).resolve().parent.parent / "data" / "syndicated_articles.json"
BASE_URL = "https://webhookmatrix.com"

# Articles defined here
ARTICLES: List[Dict[str, Any]] = [
    {
        "slug": "stripe-signature-verification-failed",
        "title": "How to Fix 'Stripe Webhook Signature Verification Failed' in FastAPI & Next.js",
        "canonical_url": f"{BASE_URL}/errors/stripe-signature-verification-failed",
        "tags": ["webhooks", "stripe", "python", "javascript"],
        "description": "Root-cause analysis and code fixes for the dreaded stripe.error.SignatureVerificationError HTTP 400 Bad Request.",
        "content_markdown": f"""# How to Fix 'Stripe Webhook Signature Verification Failed'

If your webhook listener returns `HTTP 400 Bad Request: No signatures found matching the expected signature for payload`, you have encountered the most common webhook integration trap: **raw request body mutation**.

When Stripe dispatches an event, it signs the exact raw UTF-8 payload bytes combined with a Unix timestamp. If your web framework parses JSON before the cryptographic HMAC runs, slight changes in key order or whitespace invalidate the signature.

## 🔬 The Root Cause

Stripe signs headers using `Stripe-Signature`:
`t=1734200000,v1=9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08`

The signature is computed as:
`HMAC-SHA256(key = whsec_..., message = timestamp + "." + raw_body_bytes)`

If your web server parses JSON before verification (e.g. `bodyParser.json()` in Express or automatic Pydantic models in FastAPI), re-serializing that payload back to bytes almost never matches the original wire format.

## 🛠️ The Solution (Python / FastAPI)

Read `await request.body()` directly before letting any Pydantic model parse it:

```python
from fastapi import FastAPI, Header, HTTPException, Request
import stripe

app = FastAPI()
STRIPE_SECRET = "whsec_YOUR_SIGNING_SECRET"

@app.post("/api/webhooks/stripe")
async def stripe_webhook(request: Request, stripe_signature: str = Header(None)):
    raw_body = await request.body()
    try:
        event = stripe.Webhook.construct_event(
            payload=raw_body,
            sig_header=stripe_signature,
            secret=STRIPE_SECRET,
            tolerance=300
        )
    except stripe.error.SignatureVerificationError as e:
        raise HTTPException(status_code=400, detail=f"Invalid signature: {{e}}")
    return {{"status": "received", "event_id": event["id"]}}
```

## 🛠️ The Solution (Next.js App Router)

Use `await req.text()` instead of `await req.json()`:

```typescript
import {{ NextRequest, NextResponse }} from 'next/server';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(req: NextRequest) {{
  const rawBody = await req.text();
  const signature = req.headers.get('stripe-signature');
  if (!signature) return NextResponse.json({{ error: 'Missing signature' }}, {{ status: 400 }});

  try {{
    const event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
    return NextResponse.json({{ received: true, id: event.id }});
  }} catch (err: any) {{
    return NextResponse.json({{ error: err.message }}, {{ status: 400 }});
  }}
}}
```

## 🧰 Free Signature Debugger

If you want to verify your HMAC signatures right now without triggering live Stripe charges, check out the free [WebhookMatrix HMAC Signature Validator]({BASE_URL}/tools/hmac-validator). It computes and verifies Stripe, Shopify, GitHub, and Svix HMACs directly in your browser.
""",
    },
    {
        "slug": "shopify-hmac-sha256-invalid",
        "title": "Shopify Webhook HMAC-SHA256 Verification in Python & Node.js",
        "canonical_url": f"{BASE_URL}/errors/shopify-hmac-sha256-invalid",
        "tags": ["shopify", "webhooks", "security", "ecommerce"],
        "description": "How to verify Shopify X-Shopify-Hmac-Sha256 headers with Base64 encoding and timing-attack-safe comparison.",
        "content_markdown": f"""# Shopify Webhook HMAC-SHA256 Verification

Shopify secures webhook notifications with the `X-Shopify-Hmac-Sha256` header. Unlike GitHub (which formats signatures as hex `sha256=HEX`), Shopify encodes its HMAC-SHA256 digest into **Base64**. Comparing raw hex hashes will cause incoming orders to fail validation.

## 💻 Python Implementation

```python
import base64, hashlib, hmac

def verify_shopify_webhook(raw_body: bytes, hmac_header: str, secret: str) -> bool:
    computed = base64.b64encode(
        hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).digest()
    ).decode("utf-8")
    return hmac.compare_digest(computed, hmac_header)
```

## ⚠️ Shopify 5-Second Response Limit

Shopify enforces a strict **5-second timeout**. If your server takes longer than 5 seconds to respond, Shopify terminates the connection and flags the delivery as failed. After 19 consecutive failures, Shopify permanently deletes the webhook subscription.

Check out [WebhookMatrix]({BASE_URL}) and our free [HMAC Signature Debugger]({BASE_URL}/tools/hmac-validator) for guaranteed-delivery ingress!
""",
    },
]

def load_state() -> Dict[str, Any]:
    if STATE_FILE.exists():
        try:
            with open(STATE_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return {}
    return {}


def save_state(state: Dict[str, Any]) -> None:
    STATE_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(STATE_FILE, "w", encoding="utf-8") as f:
        json.dump(state, f, indent=2)


def publish_to_devto(article: Dict[str, Any], api_key: str, publish_live: bool = False) -> Dict[str, Any]:
    """Publishes an article to Dev.to with canonical_url."""
    url = "https://dev.to/api/articles"
    payload = {
        "article": {
            "title": article["title"],
            "published": publish_live,
            "body_markdown": article["content_markdown"],
            "tags": article["tags"],
            "canonical_url": article["canonical_url"],
            "description": article["description"],
        }
    }
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "api-key": api_key,
            "Content-Type": "application/json",
            "User-Agent": "WebhookMatrix-Syndicator/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def publish_to_hashnode(
    article: Dict[str, Any], token: str, publication_id: str, publish_live: bool = False
) -> Dict[str, Any]:
    """Publishes an article to Hashnode GraphQL API with originalArticleURL."""
    url = "https://gql.hashnode.com"
    mutation = """
    mutation PublishPost($input: PublishPostInput!) {
      publishPost(input: $input) {
        post {
          id
          title
          url
        }
      }
    }
    """
    input_vars = {
        "title": article["title"],
        "subtitle": article["description"],
        "publicationId": publication_id,
        "contentMarkdown": article["content_markdown"],
        "originalArticleURL": article["canonical_url"],
        "tags": [{"slug": t, "name": t.capitalize()} for t in article["tags"][:5]],
    }
    payload = {"query": mutation, "variables": {"input": input_vars}}
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "Authorization": token,
            "Content-Type": "application/json",
            "User-Agent": "WebhookMatrix-Syndicator/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        raw = resp.read().decode("utf-8")
        if raw.strip().startswith("<!DOCTYPE") or "<html" in raw:
            return {"error": "Hashnode GraphQL API requires a Pro subscription on the publication."}
        try:
            return json.loads(raw)
        except Exception:
            return {"error": "Non-JSON response from Hashnode"}



def main():
    parser = argparse.ArgumentParser(description="WebhookMatrix Multi-Platform Article Syndicator")
    parser.add_argument("--dry-run", action="store_true", help="Preview generated content without making API calls")
    parser.add_argument("--publish", action="store_true", help="Publish articles live (defaults to draft if omitted)")
    parser.add_argument("--target", choices=["devto", "hashnode", "all"], default="all", help="Target platform")
    parser.add_argument("--slug", help="Syndicate specific article slug or all if omitted")
    args = parser.parse_args()

    devto_key = os.getenv("DEVTO_API_KEY")
    hashnode_token = os.getenv("HASHNODE_ACCESS_TOKEN")
    hashnode_pub_id = os.getenv("HASHNODE_PUBLICATION_ID")

    state = load_state()

    selected_articles = [
        a for a in ARTICLES if (not args.slug or a["slug"] == args.slug)
    ]

    print("\n==================================================")
    print("🚀 WebhookMatrix Content Syndication Engine")
    print(f"   Target: {args.target.upper()}")
    print(f"   Status: {'LIVE / PUBLISHED' if args.publish else 'DRAFT / PREVIEW'}")
    print(f"   Articles queued: {len(selected_articles)}")
    print("==================================================\n")

    for article in selected_articles:
        slug = article["slug"]
        print(f"📄 Processing: {article['title']}")
        print(f"   Canonical URL: {article['canonical_url']}")
        print(f"   Tags: {', '.join(article['tags'])}")

        if args.dry_run:
            print("   [DRY-RUN] Preview generated successfully.")
            preview = "\n".join(article["content_markdown"].strip().split("\n")[:4])
            print("   " + preview.replace("\n", "\n   "))
            print("")
            continue

        # Target: Dev.to
        if args.target in ["devto", "all"]:
            devto_record = state.get("devto", {}).get(slug)
            if devto_record:
                print(f"   [Dev.to] Already syndicated at: {devto_record.get('url')}")
            elif not devto_key:
                print("   [Dev.to] Skipped: DEVTO_API_KEY environment variable not set.")
            else:
                try:
                    res = publish_to_devto(article, devto_key, publish_live=args.publish)
                    art_url = res.get("url") or res.get("canonical_url")
                    print(f"   [Dev.to] ✅ Successfully published: {art_url}")
                    state.setdefault("devto", {})[slug] = {
                        "url": art_url,
                        "published_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                        "id": res.get("id"),
                    }
                    save_state(state)
                except urllib.error.HTTPError as e:
                    print(f"   [Dev.to] ❌ Failed: HTTP {e.code} - {e.read().decode('utf-8')}")

        # Target: Hashnode
        if args.target in ["hashnode", "all"]:
            hash_record = state.get("hashnode", {}).get(slug)
            if hash_record:
                print(f"   [Hashnode] Already syndicated at: {hash_record.get('url')}")
            elif not hashnode_token or not hashnode_pub_id:
                print("   [Hashnode] Skipped: HASHNODE_ACCESS_TOKEN or HASHNODE_PUBLICATION_ID not set.")
            else:
                try:
                    res = publish_to_hashnode(article, hashnode_token, hashnode_pub_id, publish_live=args.publish)
                    if res.get("error"):
                        print(f"   [Hashnode] ℹ️ Notice: {res['error']}")
                    else:
                        post_data = res.get("data", {}).get("publishPost", {}).get("post", {})
                        post_url = post_data.get("url")
                        if post_url:
                            print(f"   [Hashnode] ✅ Successfully published: {post_url}")
                            state.setdefault("hashnode", {})[slug] = {
                                "url": post_url,
                                "published_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                                "id": post_data.get("id"),
                            }
                            save_state(state)
                        else:
                            print(f"   [Hashnode] Response: {res}")
                except Exception as e:
                    print(f"   [Hashnode] ❌ Failed: {e}")

        print("")

    print("🏁 Syndication processing complete.\n")


if __name__ == "__main__":
    main()

