import type { Metadata } from "next";
import Link from "next/link";
import { REGIONS_CATALOG } from "@/lib/regions";
import { ERROR_GUIDES } from "@/lib/errors_data";
import { PROVIDER_PILLARS } from "@/lib/providers_data";
import { COMPARISONS } from "@/lib/comparisons_data";

export const metadata: Metadata = {
  title: "Webhook Architecture & Ingress Directory | WebhookMatrix",
  description: "Complete index of 3,124 sovereign B2B webhook integration blueprints, provider teardowns, error guides, and comparison matrices.",
  alternates: { canonical: "https://webhookmatrix.com/directory" },
};

export const revalidate = 3600;

export default function DirectoryPage() {
  const regions = Object.values(REGIONS_CATALOG);
  const errors = Object.values(ERROR_GUIDES);
  const providers = Object.values(PROVIDER_PILLARS);
  const comparisons = Object.values(COMPARISONS);

  return (
    <main className="mx-auto max-w-7xl px-6 py-12 space-y-12">
      <header className="max-w-3xl space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <span>Master Index &amp; Crawl Directory</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950">
          Webhook Architecture &amp; Ingress Directory
        </h1>
        <p className="text-sm sm:text-base text-slate-600">
          Structured index of all guaranteed delivery blueprints, diagnostic teardowns, and regional sovereign compliance hubs.
        </p>
      </header>

      {/* Provider Pillars */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900 border-b pb-2">SaaS Provider Ingress Pillars</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {providers.map((p) => (
            <Link key={p.slug} href={`/webhooks/${p.slug}`} className="rounded-xl border border-slate-200 bg-white p-5 hover:border-indigo-400 hover:shadow-md transition-all">
              <div className="font-bold text-slate-900">{p.name} Ingress</div>
              <p className="text-xs text-slate-500 mt-1 line-clamp-2">{p.tagline}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Competitive Comparisons */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900 border-b pb-2">Competitive Architecture Comparisons</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {comparisons.map((c) => (
            <Link key={c.slug} href={`/vs/${c.slug}`} className="rounded-xl border border-indigo-100 bg-indigo-50/20 p-5 hover:border-indigo-400 hover:shadow-md transition-all">
              <div className="font-bold text-slate-900">{c.title}</div>
              <p className="text-xs text-slate-600 mt-1">{c.tagline}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Error Diagnostics */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900 border-b pb-2">Root-Cause Diagnostic Guides</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {errors.map((e) => (
            <Link key={e.slug} href={`/errors/${e.slug}`} className="rounded-xl border border-slate-200 bg-white p-5 hover:border-rose-400 hover:shadow-md transition-all">
              <div className="font-bold text-slate-900">{e.title}</div>
              <p className="text-xs text-slate-500 mt-1">{e.symptom}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Sovereign Regions */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b pb-2">
          <h2 className="text-xl font-bold text-slate-900">50 Sovereign Country Ingress Hubs</h2>
          <Link href="/regions" className="text-xs font-semibold text-indigo-600 hover:underline">View All &rarr;</Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {regions.slice(0, 20).map((r) => (
            <Link key={r.slug} href={`/regions/${r.slug}`} className="rounded-lg border border-slate-200 bg-white p-3 hover:border-indigo-400 text-xs font-medium text-slate-800 transition-all flex items-center gap-2">
              <span className="text-base">{r.flag}</span>
              <span className="truncate">{r.name}</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
