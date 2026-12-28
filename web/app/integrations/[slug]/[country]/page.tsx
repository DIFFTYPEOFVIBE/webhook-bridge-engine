import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Pool } from "pg";
import { REGIONS_CATALOG, getLocalizedRecipeGuidance } from "@/lib/regions";

export const revalidate = 3600;
export const dynamicParams = true;

interface Recipe {
  id: string;
  source_slug: string;
  source_name: string;
  target_slug: string;
  target_name: string;
  category: string;
  summary: string;
}

const globalForPg = globalThis as typeof globalThis & { __pseoPgPool?: Pool };

function getPgPool(): Pool {
  if (!globalForPg.__pseoPgPool) {
    globalForPg.__pseoPgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      ssl: process.env.NODE_ENV === "production" || process.env.DATABASE_URL?.includes("neon.tech") ? { rejectUnauthorized: false } : undefined,
    });
  }
  return globalForPg.__pseoPgPool;
}

function parsePair(slug: string) {
  const norm = slug.trim().toLowerCase();
  const sep = "-to-";
  const idx = norm.lastIndexOf(sep);
  if (idx <= 0) return null;
  return { sourceSlug: norm.slice(0, idx), targetSlug: norm.slice(idx + sep.length) };
}

const getRecipe = cache(async (slug: string): Promise<Recipe | null> => {
  const pair = parsePair(slug);
  if (!pair) return null;
  const pool = getPgPool();
  const { rows } = await pool.query<Recipe>(
    `SELECT id::text, source_slug, source_name, target_slug, target_name, category, summary
     FROM integration_recipes WHERE source_slug = $1 AND target_slug = $2 AND is_published = TRUE LIMIT 1`,
    [pair.sourceSlug, pair.targetSlug]
  );
  return rows[0] ?? null;
});

export async function generateStaticParams() {
  const regions = Object.keys(REGIONS_CATALOG);
  const top = ["stripe-to-slack", "shopify-to-google-sheets", "hubspot-to-postgres", "clerk-to-supabase", "stripe-to-postgres", "twilio-to-slack"];
  const res: { slug: string; country: string }[] = [];
  for (const slug of top) {
    for (const country of regions) {
      res.push({ slug, country });
    }
  }
  return res;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string; country: string }> }): Promise<Metadata> {
  const { slug, country } = await params;
  const recipe = await getRecipe(slug);
  const region = REGIONS_CATALOG[country.toLowerCase().trim()];
  if (!recipe || !region) return { title: "Not Found" };
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://webhookmatrix.com").replace(/\/+$/, "");
  const isDb = ["postgres", "postgresql", "supabase"].includes(recipe.target_slug.toLowerCase());
  const title = isDb
    ? `Sync ${recipe.source_name} to ${recipe.target_name} in ${region.name} (${region.complianceTitle} Compliant) | WebhookMatrix`
    : `Connect ${recipe.source_name} to ${recipe.target_name} in ${region.name} (${region.regionHub} Edge) | WebhookMatrix`;
  const description = `Connect ${recipe.source_name} to ${recipe.target_name} in ${region.name}. Localized ${region.regionHub} edge delivery, ${region.currency} support, and verified ${region.complianceTitle} compliance. Zero drops.`;
  return {
    title,
    description,
    alternates: { canonical: `${base}/integrations/${recipe.source_slug}-to-${recipe.target_slug}/${region.slug}` },
    openGraph: {
      title,
      description,
      url: `${base}/integrations/${recipe.source_slug}-to-${recipe.target_slug}/${region.slug}`,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function LocalizedPage({ params }: { params: Promise<{ slug: string; country: string }> }) {
  const { slug, country } = await params;
  const recipe = await getRecipe(slug);
  const region = REGIONS_CATALOG[country.toLowerCase().trim()];
  if (!recipe || !region) notFound();

  const pair = `${recipe.source_slug}-to-${recipe.target_slug}`;
  const guidance = getLocalizedRecipeGuidance(recipe, region);
  const all = Object.values(REGIONS_CATALOG);

  return (
    <main className="mx-auto max-w-5xl px-6 py-12 space-y-8">
      <nav className="text-sm text-slate-500 flex flex-wrap items-center gap-2">
        <Link href="/" className="hover:underline">Home</Link>
        <span>/</span>
        <Link href="/integrations" className="hover:underline">Integrations</Link>
        <span>/</span>
        <Link href={`/integrations/${pair}`} className="hover:underline">{recipe.source_name} → {recipe.target_name}</Link>
        <span>/</span>
        <span className="text-slate-900 font-medium">{region.name}</span>
      </nav>

      <header className="space-y-3 border-b pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-3xl">{region.flag}</span>
          <span className="rounded bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">{region.countryCode} · {region.regionHub}</span>
          <span className="rounded bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">{region.edgeLatencyMs}ms Edge</span>
          <span className="rounded bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{region.currency} Standard</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950">
          {recipe.source_name} to {recipe.target_name} in {region.name}
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">{region.complianceSummary}</p>
      </header>

      <section className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Switch Country Architecture:</p>
        <div className="flex flex-wrap gap-2">
          {all.map((r) => (
            <Link
              key={r.slug}
              href={`/integrations/${pair}/${r.slug}`}
              className={`rounded-lg px-3 py-1 text-xs font-medium border ${
                r.slug === region.slug ? "bg-indigo-600 text-white border-indigo-600 shadow-sm" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {r.flag} {r.name}
            </Link>
          ))}
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 shadow-sm">
          <h2 className="text-base font-bold text-slate-950">Data Boundary &amp; Compliance</h2>
          <div className="rounded bg-indigo-50/60 p-3 border border-indigo-100">
            <p className="text-xs font-bold text-indigo-950">{region.complianceTitle}</p>
            <p className="text-xs text-indigo-800 mt-1">{region.complianceSummary}</p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 shadow-sm">
          <h2 className="text-base font-bold text-slate-950">Payment Rails &amp; Edge Latency</h2>
          <div className="text-xs space-y-1 border-b pb-2">
            <div className="flex justify-between"><span className="text-slate-500">Hub:</span><span className="font-semibold">{region.regionHub}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Latency:</span><span className="font-semibold text-emerald-600">{region.edgeLatencyMs}ms</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Currency:</span><span className="font-semibold">{region.currency} ({region.currencySymbol})</span></div>
          </div>
          <p className="text-xs text-slate-500">Rails: {region.localRails.join(", ")}</p>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-bold tracking-tight text-slate-950">Regional Normalization Logic</h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900">
          <span className="font-bold">Ingestion Rule: </span>{guidance.localizedChallenge}
        </div>
        <div className="rounded-lg bg-slate-950 p-4 text-slate-100 shadow-md overflow-x-auto">
          <p className="text-xs font-mono text-slate-400 mb-2">// {recipe.source_name} → {recipe.target_name} ({region.name})</p>
          <pre className="text-xs font-mono"><code>{guidance.localizedCode}</code></pre>
        </div>
      </section>

      <section className="rounded-xl bg-slate-950 text-white p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-xl">
        <div>
          <h2 className="text-base font-bold">Deploy {recipe.source_name} → {recipe.target_name} in {region.name}</h2>
          <p className="text-xs text-slate-400 mt-0.5">Automated HMAC authentication, zero-loss retries, and domestic edge routing.</p>
        </div>
        <Link href={`/dashboard/endpoints/new?recipe=${pair}`} className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors shrink-0">
          Provision Ingest Endpoint
        </Link>
      </section>
    </main>
  );
}

