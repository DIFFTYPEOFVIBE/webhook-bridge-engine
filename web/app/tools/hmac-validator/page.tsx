import type { Metadata } from "next";
import Link from "next/link";
import ValidatorClient from "./ValidatorClient";
import { generateFaqSchema, generateSoftwareSchema } from "@/lib/schema";

export const metadata: Metadata = {
  title: "Free Webhook HMAC Signature Validator & Debugger | WebhookMatrix",
  description:
    "Test, debug, and verify webhook signatures online for Stripe, Shopify, GitHub, Svix, and custom HMAC-SHA256 endpoints in real time.",
  alternates: {
    canonical: "https://webhookmatrix.com/tools/hmac-validator",
  },
  openGraph: {
    title: "Free Webhook HMAC Signature Validator & Debugger | WebhookMatrix",
    description: "Online cryptographic debugger for Stripe, Shopify, GitHub, and Svix webhook signatures.",
    url: "https://webhookmatrix.com/tools/hmac-validator",
    images: [{ url: "https://webhookmatrix.com/api/og?title=Webhook+HMAC+Signature+Validator&badge=Developer+Tool" }],
  },
};

const TOOL_FAQS = [
  {
    question: "Does this tool send my webhook secret to any server?",
    answer: "No. All cryptographic verification runs 100% client-side in your browser using the native Web Crypto API (crypto.subtle). Your secret never leaves your device.",
  },
  {
    question: "Why does Stripe signature verification fail with a matching signature?",
    answer: "Stripe signatures include a timestamp. If the timestamp is older than 300 seconds (5 minutes), Stripe rejects the webhook to prevent replay attacks.",
  },
  {
    question: "Why does Shopify HMAC verification fail after JSON deserialization?",
    answer: "Shopify calculates its HMAC-SHA256 digest over the raw UTF-8 request body bytes. Modifying whitespace or re-serializing JSON keys alters the computed hash.",
  },
];

export default function HmacValidatorPage() {
  const faqSchema = generateFaqSchema(TOOL_FAQS);
  const softwareSchema = generateSoftwareSchema(
    "WebhookMatrix HMAC Signature Validator",
    "https://webhookmatrix.com/tools/hmac-validator",
    "Online client-side cryptographic debugger for webhook HMAC signatures."
  );

  return (
    <div className="mx-auto max-w-6xl px-6 py-14 space-y-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSchema) }} />

      <header className="border-b pb-6 max-w-3xl space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <span>100% Client-Side Web Crypto API</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950">
          Webhook HMAC Signature Validator &amp; Debugger
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          Verify cryptographic webhook signatures live in your browser. Supports Stripe, Shopify, GitHub, and Svix with real-time timestamp tolerance checks and whitespace diagnosis.
        </p>
      </header>

      {/* Interactive Tool Component */}
      <ValidatorClient />

      {/* Educational Guide */}
      <section className="space-y-4 pt-6 border-t">
        <h2 className="text-xl font-bold tracking-tight text-slate-950">How Webhook HMAC Verification Works</h2>
        <div className="grid gap-6 md:grid-cols-3 text-xs text-slate-600 leading-relaxed">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
            <h3 className="text-sm font-bold text-slate-900">1. Raw Byte Integrity</h3>
            <p>HMAC verification requires the exact bytes transmitted over the wire. Never parse JSON before validating the cryptographic digest.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
            <h3 className="text-sm font-bold text-slate-900">2. Timestamp Anti-Replay</h3>
            <p>Providers like Stripe prepend a Unix timestamp (t=...) to prevent replay attacks. Server clocks must remain synced via NTP.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
            <h3 className="text-sm font-bold text-slate-900">3. Constant-Time Compare</h3>
            <p>Always compare the computed hash and received header with constant-time equality checks to prevent timing-attack exploits.</p>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="space-y-4 pt-6 border-t max-w-3xl">
        <h2 className="text-xl font-bold tracking-tight text-slate-950">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {TOOL_FAQS.map((faq) => (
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
