import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Legal, Compliance & Trust Center | WebhookMatrix",
  description: "Official legal agreements, privacy policies, Data Processing Addendum (GDPR Art. 28), SLA commitments, and security controls for WebhookMatrix.",
  alternates: { canonical: "https://webhookmatrix.com/legal" },
};

export const revalidate = 3600;

export default function LegalHubPage() {
  const documents = [
    { title: "Terms of Service", href: "/terms", badge: "Master Agreement", summary: "Governing contract outlining service terms, subscription plans, acceptable use, Stripe billing, and liability limits." },
    { title: "Privacy Policy", href: "/privacy", badge: "GDPR & CCPA Compliant", summary: "Data handling practices, transient webhook payload processing, 90-day automated log pruning, and data subject rights." },
    { title: "Data Processing Addendum (DPA)", href: "/dpa", badge: "GDPR Article 28 & SCCs", summary: "Standard B2B data protection agreement with EU Standard Contractual Clauses (SCCs) and security measures (TOMs)." },
    { title: "Service Level Agreement (SLA)", href: "/sla", badge: "99.99% Availability", summary: "Availability commitments for Pro (99.9%) and Enterprise (99.99%) tiers, uptime metrics, and penalty credit schedules." },
    { title: "Security & Encryption Controls", href: "/security", badge: "Defense-in-Depth", summary: "Constant-time HMAC validation, TLS 1.3 transport security, AES-256 database encryption, and tenant isolation." },
    { title: "Authorized Sub-processors", href: "/legal/subprocessors", badge: "Vendor Transparency", summary: "Directory of third-party cloud infrastructure vendors, hosting providers, database regions, and payment processors." },
  ];

  const highlights = [
    { title: "Data Sovereignty by Design", desc: "50 sovereign regional hubs guarantee localized webhook ingress complying with GDPR (Germany/EU), LGPD (Brazil), and APPI (Japan)." },
    { title: "Zero Permanent Payload Storage", desc: "Webhook request bodies are transiently buffered in PostgreSQL queues and strictly pruned on an automated 14 to 90-day retention schedule." },
    { title: "PCI-DSS Level 1 Payment Rails", desc: "Credit card handling and automated subscription billing are delegated directly to Stripe. Zero raw payment credentials touch our servers." },
    { title: "Timing-Attack Proof Ingress", desc: "HMAC signatures (Stripe, Shopify, GitHub) are cryptographically validated using constant-time comparisons to prevent side-channel timing leaks." },
  ];

  return (
    <main className="mx-auto max-w-7xl px-6 py-12 space-y-12">
      <header className="max-w-3xl space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <span>Enterprise Governance &amp; Compliance</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950">
          Legal, Compliance &amp; Trust Center
        </h1>
        <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
          WebhookMatrix is operated by{" "}
          <strong className="text-slate-900 font-semibold">Barnes Enterprises LLC</strong>.
          We provide transparent, enterprise-grade legal frameworks designed for developers,
          security engineers, and corporate compliance teams.
        </p>
      </header>

      <section className="space-y-6">
        <h2 className="text-2xl font-bold text-slate-950 border-b border-slate-200 pb-3">
          Governing Agreements &amp; Policies
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {documents.map((doc) => (
            <Link
              key={doc.href}
              href={doc.href}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-indigo-400 hover:shadow-md transition-all group"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 group-hover:bg-indigo-50 group-hover:text-indigo-700 transition-colors">
                    {doc.badge}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                  {doc.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{doc.summary}</p>
              </div>
              <div className="mt-6 flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
                <span>Review Document</span>
                <span className="group-hover:translate-x-1 transition-transform">&rarr;</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-slate-900 text-white p-8 sm:p-10 space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">Trust &amp; Architecture Standard</span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-1 text-white">Built for Global B2B Regulatory Compliance</h2>
          <p className="mt-2 text-sm text-slate-400 max-w-2xl">
            Our platform architecture decouples payload ingress from application compute, ensuring strict confidentiality, high fault tolerance, and localized regulatory boundary enforcement.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {highlights.map((h, i) => (
            <div key={i} className="rounded-xl border border-slate-800 bg-slate-800/60 p-5 space-y-2">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <span className="text-indigo-400">&#10003;</span> {h.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{h.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-8 space-y-4">
        <h2 className="text-xl font-bold text-slate-900">Legal Entity &amp; Direct Contacts</h2>
        <div className="text-sm text-slate-600 space-y-2 leading-relaxed">
          <p>
            <strong>Operating Entity:</strong> Barnes Enterprises LLC<br />
            <strong>Platform:</strong> WebhookMatrix (webhookmatrix.com)<br />
            <strong>Legal Notices:</strong> <a href="mailto:legal@webhookmatrix.com" className="text-indigo-600 underline">legal@webhookmatrix.com</a><br />
            <strong>Privacy &amp; Data Protection:</strong> <a href="mailto:privacy@webhookmatrix.com" className="text-indigo-600 underline">privacy@webhookmatrix.com</a><br />
            <strong>Security Inquiries:</strong> <a href="mailto:security@webhookmatrix.com" className="text-indigo-600 underline">security@webhookmatrix.com</a>
          </p>
        </div>
      </section>
    </main>
  );
}
