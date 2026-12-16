import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

export const runtime = "edge";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const title = searchParams.get("title") || "Guaranteed Webhook Delivery & Ingestion Engine";
  const subtitle = searchParams.get("subtitle") || "Sub-millisecond SLA routing, automatic backoff, and 60+ B2B integration recipes.";
  const badge = searchParams.get("badge") || "WebhookMatrix Engine";

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#090d16",
          padding: "60px 80px",
          fontFamily: "system-ui, -apple-system, sans-serif",
          color: "#ffffff",
        }}
      >
        {/* Top Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "12px",
                background: "linear-gradient(135deg, #6366f1 0%, #a855f7 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: "24px",
                color: "#ffffff",
              }}
            >
              WM
            </div>
            <div style={{ fontSize: "28px", fontWeight: 800, letterSpacing: "-0.5px" }}>
              Webhook<span style={{ color: "#818cf8" }}>Matrix</span>
            </div>
          </div>
          <div
            style={{
              padding: "8px 18px",
              borderRadius: "9999px",
              backgroundColor: "rgba(99, 102, 241, 0.15)",
              border: "1px solid rgba(99, 102, 241, 0.4)",
              color: "#a5b4fc",
              fontSize: "14px",
              fontWeight: 600,
            }}
          >
            {badge}
          </div>
        </div>

        {/* Center Main Content */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "56px",
              fontWeight: 900,
              lineHeight: 1.15,
              letterSpacing: "-1.5px",
              color: "#f8fafc",
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: "24px",
              color: "#94a3b8",
              lineHeight: 1.4,
              maxWidth: "960px",
            }}
          >
            {subtitle}
          </div>
        </div>

        {/* Bottom Metrics Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: "24px",
            borderTop: "1px solid rgba(255, 255, 255, 0.1)",
          }}
        >
          <div style={{ display: "flex", gap: "40px" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "22px", fontWeight: 800, color: "#f8fafc" }}>60+ SaaS Recipes</span>
              <span style={{ fontSize: "12px", color: "#64748b", textTransform: "uppercase" }}>Pre-Mapped</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "22px", fontWeight: 800, color: "#10b981" }}>&lt; 1ms Query SLA</span>
              <span style={{ fontSize: "12px", color: "#64748b", textTransform: "uppercase" }}>Index Latency</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "22px", fontWeight: 800, color: "#818cf8" }}>Zero Dropped Deliveries</span>
              <span style={{ fontSize: "12px", color: "#64748b", textTransform: "uppercase" }}>Exponential Backoff</span>
            </div>
          </div>
          <div style={{ fontSize: "18px", fontWeight: 700, color: "#cbd5e1" }}>
            webhookmatrix.com
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
