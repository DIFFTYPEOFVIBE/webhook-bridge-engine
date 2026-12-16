import type { Metadata } from "next";
import Link from "next/link";
import { PROVIDER_PILLARS } from "@/lib/providers_data";

export const metadata: Metadata = {
  title: "SaaS Webhook Architecture & Reliability Guides | WebhookMatrix",
  description:
    "Authoritative developer guides on webhook retry schedules, HMAC signature verification, timeout limits, and failure recovery for Stripe, Shopify, GitHub, and Clerk.",
  alternates: { canonical: "https://webhookmatrix.com/webhooks" },
};

export default function WebhooksDirectoryPage() {
  const pillars = Object.values(PROVIDER_PILLARS);

  return (
    <div className="mx-auto max-w-6xl px-6 py-14 space-y-12">
      <header className="border-b pb-8 max-w-3xl space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <span>Provider Ingress Standards</span>
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
          SaaS Webhook Architecture Guides
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          Deep technical teardowns of webhook retry algorithms, signing headers, timeout limits, and zero-drop ingress architectures for major SaaS platforms.
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        {pillars.map((pillar) => (
          <article
            key={pillar.slug}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-indigo-400 hover:shadow-md transition-all"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xl font-bold text-slate-950">{pillar.name}</span>
                <span className="rounded bg-indigo-50 px-2.5 py-0.5 text-xs font-mono font-semibold text-indigo-700">
                  {pillar.timeoutSeconds}s Timeout
                </span>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">{pillar.tagline}</p>

              <div className="rounded-lg bg-slate-50 p-3 border text-xs space-y-1.5 text-slate-600">
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold">Header:</span>
                  <span className="font-mono text-slate-800">{pillar.signatureHeader}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold">Retry Window:</span>
                  <span className="font-semibold text-slate-800">{pillar.retryWindowHours} Hours ({pillar.maxAttempts} Attempts)</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t mt-4 flex items-center justify-between text-xs font-semibold text-indigo-600">
              <Link href={`/webhooks/${pillar.slug}`}>
                Read {pillar.name} architecture guide →
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
