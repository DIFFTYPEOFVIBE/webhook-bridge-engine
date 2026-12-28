import type { MetadataRoute } from "next";
import { Pool } from "pg";
import { REGIONS_CATALOG } from "@/lib/regions";
import { ERROR_GUIDES } from "@/lib/errors_data";
import { PROVIDER_PILLARS } from "@/lib/providers_data";
import { COMPARISONS } from "@/lib/comparisons_data";

export const revalidate = 3600;

interface PublishedRecipeSlugRow {
  source_slug: string;
  target_slug: string;
  updated_at: string | Date;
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

function getBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.SITE_URL ??
    "https://webhookmatrix.com";
  return raw.trim().replace(/\/+$/, "");
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getBaseUrl();
  const now = new Date();
  const allRegions = Object.keys(REGIONS_CATALOG);
  const errorSlugs = Object.keys(ERROR_GUIDES);
  const providerSlugs = Object.keys(PROVIDER_PILLARS);

  const baseStaticEntries: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/integrations`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/regions`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/webhooks`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/pricing`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/errors`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/tools/hmac-validator`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/integrations/category/billing`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/integrations/category/crm`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/integrations/category/database`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/integrations/category/webhook`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/legal`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/dpa`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/sla`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/security`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/legal/subprocessors`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.75,
    },
  ];

  const regionalHubEntries: MetadataRoute.Sitemap = allRegions.map((slug) => ({
    url: `${baseUrl}/regions/${slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  const errorGuideEntries: MetadataRoute.Sitemap = errorSlugs.map((slug) => ({
    url: `${baseUrl}/errors/${slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const providerHubEntries: MetadataRoute.Sitemap = providerSlugs.map((slug) => ({
    url: `${baseUrl}/webhooks/${slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.9,
  }));

  const comparisonEntries: MetadataRoute.Sitemap = Object.keys(COMPARISONS).map((slug) => ({
    url: `${baseUrl}/vs/${slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.9,
  }));

  if (!process.env.DATABASE_URL) {
    return [
      ...baseStaticEntries,
      ...regionalHubEntries,
      ...errorGuideEntries,
      ...providerHubEntries,
      ...comparisonEntries,
    ];
  }

  const pool = getPgPool();
  const { rows } = await pool.query<PublishedRecipeSlugRow>(
    `
    SELECT
      source_slug,
      target_slug,
      updated_at
    FROM integration_recipes
    WHERE is_published = TRUE
    ORDER BY source_slug ASC, target_slug ASC
    `
  );

  const recipeEntries: MetadataRoute.Sitemap = rows.map((row) => {
    const parsedDate = new Date(row.updated_at);
    const lastModified = Number.isNaN(parsedDate.getTime()) ? now : parsedDate;

    return {
      url: `${baseUrl}/integrations/${row.source_slug}-to-${row.target_slug}`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.8,
    };
  });

  const localizedEntries: MetadataRoute.Sitemap = [];

  for (const row of rows) {
    const parsedDate = new Date(row.updated_at);
    const lastModified = Number.isNaN(parsedDate.getTime()) ? now : parsedDate;
    const pair = `${row.source_slug}-to-${row.target_slug}`;

    for (const region of allRegions) {
      localizedEntries.push({
        url: `${baseUrl}/integrations/${pair}/${region}`,
        lastModified,
        changeFrequency: "weekly",
        priority: 0.75,
      });
    }
  }

  return [
    ...baseStaticEntries,
    ...regionalHubEntries,
    ...errorGuideEntries,
    ...providerHubEntries,
    ...comparisonEntries,
    ...recipeEntries,
    ...localizedEntries,
  ];
}
