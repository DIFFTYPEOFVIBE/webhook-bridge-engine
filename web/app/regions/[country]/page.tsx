import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { REGIONS_CATALOG } from "@/lib/regions";

export const revalidate = 3600;

export function generateStaticParams() {
  return Object.keys(REGIONS_CATALOG).map((slug) => ({ country: slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ country: string }> }): Promise<Metadata> {
  const { country } = await params;
  const region = REGIONS_CATALOG[country.toLowerCase().trim()];
  if (!region) return { title: "Region Not Found" };
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://webhookmatrix.com").replace(/\/+$/, "");
  return {
    title: `${region.name} Webhook Ingestion & Compliance | WebhookMatrix`,
    description: `Deploy guaranteed webhook delivery in ${region.name} with ${region.regionHub} edge routing and ${region.complianceTitle} compliance.`,
    alternates: { canonical: `${base}/regions/${region.slug}` },
  };
}

export default async function RegionDetailPage({ params }: { params: Promise<{ country: string }> }) {
  const { country } = await params;
  const region = REGIONS_CATALOG[country.toLowerCase().trim()];
  if (!region) notFound();
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://webhookmatrix.com").replace(/\/+$/, "");

  return (
    <main className="mx-auto max-w-5xl px-6 py-14 space-y-10">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-500 flex items-center gap-2">
        <Link href="/" className="hover:underline">Home</Link>
        <span>/</span>
        <Link href="/regions" className="hover:underline">Regions</Link>
        <span>/</span>
        <span className="text-slate-900 font-medium">{region.name}</span>
      </nav>

      <header className="space-y-3 border-b pb-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-3xl">{region.flag}</span>
          <span className="rounded bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">{region.countryCode} · {region.regionHub}</span>
          <span className="rounded bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">{region.edgeLatencyMs}ms Edge Ingress</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950">{region.name} Webhook Ingestion Engine</h1>
        <p className="text-base text-slate-600 max-w-3xl leading-relaxed">{region.complianceSummary}</p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 shadow-sm">
          <h2 className="text-lg font-bold text-slate-950">Data Sovereignty &amp; Compliance</h2>
          <div className="rounded bg-indigo-50/60 p-3 border border-indigo-100">
            <p className="text-sm font-bold text-indigo-950">{region.complianceTitle}</p>
            <p className="text-xs text-indigo-800 mt-1">{region.complianceSummary}</p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 shadow-sm">
          <h2 className="text-lg font-bold text-slate-950">Local Payment Rails &amp; Edge Latency</h2>
          <div className="text-xs space-y-1.5 border-b pb-3">
            <div className="flex justify-between"><span className="text-slate-500">Hub:</span><span className="font-semibold">{region.regionHub}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Latency:</span><span className="font-semibold text-emerald-600">{region.edgeLatencyMs}ms</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Currency:</span><span className="font-semibold">{region.currency} ({region.currencySymbol})</span></div>
          </div>
          <p className="text-xs font-semibold text-slate-700">Supported Rails:</p>
          <ul className="text-xs text-slate-600 list-disc list-inside space-y-0.5">
            {region.localRails.map((rail) => <li key={rail}>{rail}</li>)}
          </ul>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-bold tracking-tight text-slate-950">Regional Transformation Logic</h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-900 leading-relaxed">
          <span className="font-bold">Key Nuance: </span>{region.keyTechnicalChallenge}
        </div>
        <div className="rounded-lg bg-slate-950 p-4 text-slate-100 shadow-md overflow-x-auto">
          <p className="text-xs font-mono text-slate-400 mb-2">// Payload transformation for {region.name}</p>
          <pre className="text-xs font-mono"><code>{region.sampleTransformationCode}</code></pre>
        </div>
      </section>

      <section className="space-y-4 pt-4 border-t">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight text-slate-950">Recommended Recipes for {region.name}</h2>
          <Link href="/integrations" className="text-xs font-semibold text-indigo-600 hover:text-indigo-500">All 60 recipes →</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
          {region.recommendedRecipes.map((rec) => (
            <Link key={rec.slug} href={`/integrations/${rec.slug}`} className="rounded-lg border border-slate-200 bg-white p-4 hover:border-indigo-400 hover:shadow-sm transition-all flex flex-col justify-between">
              <div>
                <p className="font-bold text-sm text-slate-900">{rec.name}</p>
                <p className="text-xs text-slate-500 mt-1">Zero-loss retry pipeline</p>
              </div>
              <span className="mt-3 text-xs font-semibold text-indigo-600">Inspect recipe →</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
