import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "WebhookMatrix | Guaranteed Webhook Ingestion & Delivery",
    short_name: "WebhookMatrix",
    description: "Multi-tenant webhook ingestion bridge, programmatic retry engine, and 3,124 sovereign B2B SaaS integration blueprints.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#4f46e5",
    icons: [
      {
        src: "/api/og?title=WebhookMatrix&badge=Platform",
        sizes: "1200x630",
        type: "image/png",
      },
    ],
  };
}
