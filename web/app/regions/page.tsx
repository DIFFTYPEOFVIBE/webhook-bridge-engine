import type { Metadata } from "next";
import Link from "next/link";
import { REGIONS_CATALOG } from "@/lib/regions";

export const metadata: Metadata = {
  title: "Global Webhook Routing & Compliance Hubs | WebhookMatrix",
  description:
    "Explore regional webhook delivery benchmarks, data sovereignty compliance (GDPR, LGPD, APPI, SOC2), and local payment rails across 6 global hubs.",
  alternates: {
    canonical: "https://webhookmatrix.com/regions",
  },
};

export default function RegionsDirectoryPage() {
  const regions = Object.values(REGIONS_CATALOG);

  return (
    <div className="mx-auto max-w-7xl px-6 py-16 space-y-12">
      <header className="border-b pb-8 max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700 mb-4">
          <span>Global Ingress &amp; Compliance Hubs</span>
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
          Regional Webhook Delivery &amp; Sovereign Data Routing
        </h1>
        <p className="mt-4 text-lg text-slate-600 leading-relaxed">
          Downstream payment webhooks differ across borders. WebhookMatrix normalizes asynchronous local payment rails, enforces sovereign data boundaries (GDPR, LGPD, RBI), and delivers sub-10ms edge ingress worldwide.
        </p>
      </header>

      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {regions.map((region) => (
          <article
            key={region.slug}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 shadow-sm hover:border-indigo-400 hover:shadow-md transition-all"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-3xl">{region.flag}</span>
                <span className="inline-flex items-center rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                  {region.edgeLatencyMs}ms Edge
                </span>
              </div>

              <div>
                <h2 className="text-xl font-bold text-slate-950 hover:text-indigo-600 transition-colors">
                  <Link href={`/regions/${region.slug}`}>
                    {region.name}
                  </Link>
                </h2>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mt-1">
                  Hub: {region.regionHub}
                </p>
              </div>

              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                <p className="font-semibold text-slate-900">{region.complianceTitle}</p>
                <p className="mt-1 line-clamp-2">{region.complianceSummary}</p>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Local Rails &amp; Events:
                </p>
                <ul className="text-xs text-slate-600 list-disc list-inside space-y-0.5">
                  {region.localRails.map((rail) => (
                    <li key={rail} className="truncate">{rail}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-6 border-t mt-6 flex items-center justify-between text-xs font-semibold">
              <Link
                href={`/regions/${region.slug}`}
                className="text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
              >
                Inspect regional architecture →
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
