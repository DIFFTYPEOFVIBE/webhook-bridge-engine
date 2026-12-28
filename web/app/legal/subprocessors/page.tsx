import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Authorized Sub-processors | WebhookMatrix",
  description: "Official directory of authorized third-party sub-processors, hosting providers, database regions, and payment services used by WebhookMatrix.",
  alternates: { canonical: "https://webhookmatrix.com/legal/subprocessors" },
};

export const revalidate = 3600;

export default function SubprocessorsPage() {
  const subprocessors = [
    {
      name: "Neon Inc.",
      purpose: "Serverless Managed PostgreSQL Database & Delivery Queues",
      location: "United States & European Union (Frankfurt eu-central-1)",
      compliance: "SOC 2 Type II, ISO 27001, GDPR Article 28",
    },
    {
      name: "Render Services Inc.",
      purpose: "API Ingress Compute & Background Delivery Retry Workers",
      location: "United States (Oregon) & EU Proxies",
      compliance: "SOC 2 Type II, GDPR Article 28",
    },
    {
      name: "Stripe Inc.",
      purpose: "Payment Gateway, Subscription Billing & Invoicing",
      location: "United States & Global",
      compliance: "PCI-DSS Level 1, SOC 1/2, GDPR Article 28",
    },
    {
      name: "Amazon Web Services (AWS)",
      purpose: "Edge Ingress Routing, Regional Sovereign Hubs & DNS",
      location: "Global (50 Regional Hubs including Frankfurt, Tokyo, São Paulo)",
      compliance: "ISO 27001, SOC 1/2/3, PCI-DSS, FedRAMP, GDPR",
    },
    {
      name: "GitHub Inc.",
      purpose: "Source Code Management, CI/CD Pipeline & Automated Governance",
      location: "United States",
      compliance: "SOC 1/2, ISO 27001, GDPR Article 28",
    },
  ];

  return (
    <main className="mx-auto max-w-4xl px-6 py-12 space-y-10">
      <header className="space-y-3 border-b border-slate-200 pb-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <span>GDPR Article 28 Vendor Transparency</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950">
          Authorized Sub-processors
        </h1>
        <p className="text-sm text-slate-500">
          Last Updated: December 17, 2026 | Effective Date: Immediately
        </p>
        <p className="text-base text-slate-600 leading-relaxed">
          In accordance with our <Link href="/dpa" className="text-indigo-600 underline">Data Processing Addendum (DPA)</Link>, this page lists the third-party infrastructure and service providers engaged by <strong>Barnes Enterprises LLC</strong> to assist in processing Customer Personal Data.
        </p>
      </header>

      <div className="space-y-6">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Current Infrastructure Sub-processors</h2>
        <div className="space-y-4">
          {subprocessors.map((sub, i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <h3 className="font-bold text-slate-900 text-lg">{sub.name}</h3>
                <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  {sub.compliance}
                </span>
              </div>
              <p className="text-sm text-slate-700">
                <strong>Processing Purpose:</strong> {sub.purpose}
              </p>
              <p className="text-xs text-slate-500">
                <strong>Entity Location &amp; Data Residency:</strong> {sub.location}
              </p>
            </div>
          ))}
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-slate-50 p-6 space-y-3">
        <h3 className="font-bold text-slate-900 text-base">Sub-processor Update Notifications</h3>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          We notify customers of new sub-processors at least thirty (30) days prior to authorization. To subscribe to notifications, email <a href="mailto:legal@webhookmatrix.com" className="text-indigo-600 underline">legal@webhookmatrix.com</a>.
        </p>
      </section>

      <footer className="border-t border-slate-200 pt-6 flex flex-wrap items-center justify-between text-xs text-slate-500 gap-4">
        <div>&copy; {new Date().getFullYear()} Barnes Enterprises LLC. All rights reserved.</div>
        <div className="flex gap-4">
          <Link href="/terms" className="hover:text-indigo-600">Terms</Link>
          <Link href="/privacy" className="hover:text-indigo-600">Privacy</Link>
          <Link href="/dpa" className="hover:text-indigo-600">DPA</Link>
          <Link href="/legal" className="hover:text-indigo-600">Trust Center</Link>
        </div>
      </footer>
    </main>
  );
}
