import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pool } from "pg";

export const revalidate = 3600;

interface Row {
  id: string;
  source_slug: string;
  source_name: string;
  target_slug: string;
  target_name: string;
  category: string;
  summary: string;
}

const META: Record<string, { title: string; desc: string }> = {
  crm: { title: "CRM & Pipeline Sync Webhooks", desc: "Route lead, contact, and deal events into CRMs with idempotency." },
  billing: { title: "Billing & Subscription Event Webhooks", desc: "Transform invoice, checkout, and renewal webhooks into downstream actions." },
  database: { title: "Database & Warehouse Webhook Bridges", desc: "Stream normalized webhook events into PostgreSQL, Supabase, or data stores." },
  webhook: { title: "Webhook Routers & Alert Integrations", desc: "Filter, transform, and forward signed JSON payloads across operational tools." },
};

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

export function generateStaticParams() {
  return [{ category: "crm" }, { category: "billing" }, { category: "database" }, { category: "webhook" }];
}

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params;
  const key = category.toLowerCase().trim();
  const info = META[key] ?? { title: `${key.toUpperCase()} Integrations`, desc: "Webhook integrations on WebhookMatrix." };
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://webhookmatrix.com").replace(/\/+$/, "");

  return {
    title: `${info.title} | WebhookMatrix`,
    description: info.desc,
    alternates: { canonical: `${base}/integrations/category/${key}` },
  };
}

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  const key = category.toLowerCase().trim();

  const pool = getPgPool();
  const { rows: recipes } = await pool.query<Row>(
    `SELECT id::text, source_slug, source_name, target_slug, target_name, category, summary
     FROM integration_recipes
     WHERE is_published = TRUE AND LOWER(TRIM(category)) = $1
     ORDER BY source_name ASC, target_name ASC`,
    [key]
  );

  if (recipes.length === 0 && !META[key]) notFound();
  const info = META[key] ?? { title: `${key.toUpperCase()} Webhooks`, desc: "Integration blueprints." };

  return (
    <main className="mx-auto max-w-6xl px-6 py-12 space-y-10">
      <nav aria-label="Breadcrumb" className="text-sm text-neutral-500 flex items-center gap-2">
        <Link href="/" className="hover:underline">Home</Link>
        <span>/</span>
        <Link href="/integrations" className="hover:underline">Integrations</Link>
        <span>/</span>
        <span className="text-neutral-900 font-medium uppercase">{key}</span>
      </nav>

      <header className="border-b pb-8">
        <h1 className="text-3xl font-extrabold tracking-tight text-neutral-900">{info.title}</h1>
        <p className="mt-2 text-base text-neutral-600">{info.desc}</p>
        <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-indigo-600">{recipes.length} Recipes</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {recipes.map((r) => {
          const pair = `${r.source_slug}-to-${r.target_slug}`;
          return (
            <article key={r.id} className="rounded-lg border bg-white p-5 flex flex-col justify-between gap-4 hover:border-indigo-400 hover:shadow-md transition-all">
              <div className="space-y-2">
                <span className="uppercase tracking-wider font-semibold text-xs text-indigo-600">{r.category}</span>
                <h2 className="text-base font-semibold text-neutral-900">
                  <Link href={`/integrations/${pair}`} className="hover:text-indigo-600 transition-colors">
                    {r.source_name} → {r.target_name}
                  </Link>
                </h2>
                <p className="text-sm text-neutral-600 line-clamp-3">{r.summary}</p>
              </div>
              <div className="pt-3 border-t flex items-center justify-between text-xs font-medium">
                <Link href={`/integrations/${pair}`} className="text-indigo-600 hover:underline">View recipe →</Link>
                <Link href={`/dashboard/endpoints/new?recipe=${pair}`} className="text-neutral-500 hover:text-neutral-900">Use template</Link>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
