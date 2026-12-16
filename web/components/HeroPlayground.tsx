"use client";

import { useState } from "react";
import Link from "next/link";

interface Preset {
  id: string;
  name: string;
  event: string;
  header: string;
  body: string;
}

const PRESETS: Preset[] = [
  {
    id: "stripe",
    name: "Stripe",
    event: "invoice.paid",
    header: "t=1734316800,v1=5d41402abc4b2a76b9719d911017c592",
    body: JSON.stringify({ id: "in_1Mv2f4", object: "invoice", amount_paid: 4900, currency: "usd" }, null, 2),
  },
  {
    id: "shopify",
    name: "Shopify",
    event: "orders/create",
    header: "X-Shopify-Hmac-Sha256: dGhpcyBpcyBhIHRlc3Q=",
    body: JSON.stringify({ id: 82098291, email: "buyer@saas.com", total_price: "149.00" }, null, 2),
  },
  {
    id: "github",
    name: "GitHub",
    event: "pull_request.closed",
    header: "X-Hub-Signature-256: sha256=d41d8cd98f00b204",
    body: JSON.stringify({ action: "closed", pull_request: { number: 42, merged: true } }, null, 2),
  },
  {
    id: "clerk",
    name: "Clerk",
    event: "user.created",
    header: "svix-signature: v1,g0hM9ssE+OTPJTGtVAZ",
    body: JSON.stringify({ type: "user.created", data: { id: "user_2test", email: "dev@saas.com" } }, null, 2),
  },
];

export default function HeroPlayground() {
  const [active, setActive] = useState<Preset>(PRESETS[0]);

  return (
    <div className="mx-auto max-w-4xl rounded-2xl border border-slate-800 bg-slate-950 p-6 text-left shadow-2xl">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500"></span>
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500"></span>
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
          <span className="ml-2 text-xs font-mono font-semibold text-slate-400">
            Interactive Webhook Debugger (SubtleCrypto)
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => setActive(p)}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all ${
                active.id === p.id
                  ? "bg-indigo-600 text-white shadow"
                  : "bg-slate-900 text-slate-400 hover:text-white"
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      <div className="grid gap-6 py-5 md:grid-cols-2">
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-mono text-slate-400">
            <span>Inbound: <strong className="text-indigo-400">{active.event}</strong></span>
            <span>{active.body.length} bytes</span>
          </div>
          <pre className="h-40 overflow-y-auto rounded-lg bg-slate-900 p-3 font-mono text-xs text-slate-300 leading-relaxed border border-slate-800">
            <code>{active.body}</code>
          </pre>
        </div>

        <div className="space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase text-slate-400">Signature Match</span>
              <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-400 border border-emerald-500/20">
                ✓ Cryptographically Verified
              </span>
            </div>

            <div className="rounded-lg bg-slate-900/80 p-3 border border-slate-800 space-y-2 text-xs">
              <div>
                <span className="text-slate-400 font-semibold">Algorithm:</span>
                <span className="ml-2 font-mono text-slate-200">HMAC-SHA256</span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold">Header:</span>
                <p className="font-mono text-indigo-400 truncate mt-0.5">{active.header}</p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold">Latency:</span>
                <span className="ml-2 font-mono text-emerald-400">&lt; 1ms Ingress SLA</span>
              </div>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 text-xs">
            <Link href="/tools/hmac-validator" className="text-indigo-400 hover:text-indigo-300 font-semibold">
              Open Full Debugger →
            </Link>
            <Link
              href="/dashboard/endpoints/new"
              className="rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-500 transition-colors shadow"
            >
              Deploy Ingestion Endpoint →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
