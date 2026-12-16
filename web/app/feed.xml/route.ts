import { NextResponse } from "next/server";
import { REGIONS_CATALOG } from "@/lib/regions";
import { ERROR_GUIDES } from "@/lib/errors_data";
import { PROVIDER_PILLARS } from "@/lib/providers_data";

export const revalidate = 3600;

export async function GET() {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://webhookmatrix.com").replace(/\/+$/, "");
  const nowRss = new Date().toUTCString();

  const regions = Object.values(REGIONS_CATALOG).slice(0, 15);
  const providers = Object.values(PROVIDER_PILLARS);
  const errors = Object.values(ERROR_GUIDES);

  const itemsXml = [
    ...providers.map(
      (p) => `
    <item>
      <title>${p.name} Webhook Architecture &amp; Delivery Guide</title>
      <link>${baseUrl}/webhooks/${p.slug}</link>
      <guid isPermaLink="true">${baseUrl}/webhooks/${p.slug}</guid>
      <description><![CDATA[${p.tagline}]]></description>
      <pubDate>${nowRss}</pubDate>
    </item>`
    ),
    ...regions.map(
      (r) => `
    <item>
      <title>${r.name} Webhook Ingress &amp; Compliance Hub (${r.flag})</title>
      <link>${baseUrl}/regions/${r.slug}</link>
      <guid isPermaLink="true">${baseUrl}/regions/${r.slug}</guid>
      <description><![CDATA[${r.complianceSummary}]]></description>
      <pubDate>${nowRss}</pubDate>
    </item>`
    ),
    ...errors.map(
      (e) => `
    <item>
      <title>${e.title}</title>
      <link>${baseUrl}/errors/${e.slug}</link>
      <guid isPermaLink="true">${baseUrl}/errors/${e.slug}</guid>
      <description><![CDATA[${e.symptom}]]></description>
      <pubDate>${nowRss}</pubDate>
    </item>`
    ),
    `
    <item>
      <title>Free Webhook HMAC Signature Validator &amp; Debugger</title>
      <link>${baseUrl}/tools/hmac-validator</link>
      <guid isPermaLink="true">${baseUrl}/tools/hmac-validator</guid>
      <description><![CDATA[Online cryptographic debugger for Stripe, Shopify, GitHub, and Svix webhook signatures.]]></description>
      <pubDate>${nowRss}</pubDate>
    </item>`,
  ].join("\n");

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>WebhookMatrix Engineering &amp; Architecture Feed</title>
    <link>${baseUrl}</link>
    <description>Guaranteed webhook delivery, regional data sovereignty, and programmatic SEO integration blueprints.</description>
    <language>en-us</language>
    <lastBuildDate>${nowRss}</lastBuildDate>
    <atom:link href="${baseUrl}/feed.xml" rel="self" type="application/rss+xml"/>
    ${itemsXml}
  </channel>
</rss>`;

  return new NextResponse(rss, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
