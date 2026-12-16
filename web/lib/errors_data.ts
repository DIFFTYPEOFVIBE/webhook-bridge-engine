export interface ErrorGuide {
  slug: string;
  title: string;
  errorCode: string;
  sourceService: string;
  symptom: string;
  rootCause: string;
  fixCode: string;
  faqList: { question: string; answer: string }[];
  howToSteps: { name: string; text: string }[];
}

export const ERROR_GUIDES: Record<string, ErrorGuide> = {
  "stripe-signature-verification-failed": {
    slug: "stripe-signature-verification-failed",
    title: "How to Fix 'Stripe Webhook Signature Verification Failed'",
    errorCode: "stripe.error.SignatureVerificationError",
    sourceService: "Stripe",
    symptom: "HTTP 400 Bad Request: 'No signatures found matching the expected signature for payload'.",
    rootCause: "Parsing or formatting raw JSON alters request byte order, breaking HMAC-SHA256 signature verification.",
    fixCode: `# Python FastAPI: Preserve raw bytes for Stripe HMAC verification
from fastapi import FastAPI, Header, HTTPException, Request
import stripe

@app.post("/webhook")
async def stripe_webhook(request: Request, stripe_signature: str = Header(None)):
    raw_body = await request.body() # MUST use raw bytes
    try:
        event = stripe.Webhook.construct_event(raw_body, stripe_signature, "whsec_YOUR_SECRET")
        return {"status": "success"}
    except stripe.error.SignatureVerificationError:
        raise HTTPException(status_code=400, detail="Invalid signature")`,
    howToSteps: [
      { name: "Verify Signing Secret", text: "Ensure your signing secret starts with 'whsec_' and matches the Stripe Dashboard." },
      { name: "Preserve Raw Bytes", text: "Read raw request bytes before JSON body parsing middleware executes." },
      { name: "Synchronize System Time", text: "Ensure server clock is synced via NTP within Stripe's 300-second tolerance." },
    ],
    faqList: [
      { question: "Why does Stripe signature verification fail locally?", answer: "Stripe CLI generates a temporary secret ('whsec_...'). Pass that temporary secret during testing." },
      { question: "How does WebhookMatrix solve this?", answer: "WebhookMatrix verifies HMAC signatures on domestic edge nodes before queuing events." },
    ],
  },
  "shopify-hmac-sha256-invalid": {
    slug: "shopify-hmac-sha256-invalid",
    title: "How to Fix 'Shopify Webhook HMAC SHA256 Signature Verification Failed'",
    errorCode: "X-Shopify-Hmac-Sha256 Mismatch",
    sourceService: "Shopify",
    symptom: "Inbound Shopify order or refund notifications fail validation with HTTP 401 Unauthorized.",
    rootCause: "Shopify computes Base64-encoded HMAC-SHA256 over raw UTF-8 bytes. Re-serializing JSON alters the hash.",
    fixCode: `# Python: Validate Shopify HMAC-SHA256 Base64 digest
import base64, hashlib, hmac

def verify_shopify_webhook(raw_body: bytes, hmac_header: str, secret: str) -> bool:
    computed = base64.b64encode(
        hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).digest()
    ).decode("utf-8")
    return hmac.compare_digest(computed, hmac_header)`,
    howToSteps: [
      { name: "Extract Header", text: "Read the 'X-Shopify-Hmac-Sha256' request header." },
      { name: "Compute Base64 Digest", text: "Compute HMAC-SHA256 over raw bytes and encode into Base64." },
      { name: "Use Constant-Time Comparison", text: "Use hmac.compare_digest to prevent timing attacks." },
    ],
    faqList: [
      { question: "Which secret does Shopify use?", answer: "App webhooks use the App Secret Key; manual webhooks use the secret in Settings > Notifications." },
    ],
  },
  "http-429-too-many-requests-webhook": {
    slug: "http-429-too-many-requests-webhook",
    title: "How to Prevent Webhook Dropping from HTTP 429 Too Many Requests",
    errorCode: "HTTP 429 Rate Limit Exceeded",
    sourceService: "All Providers",
    symptom: "Downstream API rate limits during sales bursts, dropping inbound webhooks into dead-letters.",
    rootCause: "Downstream CRMs or databases enforce rate caps. Unbuffered webhooks fail after quick consecutive retries.",
    fixCode: `# Capped Exponential Backoff with Jitter for HTTP 429
import random

def compute_backoff(attempt: int, base_seconds: float = 30.0) -> float:
    nominal = min(base_seconds * (2 ** (attempt - 1)), 3600.0)
    return nominal * random.uniform(0.75, 1.25)`,
    howToSteps: [
      { name: "Acknowledge Ingress Immediately", text: "Acknowledge inbound webhooks with HTTP 202 before triggering database writes." },
      { name: "Apply Randomized Jitter", text: "Randomize retry backoff delay between 75% and 125% to avoid thundering herd spikes." },
    ],
    faqList: [
      { question: "Will Stripe disable my webhook on 429s?", answer: "Yes. If an endpoint rate limits for several hours, Stripe marks it failing and auto-disables it." },
    ],
  },
  "http-504-gateway-timeout-webhook": {
    slug: "http-504-gateway-timeout-webhook",
    title: "How to Fix HTTP 504 Gateway Timeout on Inbound Webhooks",
    errorCode: "HTTP 504 Gateway Timeout",
    sourceService: "All Providers",
    symptom: "Provider drops delivery after waiting 10–20 seconds for your server to finish heavy tasks.",
    rootCause: "Synchronously generating PDFs, querying slow APIs, or sending emails inside the webhook handler blocks the response thread.",
    fixCode: `# Decouple Webhook Ingestion from Processing
async def ingest_fast(payload: dict):
    delivery_id = await db.insert_pending_job(payload)
    return {"accepted": True, "delivery_id": delivery_id} # Returns in <10ms`,
    howToSteps: [
      { name: "Return 200/202 Immediately", text: "Queue the event in PostgreSQL and return HTTP 202 within 50ms." },
      { name: "Process in Background", text: "Run heavy processing inside a dedicated asynchronous background worker." },
    ],
    faqList: [
      { question: "What is Stripe's timeout limit?", answer: "Stripe requires an HTTP response within 16 seconds before marking the attempt timed out." },
    ],
  },
};
