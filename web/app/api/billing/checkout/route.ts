import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";

function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  return new Stripe(key, { apiVersion: "2024-12-18.acacia" as any });
}

export async function POST(req: NextRequest) {
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json(
      { error: "Stripe is not yet configured. Please provide STRIPE_SECRET_KEY." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const plan = (body.plan || "pro").toLowerCase();
    const isEnterprise = plan === "enterprise";

    const unitAmount = isEnterprise ? 19900 : 4900;
    const planName = isEnterprise
      ? "WebhookMatrix Enterprise (5M Deliveries/mo)"
      : "WebhookMatrix Pro Growth (500k Deliveries/mo)";

    const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://webhookmatrix.com").replace(/\/+$/, "");

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: planName,
              description: isEnterprise
                ? "5,000,000 deliveries/month, unlimited endpoints, dedicated regional edge routing, 99.99% SLA"
                : "500,000 deliveries/month, 10 active endpoints, automatic retry backoff, Slack/Discord alerts",
            },
            unit_amount: unitAmount,
            recurring: { interval: "month" },
          },
          quantity: 1,
        },
      ],
      metadata: {
        plan_tier: isEnterprise ? "enterprise" : "pro",
        tenant_id: "a0000000-0000-0000-0000-000000000001",
      },
      success_url: `${baseUrl}/dashboard/webhooks?upgraded=true&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/pricing`,
    });

    return NextResponse.json({ url: session.url });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
