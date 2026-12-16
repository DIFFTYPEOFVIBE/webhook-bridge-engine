import type { MetadataRoute } from "next";
import { Pool } from "pg";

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

  const staticEntries: MetadataRoute.Sitemap = [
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
      url: `${baseUrl}/regions`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/regions/germany`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/brazil`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/united-kingdom`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/japan`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/united-states`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/india`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/canada`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/australia`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/france`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/netherlands`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/singapore`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/south-korea`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/spain`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/italy`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/mexico`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/switzerland`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/sweden`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/poland`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/ireland`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/new-zealand`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/belgium`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/austria`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/portugal`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/norway`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/denmark`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/finland`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/chile`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/colombia`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/argentina`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/peru`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/south-africa`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/uae`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/saudi-arabia`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/indonesia`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/regions/malaysia`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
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
      url: `${baseUrl}/errors/stripe-signature-verification-failed`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/errors/shopify-hmac-sha256-invalid`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/errors/http-429-too-many-requests-webhook`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/errors/http-504-gateway-timeout-webhook`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];

  if (!process.env.DATABASE_URL) {
    return staticEntries;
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

  const regions = [
    "germany",
    "brazil",
    "united-kingdom",
    "japan",
    "united-states",
    "india",
    "canada",
    "australia",
    "france",
    "netherlands",
    "singapore",
    "south-korea",
    "spain",
    "italy",
    "mexico",
    "switzerland",
    "sweden",
    "poland",
    "ireland",
    "new-zealand",
    "belgium",
    "austria",
    "portugal",
    "norway",
    "denmark",
    "finland",
    "chile",
    "colombia",
    "argentina",
    "peru",
    "south-africa",
    "uae",
    "saudi-arabia",
    "indonesia",
    "malaysia",
  ];
  const localizedEntries: MetadataRoute.Sitemap = [];

  for (const row of rows) {
    const parsedDate = new Date(row.updated_at);
    const lastModified = Number.isNaN(parsedDate.getTime()) ? now : parsedDate;
    const pair = `${row.source_slug}-to-${row.target_slug}`;

    for (const region of regions) {
      localizedEntries.push({
        url: `${baseUrl}/integrations/${pair}/${region}`,
        lastModified,
        changeFrequency: "weekly",
        priority: 0.75,
      });
    }
  }

  return [...staticEntries, ...recipeEntries, ...localizedEntries];
}
