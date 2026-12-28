import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Security Architecture & Cryptographic Controls | WebhookMatrix",
  description: "WebhookMatrix security architecture: constant-time HMAC-SHA256 signature verification, TLS 1.3 encryption, database row isolation, and vulnerability disclosure.",
  alternates: { canonical: "https://webhookmatrix.com/security" },
};

export const revalidate = 3600;

export default function SecurityPage() {
  const controls = [
    { title: "Constant-Time HMAC Validation", desc: "Cryptographic signatures from Stripe, Shopify, GitHub, and Svix are verified using constant-time string equality algorithms to completely eliminate side-channel timing leaks." },
    { title: "TLS 1.3 In-Flight Encryption", desc: "All traffic entering our edge gateways and worker egress dispatches is encrypted with modern TLS 1.3 ciphers, preventing eavesdropping and man-in-the-middle attacks." },
    { title: "AES-256 Storage Encryption", desc: "All persistent PostgreSQL volumes, delivery queue tables, and database snapshots are encrypted at rest using industry-standard AES-256 encryption." },
    { title: "Row-Level Isolation & Worker Locking", desc: "Delivery queue workers execute atomic SELECT ... FOR UPDATE SKIP LOCKED claims, ensuring strict tenant isolation and preventing race conditions during retries." },
    { title: "Automated 5MB Payload Guards", desc: "Ingress routers enforce a strict 5MB payload limit to prevent buffer overflows, denial-of-service memory exhaustion, and runaway downstream payloads." },
    { title: "Automated Dunning & Quota Enforcement", desc: "Autonomous background sentinels continuously audit database delivery limits and payment card validity to ensure platform integrity and eliminate abusive endpoints." },
  ];

  return (
    <main className="mx-auto max-w-4xl px-6 py-12 space-y-10">
      <header className="space-y-3 border-b border-slate-200 pb-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <span>Enterprise Defense-in-Depth</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950">
          Security &amp; Cryptographic Architecture
        </h1>
        <p className="text-sm text-slate-500">
          Last Updated: December 17, 2026 | Effective Date: Immediately
        </p>
        <p className="text-base text-slate-600 leading-relaxed">
          WebhookMatrix is built from the ground up on zero-trust principles. Operated by <strong>Barnes Enterprises LLC</strong>, our infrastructure guarantees end-to-end cryptographic integrity, tenant isolation, and regulatory data sovereignty.
        </p>
      </header>

      <div className="space-y-8">
        <section className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Core Technical Security Controls</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {controls.map((c, i) => (
              <div key={i} className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 shadow-sm">
                <h3 className="font-bold text-slate-900 text-base">{c.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{c.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Interactive HMAC Validator Playground</h2>
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <div className="font-bold text-indigo-950">Free Webhook HMAC Signature Validator</div>
              <p className="text-xs text-indigo-800">Test Stripe, Shopify, GitHub, and Svix signatures client-side in your browser.</p>
            </div>
            <Link href="/tools/hmac-validator" className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors whitespace-nowrap">
              Open HMAC Debugger &rarr;
            </Link>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Vulnerability Disclosure &amp; Bug Bounty</h2>
          <p className="text-sm text-slate-600">
            We welcome responsible security disclosures. If you identify a potential security issue, email <a href="mailto:security@webhookmatrix.com" className="text-indigo-600 underline">security@webhookmatrix.com</a>.
          </p>
        </section>
      </div>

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
