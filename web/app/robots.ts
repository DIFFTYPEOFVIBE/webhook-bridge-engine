import type { MetadataRoute } from "next";

function getBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.SITE_URL ??
    "https://webhookmatrix.com";
  return raw.trim().replace(/\/+$/, "");
}

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getBaseUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/integrations",
          "/regions",
          "/webhooks",
          "/errors",
          "/tools",
          "/pricing",
          "/vs",
          "/llms.txt",
          "/llms-full.txt",
        ],
        disallow: ["/dashboard/"],
      },
      {
        userAgent: ["GPTBot", "ClaudeBot", "PerplexityBot", "Applebot-Extended"],
        allow: [
          "/",
          "/integrations",
          "/regions",
          "/webhooks",
          "/errors",
          "/tools",
          "/pricing",
          "/vs",
          "/llms.txt",
          "/llms-full.txt",
        ],
        disallow: ["/dashboard/"],
      },
    ],
    sitemap: [`${baseUrl}/sitemap.xml`, `${baseUrl}/feed.xml`],
    host: baseUrl,
  };
}
