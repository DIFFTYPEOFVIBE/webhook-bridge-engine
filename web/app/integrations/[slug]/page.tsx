import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Pool } from "pg";

export const revalidate = 3600; // ISR cache for 1 hour
export const dynamicParams = true; // Fallback ISR for un-prerendered pairs

interface FieldMappingItem {
  targetField: string;
  sourcePath: string;
  transformType?: string;
}

interface IntegrationRecipeRecord {
  id: string;
  source_slug: string;
  source_name: string;
  target_slug: string;
  target_name: string;
  category: string;
  summary: string;
  field_mappings: {
    fields?: Record<string, string>;
    items?: FieldMappingItem[];
  } | null;
  sample_payload: Record<string, unknown> | null;
  updated_at: string;
}

interface RelatedIntegrationRecord {
  source_slug: string;
  source_name: string;
  target_slug: string;
  target_name: string;
}

const globalForPg = globalThis as typeof globalThis & { __pseoPgPool?: Pool };

function getPgPool(): Pool {
  if (!globalForPg.__pseoPgPool) {
    globalForPg.__pseoPgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
      ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : undefined,
    });
  }
  return globalForPg.__pseoPgPool;
}

function parseIntegrationPair(slug: string): { sourceSlug: string; targetSlug: string } | null {
  const normalized = slug.trim().toLowerCase();
  const separator = "-to-";
  const lastIdx = normalized.lastIndexOf(separator);
  if (lastIdx <= 0) return null;

  const sourceSlug = normalized.slice(0, lastIdx);
  const targetSlug = normalized.slice(lastIdx + separator.length);

  if (!sourceSlug || !targetSlug) return null;
  return { sourceSlug, targetSlug };
}

const getIntegrationRecipe = cache(
  async (slug: string): Promise<IntegrationRecipeRecord | null> => {
    const pair = parseIntegrationPair(slug);
    if (!pair) return null;

    const pool = getPgPool();
    const { rows } = await pool.query<IntegrationRecipeRecord>(
      `
      SELECT
        id::text AS id,
        source_slug,
        source_name,
        target_slug,
        target_name,
        category,
        summary,
        field_mappings,
        sample_payload,
        updated_at::text AS updated_at
      FROM integration_recipes
      WHERE source_slug = $1
        AND target_slug = $2
        AND is_published = TRUE
      LIMIT 1
      `,
      [pair.sourceSlug, pair.targetSlug]
    );

    return rows[0] ?? null;
  }
);

const getRelatedIntegrations = cache(
  async (sourceSlug: string, targetSlug: string): Promise<RelatedIntegrationRecord[]> => {
    const pool = getPgPool();
    const { rows } = await pool.query<RelatedIntegrationRecord>(
      `
      SELECT source_slug, source_name, target_slug, target_name
      FROM integration_recipes
      WHERE is_published = TRUE
        AND (source_slug = $1 OR target_slug = $2)
        AND NOT (source_slug = $1 AND target_slug = $2)
      ORDER BY updated_at DESC
      LIMIT 6
      `,
      [sourceSlug, targetSlug]
    );
    return rows;
  }
);

export async function generateStaticParams() {
  if (process.env.SKIP_BUILD_STATIC_GENERATION) return [];

  try {
    const pool = getPgPool();
    const { rows } = await pool.query<{ source_slug: string; target_slug: string }>(
      `
      SELECT source_slug, target_slug
      FROM integration_recipes
      WHERE is_published = TRUE
      ORDER BY updated_at DESC
      LIMIT 100
      `
    );

    return rows.map((r) => ({
      slug: `${r.source_slug}-to-${r.target_slug}`,
    }));
  } catch (error) {
    console.error("Failed to generate static params for integrations:", error);
    return [];
  }
}

function normalizeFieldMappings(
  mappings: IntegrationRecipeRecord["field_mappings"]
): FieldMappingItem[] {
  if (!mappings) return [];
  if (Array.isArray(mappings.items) && mappings.items.length > 0) {
    return mappings.items;
  }
  if (mappings.fields && typeof mappings.fields === "object") {
    return Object.entries(mappings.fields).map(([targetField, sourcePath]) => ({
      targetField,
      sourcePath,
      transformType: "direct_path",
    }));
  }
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const recipe = await getIntegrationRecipe(slug);

  if (!recipe) {
    return {
      title: "Integration Not Found",
      robots: { index: false, follow: false },
    };
  }

  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://example.com").replace(/\/$/, "");
  const canonicalUrl = `${baseUrl}/integrations/${recipe.source_slug}-to-${recipe.target_slug}`;
  const title = `Connect ${recipe.source_name} to ${recipe.target_name} | WebhookMatrix`;
  const description = `Automate real-time data sync from ${recipe.source_name} to ${recipe.target_name} with WebhookMatrix. Includes pre-built JSON field mappings, HMAC signatures, and zero-loss retries.`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: "article",
      modifiedTime: recipe.updated_at,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}



export default async function IntegrationPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const recipe = await getIntegrationRecipe(slug);

  if (!recipe) {
    notFound();
  }

  const related = await getRelatedIntegrations(recipe.source_slug, recipe.target_slug);
  const mappings = normalizeFieldMappings(recipe.field_mappings);
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://example.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}/integrations/${recipe.source_slug}-to-${recipe.target_slug}`;

  const formattedSamplePayload = JSON.stringify(
    recipe.sample_payload ?? {
      event: `${recipe.source_slug}.action.completed`,
      data: { id: "evt_sample_001", timestamp: Date.now() },
    },
    null,
    2
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: `${recipe.source_name} to ${recipe.target_name} Webhook Bridge`,
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Cloud",
        url: pageUrl,
        description: recipe.summary,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Integrations",
            item: `${siteUrl}/integrations`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: recipe.category.toUpperCase(),
            item: `${siteUrl}/integrations/category/${recipe.category.toLowerCase()}`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: `${recipe.source_name} to ${recipe.target_name}`,
            item: pageUrl,
          },
        ],
      },
    ],
  };

  return (
    <main className="mx-auto max-w-4xl px-6 py-12 space-y-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="text-sm text-neutral-500 flex items-center gap-2">
        <Link href="/integrations" className="hover:underline">
          Integrations
        </Link>
        <span>/</span>
        <Link
          href={`/integrations/category/${recipe.category.toLowerCase()}`}
          className="uppercase hover:underline"
        >
          {recipe.category}
        </Link>
        <span>/</span>
        <span className="text-neutral-900 font-medium">
          {recipe.source_name} to {recipe.target_name}
        </span>
      </nav>

      <header className="space-y-4 border-b pb-8">
        <div className="inline-flex items-center gap-2 rounded-full border bg-neutral-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-neutral-700">
          <span>{recipe.source_name}</span>
          <span>&rarr;</span>
          <span>{recipe.target_name}</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900">
          {recipe.source_name} to {recipe.target_name} Webhook Integration
        </h1>
        <p className="text-lg text-neutral-600 leading-relaxed">{recipe.summary}</p>
      </header>
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">Normalized Field Mappings</h2>
          <span className="text-xs text-neutral-500 font-mono">
            {mappings.length} field{mappings.length === 1 ? "" : "s"} mapped
          </span>
        </div>
        <div className="overflow-x-auto border rounded-lg bg-white shadow-sm">
          <table className="min-w-full text-left text-sm divide-y divide-neutral-200">
            <thead className="bg-neutral-50">
              <tr>
                <th className="px-4 py-3 font-semibold text-neutral-700">Source JSON Path</th>
                <th className="px-4 py-3 font-semibold text-neutral-700">Target Field</th>
                <th className="px-4 py-3 font-semibold text-neutral-700">Transform</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {mappings.length > 0 ? (
                mappings.map((item) => (
                  <tr key={`${item.sourcePath}-${item.targetField}`} className="hover:bg-neutral-50/50">
                    <td className="px-4 py-3 font-mono text-xs text-neutral-800">{item.sourcePath}</td>
                    <td className="px-4 py-3 font-mono text-xs text-blue-600 font-medium">
                      {item.targetField}
                    </td>
                    <td className="px-4 py-3 text-neutral-600 text-xs">
                      <span className="inline-block rounded bg-neutral-100 px-2 py-0.5 font-mono">
                        {item.transformType ?? "direct_path"}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-neutral-500">
                    Direct pass-through: Inbound payload is forwarded as-is to {recipe.target_name}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold tracking-tight">Example Webhook Body</h2>
        <div className="relative">
          <pre className="overflow-x-auto rounded-lg bg-neutral-950 p-4 text-xs font-mono text-neutral-100 leading-relaxed">
            <code>{formattedSamplePayload}</code>
          </pre>
        </div>
      </section>

      <section className="rounded-xl border border-neutral-200 bg-neutral-50 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 shadow-sm">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-neutral-900">
            Provision {recipe.source_name} &rarr; {recipe.target_name} Bridge
          </h2>
          <p className="text-sm text-neutral-600">
            Includes auto-generated HMAC credentials, automated retries with backoff, and idempotency guarantees.
          </p>
        </div>
        <Link
          href={`/dashboard/endpoints/new?recipe=${recipe.source_slug}-to-${recipe.target_slug}`}
          className="inline-flex shrink-0 items-center justify-center rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white shadow transition-colors hover:bg-neutral-800"
        >
          Create Ingest Endpoint
        </Link>
      </section>

      {related.length > 0 && (
        <section className="space-y-4 border-t pt-8">
          <h2 className="text-lg font-bold tracking-tight">Related Integrations</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {related.map((rel) => {
              const relSlug = `${rel.source_slug}-to-${rel.target_slug}`;
              return (
                <Link
                  key={relSlug}
                  href={`/integrations/${relSlug}`}
                  className="rounded-lg border p-3 hover:border-neutral-400 hover:bg-neutral-50 transition-all text-sm block"
                >
                  <p className="font-medium text-neutral-900">
                    {rel.source_name} &rarr; {rel.target_name}
                  </p>
                  <p className="text-xs text-neutral-500 mt-1">Webhook sync & transformation</p>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="space-y-3 border-t pt-8">
        <h2 className="text-lg font-bold tracking-tight">Regional Compliance &amp; Currency Architectures</h2>
        <p className="text-xs text-neutral-600">
          Deploy this {recipe.source_name} → {recipe.target_name} recipe with domestic edge routing, local currency math, and data sovereignty compliance:
        </p>
        <div className="flex flex-wrap gap-2">
          {[
            { slug: "germany", flag: "🇩🇪", name: "Germany (GDPR / SEPA)" },
            { slug: "brazil", flag: "🇧🇷", name: "Brazil (PIX / LGPD)" },
            { slug: "united-kingdom", flag: "🇬🇧", name: "United Kingdom (Bacs / VAT)" },
            { slug: "japan", flag: "🇯🇵", name: "Japan (JPY Zero-Decimal)" },
            { slug: "united-states", flag: "🇺🇸", name: "United States (ACH / SOC2)" },
            { slug: "india", flag: "🇮🇳", name: "India (UPI / RBI)" },
            { slug: "canada", flag: "🇨🇦", name: "Canada (PAD / PIPEDA)" },
            { slug: "australia", flag: "🇦🇺", name: "Australia (PayID / GST)" },
            { slug: "france", flag: "🇫🇷", name: "France (CB / CNIL)" },
            { slug: "netherlands", flag: "🇳🇱", name: "Netherlands (iDEAL / EU)" },
            { slug: "singapore", flag: "🇸🇬", name: "Singapore (PayNow / PDPA)" },
            { slug: "south-korea", flag: "🇰🇷", name: "South Korea (Kakao / PIPA)" },
            { slug: "spain", flag: "🇪🇸", name: "Spain (Bizum / AEPD)" },
            { slug: "italy", flag: "🇮🇹", name: "Italy (SDI / Satispay)" },
            { slug: "mexico", flag: "🇲🇽", name: "Mexico (SPEI / OXXO)" },
            { slug: "switzerland", flag: "🇨🇭", name: "Switzerland (TWINT / FADP)" },
            { slug: "sweden", flag: "🇸🇪", name: "Sweden (Swish / IMY)" },
            { slug: "poland", flag: "🇵🇱", name: "Poland (BLIK / KSeF)" },
            { slug: "ireland", flag: "🇮🇪", name: "Ireland (Revolut / DPC)" },
            { slug: "new-zealand", flag: "🇳🇿", name: "New Zealand (A2A / 15% GST)" },
          ].map((reg) => (
            <Link
              key={reg.slug}
              href={`/integrations/${recipe.source_slug}-to-${recipe.target_slug}/${reg.slug}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium hover:border-indigo-400 hover:bg-neutral-50 transition-all"
            >
              <span>{reg.flag}</span>
              <span>{reg.name}</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

