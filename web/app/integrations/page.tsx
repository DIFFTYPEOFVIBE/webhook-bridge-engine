import type { Metadata } from "next";
import Link from "next/link";
import { Pool } from "pg";

export const revalidate = 3600;

interface DirectoryRecipeRow {
  id: string;
  source_slug: string;
  source_name: string;
  target_slug: string;
  target_name: string;
  category: string;
  summary: string;
  field_count: number;
}

const CATEGORY_ORDER = ["crm", "billing", "database", "webhook"];

const HIGH_DEMAND_SYNC_RECIPES = [
  { slug: "hubspot-to-postgres", source: "HubSpot", target: "PostgreSQL", desc: "Sync CRM contacts, deal pipelines, and engagement events straight to Postgres with zero drops.", category: "Database" },
  { slug: "intercom-to-postgres", source: "Intercom", target: "PostgreSQL", desc: "Stream customer support conversations, tickets, and user attributes into relational SQL tables.", category: "Database" },
  { slug: "twilio-to-postgres", source: "Twilio", target: "PostgreSQL", desc: "Ingest and verify inbound SMS, status receipts, and voice call webhooks into database logs.", category: "Database" },
  { slug: "pipedrive-to-postgres", source: "Pipedrive", target: "PostgreSQL", desc: "Replicate sales pipelines, deal movements, and organization webhooks with automated transforms.", category: "Database" },
  { slug: "stripe-to-postgres", source: "Stripe", target: "PostgreSQL", desc: "Guaranteed webhook delivery for charges, subscriptions, invoice items, and payment intents.", category: "Billing" },
  { slug: "shopify-to-google-sheets", source: "Shopify", target: "Google Sheets", desc: "Real-time streaming for orders, customer line items, and fulfillment events into spreadsheets.", category: "E-Commerce" },
];

const CATEGORY_LABELS: Record<string, { title: string; description: string }> = {
  crm: {
    title: "CRM & Pipeline Sync",
    description: "Route lead, contact, and deal events into CRMs with deterministic idempotency.",
  },
  billing: {
    title: "Billing & Subscription Events",
    description: "Transform invoice, checkout, and renewal webhooks into downstream actions.",
  },
  database: {
    title: "Database & Warehouse Bridges",
    description: "Stream normalized webhook events into PostgreSQL, Supabase, or data stores.",
  },
  webhook: {
    title: "Webhook Routers & Alerts",
    description: "Filter, transform, and forward signed JSON payloads across operational tools.",
  },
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

function formatCategoryHeading(category: string): string {
  const normalized = category.trim().toLowerCase();
  if (CATEGORY_LABELS[normalized]) {
    return CATEGORY_LABELS[normalized].title;
  }
  return normalized
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatCategoryDescription(category: string): string {
  const normalized = category.trim().toLowerCase();
  return (
    CATEGORY_LABELS[normalized]?.description ??
    "Pre-mapped webhook transformations and signed delivery recipes."
  );
}

async function listDirectoryRecipes(): Promise<DirectoryRecipeRow[]> {
  if (!process.env.DATABASE_URL) {
    return [];
  }

  const pool = getPgPool();
  const { rows } = await pool.query<DirectoryRecipeRow>(
    `
    SELECT
      id::text AS id,
      source_slug,
      source_name,
      target_slug,
      target_name,
      COALESCE(NULLIF(TRIM(category), ''), 'webhook') AS category,
      summary,
      CASE
        WHEN jsonb_typeof(field_mappings->'fields') = 'object' THEN (
          SELECT COUNT(*)::int FROM jsonb_object_keys(field_mappings->'fields')
        )
        WHEN jsonb_typeof(field_mappings->'items') = 'array' THEN
          jsonb_array_length(field_mappings->'items')::int
        ELSE 0
      END AS field_count
    FROM integration_recipes
    WHERE is_published = TRUE
    ORDER BY category ASC, source_name ASC, target_name ASC
    `
  );
  return rows;
}

export async function generateMetadata(): Promise<Metadata> {
  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.SITE_URL ??
    "https://webhookmatrix.com"
  ).replace(/\/+$/, "");

  const title = "WebhookMatrix — B2B Webhook & Integration Recipes Directory";
  const description =
    "Browse pre-built webhook transformations, field mappings, and guaranteed delivery recipes across CRM, billing, and database tools on WebhookMatrix.";

  return {
    title,
    description,
    alternates: {
      canonical: `${baseUrl}/integrations`,
    },
    openGraph: {
      title,
      description,
      url: `${baseUrl}/integrations`,
      type: "website",
    },
  };
}



export default async function IntegrationsDirectoryPage() {
  const recipes = await listDirectoryRecipes();

  const grouped = new Map<string, DirectoryRecipeRow[]>();
  for (const recipe of recipes) {
    const key = recipe.category.toLowerCase();
    const list = grouped.get(key) ?? [];
    list.push(recipe);
    grouped.set(key, list);
  }

  const sortedCategories = Array.from(grouped.keys()).sort((a, b) => {
    const idxA = CATEGORY_ORDER.indexOf(a);
    const idxB = CATEGORY_ORDER.indexOf(b);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.localeCompare(b);
  });

  return (
    <main className="mx-auto max-w-6xl px-6 py-12 space-y-12">
      <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 border-b pb-8">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
            Integration Catalog ({recipes.length} published recipes)
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            WebhookMatrix Integration Directory
          </h1>
          <p className="text-base text-neutral-600">
            Select a source-to-target bridge to inspect field mappings and sample payloads, or launch a custom endpoint immediately.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/dashboard/webhooks"
            className="rounded-md border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
          >
            Delivery Logs
          </Link>
          <Link
            href="/dashboard/endpoints/new"
            className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
          >
            Create Endpoint
          </Link>
        </div>
      </header>

      {/* High-Demand Striking Distance Integrations */}
      <section className="rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50/50 via-slate-50 to-white p-6 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
              ⚡ High-Demand Webhook Bridges
            </div>
            <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-900">
              Trending Database &amp; Data Pipeline Syncs
            </h2>
            <p className="text-xs text-slate-600">
              Fastest-growing webhook recipes with zero-drop retry policies and pre-built JSON-to-SQL schema transforms.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
          {HIGH_DEMAND_SYNC_RECIPES.map((item) => (
            <Link
              key={item.slug}
              href={`/integrations/${item.slug}`}
              className="group rounded-lg border border-slate-200 bg-white p-4 hover:border-indigo-400 hover:shadow-sm transition-all flex flex-col justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-indigo-600">{item.category}</span>
                  <span className="text-slate-400">&lt;2m setup</span>
                </div>
                <div className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors text-sm">
                  {item.source} → {item.target}
                </div>
                <p className="text-xs text-slate-600 line-clamp-2">
                  {item.desc}
                </p>
              </div>
              <div className="mt-3 text-xs font-semibold text-indigo-600 group-hover:underline flex items-center gap-1">
                View recipe &amp; schema →
              </div>
            </Link>
          ))}
        </div>
      </section>

      {sortedCategories.length > 0 ? (
        <div className="space-y-12">
          {sortedCategories.map((categoryKey) => {
            const categoryRecipes = grouped.get(categoryKey) ?? [];
            return (
              <section key={categoryKey} className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                  <div>
                    <h2 className="text-xl font-semibold tracking-tight">
                      {formatCategoryHeading(categoryKey)}
                    </h2>
                    <p className="text-sm text-neutral-600">
                      {formatCategoryDescription(categoryKey)}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-neutral-500">
                    {categoryRecipes.length}{" "}
                    {categoryRecipes.length === 1 ? "recipe" : "recipes"}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {categoryRecipes.map((recipe) => {
                    const pairSlug = `${recipe.source_slug}-to-${recipe.target_slug}`;
                    return (
                      <article
                        key={recipe.id}
                        className="rounded-lg border bg-white p-5 flex flex-col justify-between gap-4 hover:border-neutral-400 transition-colors"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                            <span className="uppercase tracking-wider font-semibold">
                              {recipe.category}
                            </span>
                            <span>{recipe.field_count} mapped fields</span>
                          </div>
                          <h3 className="text-base font-semibold text-neutral-900">
                            <Link
                              href={`/integrations/${pairSlug}`}
                              className="hover:underline"
                            >
                              {recipe.source_name} → {recipe.target_name}
                            </Link>
                          </h3>
                          <p className="text-sm text-neutral-600 line-clamp-3">
                            {recipe.summary}
                          </p>
                        </div>

                        <div className="pt-3 border-t flex items-center justify-between text-xs font-medium">
                          <Link
                            href={`/integrations/${pairSlug}`}
                            className="text-neutral-900 hover:underline"
                          >
                            View payload &amp; schema →
                          </Link>
                          <Link
                            href={`/dashboard/endpoints/new?recipe=${pairSlug}`}
                            className="text-neutral-600 hover:text-neutral-900"
                          >
                            Use template
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="rounded-lg border p-8 text-center text-neutral-500">
          No published integration recipes found. Run the seed script to populate{" "}
          <code className="font-mono text-xs">integration_recipes</code>.
        </div>
      )}
    </main>
  );
}

