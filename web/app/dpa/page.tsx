import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Data Processing Addendum (DPA) | WebhookMatrix",
  description: "Standard B2B Data Processing Addendum conforming to GDPR Article 28, UK GDPR, and CCPA/CPRA, incorporating EU Standard Contractual Clauses (SCCs).",
  alternates: { canonical: "https://webhookmatrix.com/dpa" },
};

export const revalidate = 3600;

export default function DpaPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12 space-y-10">
      <header className="space-y-3 border-b border-slate-200 pb-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <span>GDPR Article 28 &amp; Standard Contractual Clauses</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950">
          Data Processing Addendum (DPA)
        </h1>
        <p className="text-sm text-slate-500">
          Last Updated: December 17, 2026 | Effective Date: Immediately
        </p>
        <p className="text-base text-slate-600 leading-relaxed">
          This Data Processing Addendum (&ldquo;DPA&rdquo;) supplements the WebhookMatrix <Link href="/terms" className="text-indigo-600 underline">Terms of Service</Link> between{" "}
          <strong>Barnes Enterprises LLC</strong> (&ldquo;Processor&rdquo;) and Customer (&ldquo;Controller&rdquo;). This DPA governs the processing of Personal Data in connection with the WebhookMatrix service.
        </p>
      </header>

      <div className="prose prose-slate max-w-none space-y-8 text-sm sm:text-base leading-relaxed text-slate-700">
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">1. Relationship of the Parties</h2>
          <p>
            Customer is the Data Controller of Customer Personal Data contained within webhook request payloads. Barnes Enterprises LLC is the Data Processor acting solely upon Customer&rsquo;s documented instructions as set forth in the Agreement and this DPA.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">2. Scope &amp; Purpose of Processing</h2>
          <p>Processor shall process Customer Personal Data solely to provide, maintain, and monitor the WebhookMatrix service, including:</p>
          <ul className="list-disc pl-6 space-y-1 text-slate-600">
            <li>Ingesting webhook events from designated upstream providers;</li>
            <li>Validating HMAC and cryptographic signatures;</li>
            <li>Buffering and queuing payloads in persistent PostgreSQL storage;</li>
            <li>Executing automated retries with exponential backoff and jitter to target endpoints;</li>
            <li>Purging processed payloads in accordance with the agreed retention schedule.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">3. Technical &amp; Organizational Measures (TOMs)</h2>
          <p>Processor implements and maintains appropriate technical and organizational measures designed to protect Customer Personal Data:</p>
          <ul className="list-disc pl-6 space-y-1 text-slate-600">
            <li><strong>Transport Security:</strong> Strict TLS 1.3 encryption across all public API and worker egress endpoints;</li>
            <li><strong>Database Encryption:</strong> AES-256 storage volume encryption for all queued payload tables and backups;</li>
            <li><strong>Logical Separation:</strong> Multi-tenant isolation enforced via workspace scoping and row-level filtering;</li>
            <li><strong>Vulnerability Management:</strong> Automated CI/CD dependency audits and socket-level TLS certification checks.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">4. Sub-processors</h2>
          <p>
            Controller provides general authorization for Processor to engage third-party infrastructure sub-processors. A current directory is available at <Link href="/legal/subprocessors" className="text-indigo-600 underline">https://webhookmatrix.com/legal/subprocessors</Link>. Processor shall notify Controller of any intended changes to sub-processors at least thirty (30) days prior to authorizing a new sub-processor.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">5. Incident Notification &amp; 72-Hour Breach Notice</h2>
          <p>
            Processor shall notify Controller without undue delay, and in any event within <strong>seventy-two (72) hours</strong>, after becoming aware of a confirmed Personal Data Breach impacting Customer Personal Data. Processor shall provide assistance to enable Controller to fulfill breach reporting obligations under GDPR Article 33.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">6. International Transfers &amp; Standard Contractual Clauses (SCCs)</h2>
          <p>
            Where processing involves a transfer of Personal Data from the EEA, the UK, or Switzerland to a country without an adequacy decision, the European Commission&rsquo;s Standard Contractual Clauses (Commission Implementing Decision (EU) 2021/914, Module Two: Controller-to-Processor) are hereby incorporated by reference.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">7. Deletion &amp; Return of Personal Data</h2>
          <p>
            Upon termination of Customer&rsquo;s subscription, Processor shall delete or return all Customer Personal Data within thirty (30) days in accordance with the agreed retention schedule, unless statutory law mandates retention.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Schedule 1: Details of Processing</h2>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-3 text-xs sm:text-sm">
            <p><strong>Subject Matter:</strong> Provision of webhook ingestion, queue management, and automated retries.</p>
            <p><strong>Duration of Processing:</strong> Term of the customer subscription plus applicable retention/pruning window.</p>
            <p><strong>Categories of Data Subjects:</strong> End users, customers, and prospects of Controller whose data is transmitted via webhook events.</p>
            <p><strong>Types of Personal Data:</strong> Contact details, order payloads, payment event metadata, transaction identifiers, and custom payload fields as determined by Controller.</p>
          </div>
        </section>
      </div>

      <footer className="border-t border-slate-200 pt-6 flex flex-wrap items-center justify-between text-xs text-slate-500 gap-4">
        <div>&copy; {new Date().getFullYear()} Barnes Enterprises LLC. All rights reserved.</div>
        <div className="flex gap-4">
          <Link href="/terms" className="hover:text-indigo-600">Terms</Link>
          <Link href="/privacy" className="hover:text-indigo-600">Privacy</Link>
          <Link href="/sla" className="hover:text-indigo-600">SLA</Link>
          <Link href="/legal" className="hover:text-indigo-600">Trust Center</Link>
        </div>
      </footer>
    </main>
  );
}
