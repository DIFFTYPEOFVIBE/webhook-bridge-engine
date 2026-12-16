"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { validateWebhookSignature, type ProviderKey, type ValidationResult } from "@/lib/hmac_crypto";

const SAMPLES: Record<ProviderKey, { s: string; h: string; p: string }> = {
  stripe: {
    s: "whsec_test_secret_demo",
    h: "t=1734316800,v1=5d41402abc4b2a76b9719d911017c592",
    p: JSON.stringify({ id: "evt_123", type: "payment_intent.succeeded" }, null, 2),
  },
  shopify: {
    s: "shpss_test_shopify_app_secret",
    h: "dGhpcyBpcyBhIHRlc3Qgc2lnbmF0dXJl",
    p: JSON.stringify({ id: 82098291194, total: "149.00" }, null, 2),
  },
  github: {
    s: "gh_webhook_secret_key_123",
    h: "sha256=d41d8cd98f00b204e9800998ecf8427e",
    p: JSON.stringify({ action: "opened", issue: { number: 42 } }, null, 2),
  },
  svix: {
    s: "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2",
    h: "v1,g0hM9ssE+OTPJTGtVAZElYLVo5J",
    p: JSON.stringify({ type: "user.created", data: { id: "user_1" } }, null, 2),
  },
  generic: {
    s: "my_custom_secret",
    h: "a591a6d40bf420404a011733cfb7b190d62c65bf0bcda32b57b277d9ad9f146e",
    p: JSON.stringify({ event: "order.completed", amount: 99.0 }, null, 2),
  },
};

export default function ValidatorClient() {
  const [provider, setProvider] = useState<ProviderKey>("stripe");
  const [secret, setSecret] = useState(SAMPLES.stripe.s);
  const [header, setHeader] = useState(SAMPLES.stripe.h);
  const [payload, setPayload] = useState(SAMPLES.stripe.p);
  const [result, setResult] = useState<ValidationResult | null>(null);

  const loadPreset = (k: ProviderKey) => {
    setProvider(k);
    setSecret(SAMPLES[k].s);
    setHeader(SAMPLES[k].h);
    setPayload(SAMPLES[k].p);
  };

  useEffect(() => {
    let active = true;
    validateWebhookSignature(provider, secret, header, payload).then((res) => {
      if (active) setResult(res);
    });
    return () => { active = false; };
  }, [provider, secret, header, payload]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {(["stripe", "shopify", "github", "svix", "generic"] as ProviderKey[]).map((p) => (
          <button
            key={p}
            onClick={() => loadPreset(p)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize border ${
              provider === p ? "bg-indigo-600 text-white border-indigo-600 shadow" : "bg-white text-slate-700 border-slate-200"
            }`}
          >
            {p === "svix" ? "Svix / Clerk" : p}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <label className="text-xs font-bold uppercase text-slate-700">Webhook Secret</label>
          <input
            type="text"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            className="w-full rounded border p-2 font-mono text-xs focus:outline-none"
          />

          <label className="block text-xs font-bold uppercase text-slate-700">Signature Header</label>
          <input
            type="text"
            value={header}
            onChange={(e) => setHeader(e.target.value)}
            className="w-full rounded border p-2 font-mono text-xs focus:outline-none"
          />

          <label className="block text-xs font-bold uppercase text-slate-700">Raw JSON Payload</label>
          <textarea
            rows={7}
            value={payload}
            onChange={(e) => setPayload(e.target.value)}
            className="w-full rounded border p-2 font-mono text-xs focus:outline-none"
          />
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold uppercase text-slate-500">Status</span>
              {result?.isValid ? (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">✓ Valid Signature</span>
              ) : result?.isTimestampExpired ? (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">⚠️ Expired Timestamp</span>
              ) : (
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800">✗ Signature Mismatch</span>
              )}
            </div>

            <div className="rounded bg-slate-50 p-3 border text-xs text-slate-700">
              <p className="font-bold text-slate-900 mb-0.5">Report:</p>
              <p>{result?.error || result?.diagnosis || "Verifying..."}</p>
            </div>

            {result?.computedSignature && (
              <div className="space-y-1.5 text-xs">
                <div><span className="text-slate-500 font-semibold">Computed:</span><p className="font-mono bg-slate-100 p-1.5 rounded truncate">{result.computedSignature}</p></div>
                <div><span className="text-slate-500 font-semibold">Expected:</span><p className="font-mono bg-slate-100 p-1.5 rounded truncate">{result.expectedSignature}</p></div>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-slate-950 p-5 text-white shadow-lg space-y-2">
            <h3 className="text-sm font-bold">Automate Webhook Ingress with WebhookMatrix</h3>
            <p className="text-xs text-slate-300">Stop debugging HMAC signatures manually. Ingest, verify, and retry webhooks automatically with sub-millisecond edge routing.</p>
            <Link href="/dashboard/endpoints/new" className="inline-block rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500">
              Start Free (10,000 Deliveries/mo) →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
