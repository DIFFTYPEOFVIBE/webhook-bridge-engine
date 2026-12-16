import type { Metadata } from "next";
import Link from "next/link";
import { generateFaqSchema } from "@/lib/schema";
import CheckoutButton from "@/components/CheckoutButton";
import RoiCalculator from "@/components/RoiCalculator";

export const metadata: Metadata = {
  title: "Pricing Plans: Transparent Webhook Ingestion & Delivery | WebhookMatrix",
  description: "Predictable webhook infrastructure. Free tier with 10k monthly deliveries, Pro tier at $49/mo, and Enterprise tier at $199/mo.",
  alternates: { canonical: "https://webhookmatrix.com/pricing" },
};

const FAQS = [
  { question: "What happens if I exceed my delivery quota?", answer: "We never drop webhooks. Overages are billed at $0.0001 per event, and all deliveries queue normally." },
  { question: "Do you offer SLA guarantees?", answer: "Yes. Enterprise plans include a 99.99% availability SLA and dedicated domestic edge nodes." },
  { question: "Is there a free tier for staging?", answer: "Yes! Our Developer plan is free forever with 10,000 monthly events and full HMAC signature validation." },
];

export default function PricingPage() {
  const faqSchema = generateFaqSchema(FAQS);

  return (
    <div className="mx-auto max-w-7xl px-6 py-14 space-y-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />

      <header className="text-center max-w-2xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <span>Guaranteed Delivery SLA Pricing</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950">Predictable Webhook Infrastructure</h1>
        <p className="text-base text-slate-600">Start free with 10,000 monthly events. Scale to millions with sub-millisecond edge routing.</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Free */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Developer</h2>
            <div className="mt-4 flex items-baseline gap-1"><span className="text-3xl font-extrabold">$0</span><span className="text-xs text-slate-500">/ mo</span></div>
            <ul className="mt-6 space-y-2.5 text-xs text-slate-600">
              <li>✓ <strong>10,000</strong> deliveries / mo</li>
              <li>✓ <strong>1</strong> active endpoint</li>
              <li>✓ Automated HMAC signature validation</li>
              <li>✓ 24-hour log retention</li>
            </ul>
          </div>
          <Link href="/dashboard/endpoints/new" className="mt-6 block rounded-lg border border-slate-300 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50">Start Free</Link>
        </div>

        {/* Pro */}
        <div className="flex flex-col justify-between rounded-xl border-2 border-indigo-600 bg-white p-6 shadow-lg relative">
          <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-indigo-600 px-3 py-0.5 text-xs font-bold text-white uppercase tracking-wider">Most Popular</span>
          <div>
            <h2 className="text-lg font-bold text-slate-950">Pro Growth</h2>
            <div className="mt-4 flex items-baseline gap-1"><span className="text-3xl font-extrabold">$49</span><span className="text-xs text-slate-500">/ mo</span></div>
            <ul className="mt-6 space-y-2.5 text-xs text-slate-600">
              <li>✓ <strong>500,000</strong> deliveries / mo</li>
              <li>✓ <strong>10</strong> active endpoints</li>
              <li>✓ Exponential backoff with jitter</li>
              <li>✓ Slack &amp; Discord SLA alerts</li>
              <li>✓ 14-day audit retention</li>
            </ul>
          </div>
          <CheckoutButton plan="pro" className="mt-6 block w-full rounded-lg bg-indigo-600 py-2 text-center text-xs font-semibold text-white hover:bg-indigo-500 shadow-sm transition-colors">
            Upgrade to Pro
          </CheckoutButton>
        </div>

        {/* Enterprise */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Enterprise</h2>
            <div className="mt-4 flex items-baseline gap-1"><span className="text-3xl font-extrabold">$199</span><span className="text-xs text-slate-500">/ mo</span></div>
            <ul className="mt-6 space-y-2.5 text-xs text-slate-600">
              <li>✓ <strong>5,000,000</strong> deliveries / mo</li>
              <li>✓ <strong>Unlimited</strong> endpoints</li>
              <li>✓ Dedicated domestic edge routing</li>
              <li>✓ 99.99% availability SLA</li>
              <li>✓ 90-day payload retention</li>
            </ul>
          </div>
          <CheckoutButton plan="enterprise" className="mt-6 block w-full rounded-lg bg-slate-900 py-2 text-center text-xs font-semibold text-white hover:bg-slate-800 transition-colors">
            Deploy Enterprise
          </CheckoutButton>
        </div>
      </div>

      <RoiCalculator />

      <section className="max-w-2xl mx-auto space-y-4 pt-8 border-t">
        <h2 className="text-xl font-bold tracking-tight text-slate-950 text-center">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {FAQS.map((faq) => (
            <div key={faq.question} className="rounded-lg border border-slate-200 bg-white p-4 space-y-1">
              <h3 className="text-sm font-bold text-slate-900">{faq.question}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{faq.answer}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
