import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | WebhookMatrix",
  description: "WebhookMatrix Privacy Policy: GDPR, UK GDPR, and CCPA/CPRA compliant data handling, payload retention lifecycle, and sovereign regional routing.",
  alternates: { canonical: "https://webhookmatrix.com/privacy" },
};

export const revalidate = 3600;

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12 space-y-10">
      <header className="space-y-3 border-b border-slate-200 pb-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <span>Data Protection &amp; Sovereignty</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950">
          Privacy Policy
        </h1>
        <p className="text-sm text-slate-500">
          Last Updated: December 17, 2026 | Effective Date: Immediately
        </p>
        <p className="text-base text-slate-600 leading-relaxed">
          <strong>Barnes Enterprises LLC</strong> (&ldquo;Company&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;) operates WebhookMatrix (webhookmatrix.com). We treat data privacy and sovereign boundary compliance as foundational architecture pillars. This Privacy Policy details how we collect, process, protect, and purge data across our ingestion bridge and developer tools.
        </p>
      </header>

      <div className="prose prose-slate max-w-none space-y-8 text-sm sm:text-base leading-relaxed text-slate-700">
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">1. Controller vs. Processor Roles</h2>
          <p>Under GDPR Article 4 &amp; 28 and international privacy legislation:</p>
          <ul className="list-disc pl-6 space-y-2 text-slate-600">
            <li><strong>Data Controller:</strong> Barnes Enterprises LLC acts as Data Controller for account management information, registration email addresses, billing records, authentication credentials, and direct communications.</li>
            <li><strong>Data Processor:</strong> Barnes Enterprises LLC acts strictly as a Data Processor for webhook payloads, HTTP headers, and request bodies routed through our bridge to your destination endpoints. You remain the Data Controller of this payload data.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">2. Categories of Information Collected</h2>
          <ul className="list-disc pl-6 space-y-2 text-slate-600">
            <li><strong>Account &amp; Billing Data:</strong> Email address, customer name, company name, and Stripe customer tokens. Payment card numbers and CVV codes are processed directly by Stripe (PCI-DSS Level 1) and never touch our servers.</li>
            <li><strong>Transient Ingress Telemetry:</strong> Inbound HTTP method, source IP address, user agent, HMAC signature headers, timestamp, payload size, and routing destination URL.</li>
            <li><strong>Transient Webhook Payloads:</strong> Webhook request bodies queued in PostgreSQL for reliable retries, decrypted strictly in-memory during worker delivery dispatch.</li>
          </ul>
        </section>


        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">4. Automated Data Retention &amp; Pruning Schedule</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border border-slate-200 text-xs sm:text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="p-3 font-semibold text-slate-900">Data Category</th>
                  <th className="p-3 font-semibold text-slate-900">Retention Window</th>
                  <th className="p-3 font-semibold text-slate-900">Purge Method</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="p-3">Free Tier Delivery Logs</td>
                  <td className="p-3">72 Hours</td>
                  <td className="p-3">Automated SQL Cascade Purge</td>
                </tr>
                <tr>
                  <td className="p-3">Pro Tier Delivery Logs</td>
                  <td className="p-3">14 Days</td>
                  <td className="p-3">Automated SQL Cascade Purge</td>
                </tr>
                <tr>
                  <td className="p-3">Enterprise Delivery Logs</td>
                  <td className="p-3">90 Days</td>
                  <td className="p-3">Automated SQL Cascade Purge</td>
                </tr>
                <tr>
                  <td className="p-3">Stripe Idempotency Records</td>
                  <td className="p-3">90 Days</td>
                  <td className="p-3">Autonomous Database Maintenance Job</td>
                </tr>
                <tr>
                  <td className="p-3">Account &amp; Billing History</td>
                  <td className="p-3">7 Years</td>
                  <td className="p-3">Statutory Tax &amp; Accounting Requirement</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">5. Sovereign Data Routing &amp; International Transfers</h2>
          <p>
            WebhookMatrix maintains 50 regional ingress hubs. For European Union customers, our Frankfurt (<code>eu-central-1</code>) edge hub maintains regional data residency satisfying GDPR Article 28 and Schrems II requirements. Cross-border transfers are safeguarded via Standard Contractual Clauses (SCCs).
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">6. Technical &amp; Organizational Security Measures (TOMs)</h2>
          <ul className="list-disc pl-6 space-y-1 text-slate-600">
            <li><strong>Transit Encryption:</strong> Mandatory TLS 1.3 across all public ingress and egress endpoints;</li>
            <li><strong>Storage Encryption:</strong> AES-256 encrypted database volumes and managed PostgreSQL snapshots;</li>
            <li><strong>Timing-Attack Proof:</strong> HMAC-SHA256 signature verification executed via constant-time comparisons;</li>
            <li><strong>Tenant Isolation:</strong> Logical database isolation and distinct endpoint token hashes.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">7. Your Data Rights (GDPR &amp; CCPA/CPRA)</h2>
          <p>You have statutory rights including access, rectification, erasure, and data portability. We never sell or share customer data or webhook payloads for advertising. To exercise your rights, email <a href="mailto:privacy@webhookmatrix.com" className="text-indigo-600 underline">privacy@webhookmatrix.com</a>.</p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">8. Contact Information</h2>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:text-sm text-slate-800 space-y-1">
            <p><strong>Barnes Enterprises LLC &mdash; Data Protection Office</strong></p>
            <p>Email: <a href="mailto:privacy@webhookmatrix.com" className="text-indigo-600 underline">privacy@webhookmatrix.com</a></p>
            <p>Trust Center: <Link href="/legal" className="text-indigo-600 underline">https://webhookmatrix.com/legal</Link></p>
          </div>
        </section>
      </div>

      <footer className="border-t border-slate-200 pt-6 flex flex-wrap items-center justify-between text-xs text-slate-500 gap-4">
        <div>&copy; {new Date().getFullYear()} Barnes Enterprises LLC. All rights reserved.</div>
        <div className="flex gap-4">
          <Link href="/terms" className="hover:text-indigo-600">Terms of Service</Link>
          <Link href="/dpa" className="hover:text-indigo-600">DPA</Link>
          <Link href="/sla" className="hover:text-indigo-600">SLA</Link>
          <Link href="/legal" className="hover:text-indigo-600">Trust Center</Link>
        </div>
      </footer>
    </main>
  );
}
