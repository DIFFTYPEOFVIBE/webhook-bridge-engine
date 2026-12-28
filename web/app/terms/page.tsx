import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service | WebhookMatrix",
  description: "Master Terms of Service governing the use of WebhookMatrix webhook ingestion, retry engine, and developer APIs. Operated by Barnes Enterprises LLC.",
  alternates: { canonical: "https://webhookmatrix.com/terms" },
};

export const revalidate = 3600;

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12 space-y-10">
      <header className="space-y-3 border-b border-slate-200 pb-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <span>Legal Agreement</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950">
          Terms of Service
        </h1>
        <p className="text-sm text-slate-500">
          Last Updated: December 17, 2026 | Effective Date: Immediately
        </p>
        <p className="text-base text-slate-600 leading-relaxed">
          These Terms of Service (&ldquo;Terms&rdquo;) constitute a legally binding agreement between you (&ldquo;Customer&rdquo;, &ldquo;you&rdquo;) and <strong>Barnes Enterprises LLC</strong> (&ldquo;Company&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;), governing your access to and use of WebhookMatrix (webhookmatrix.com), APIs, and services.
        </p>
      </header>

      <div className="prose prose-slate max-w-none space-y-8 text-sm sm:text-base leading-relaxed text-slate-700">
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">1. Acceptance &amp; Eligibility</h2>
          <p>
            By creating an account, generating webhook ingress tokens, or subscribing via Stripe, you represent and warrant that you have the legal capacity to bind yourself or your company to these Terms and that your use complies with all applicable laws and regulations.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">2. Description of Services</h2>
          <p>WebhookMatrix provides high-throughput webhook reliability infrastructure, including:</p>
          <ul className="list-disc pl-6 space-y-1 text-slate-600">
            <li><strong>Ingress Buffering:</strong> Sub-15ms edge ingestion returning immediate HTTP 202 Accepted status;</li>
            <li><strong>Cryptographic Verification:</strong> Edge validation of HMAC signatures (Stripe, Shopify, GitHub, Svix);</li>
            <li><strong>Delivery Queue &amp; Retries:</strong> PostgreSQL-backed queues using <code>FOR UPDATE SKIP LOCKED</code>, capped exponential backoff, and randomized jitter;</li>
            <li><strong>Data Sovereignty:</strong> Domestic regional routing across 50 sovereign jurisdictions.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">4. Subscription Billing &amp; Stripe Processing</h2>
          <p>
            WebhookMatrix offers Free ($0/mo), Pro ($49/mo), and Enterprise ($199/mo) plans:
          </p>
          <ul className="list-disc pl-6 space-y-1 text-slate-600">
            <li><strong>Payment Processing:</strong> All payments, renewals, and invoicing are conducted securely via Stripe Inc. You authorize recurring charges to your payment method.</li>
            <li><strong>Automatic Renewal:</strong> Subscriptions renew every 30 days unless canceled in your billing portal prior to renewal.</li>
            <li><strong>Pre-Dunning &amp; Churn Defense:</strong> We run automated card validity scans to alert you before card expiration and avoid service suspension.</li>
            <li><strong>Refund Policy:</strong> Monthly fees are non-refundable except where required by law or specified under a qualified SLA credit claim.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">5. Acceptable Use Policy (AUP)</h2>
          <p>You agree not to use WebhookMatrix to:</p>
          <ul className="list-disc pl-6 space-y-1 text-slate-600">
            <li>Ingest or transmit malicious code, malware, or ransomware;</li>
            <li>Conduct Denial of Service (DoS) attacks or flood downstream destinations;</li>
            <li>Transmit unsolicited bulk spam webhooks;</li>
            <li>Exceed the standard 5MB single-payload ceiling without prior authorization;</li>
            <li>Attempt to probe, reverse-engineer, or compromise multi-tenant worker isolation.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">6. Customer Data &amp; Retention</h2>
          <p>
            You retain all ownership rights to your webhook payloads. Webhook request bodies are transiently buffered for retries and purged automatically on a 14 to 90-day retention schedule as detailed in our <Link href="/privacy" className="text-indigo-600 underline">Privacy Policy</Link>.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">7. Warranties Disclaimer &amp; Downstream APIs</h2>
          <p>
            WebhookMatrix bridges events between external providers and your destinations. We are not liable for third-party upstream or downstream API downtime, rate limits (HTTP 429), or network dropouts. THE SERVICE IS PROVIDED &ldquo;AS IS&rdquo; AND &ldquo;AS AVAILABLE&rdquo; WITHOUT WARRANTIES OF ANY KIND.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">8. Limitation of Liability</h2>
          <p>
            IN NO EVENT SHALL BARNES ENTERPRISES LLC BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, OR CONSEQUENTIAL DAMAGES. OUR TOTAL AGGREGATE LIABILITY SHALL NOT EXCEED THE TOTAL FEES PAID BY YOU IN THE TWELVE (12) MONTHS PRECEDING THE CLAIM.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">9. Governing Law &amp; Arbitration</h2>
          <p>
            These Terms are governed by the laws of the State of Delaware, USA. Any disputes shall be resolved through binding individual arbitration under American Arbitration Association (AAA) rules, waiving class action rights.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">10. Contact &amp; Notices</h2>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:text-sm text-slate-800 space-y-1">
            <p><strong>Barnes Enterprises LLC &mdash; Legal Department</strong></p>
            <p>Email: <a href="mailto:legal@webhookmatrix.com" className="text-indigo-600 underline">legal@webhookmatrix.com</a></p>
            <p>Website: <a href="https://webhookmatrix.com" className="text-indigo-600 underline">https://webhookmatrix.com</a></p>
          </div>
        </section>
      </div>

      <footer className="border-t border-slate-200 pt-6 flex flex-wrap items-center justify-between text-xs text-slate-500 gap-4">
        <div>&copy; {new Date().getFullYear()} Barnes Enterprises LLC. All rights reserved.</div>
        <div className="flex gap-4">
          <Link href="/privacy" className="hover:text-indigo-600">Privacy Policy</Link>
          <Link href="/dpa" className="hover:text-indigo-600">DPA</Link>
          <Link href="/sla" className="hover:text-indigo-600">SLA</Link>
          <Link href="/legal" className="hover:text-indigo-600">Trust Center</Link>
        </div>
      </footer>
    </main>
  );
}
