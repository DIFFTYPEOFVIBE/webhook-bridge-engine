import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Service Level Agreement (SLA) | WebhookMatrix",
  description: "WebhookMatrix SLA: 99.99% Enterprise & 99.9% Pro uptime availability guarantees, ingress latency targets, and service credit schedules.",
  alternates: { canonical: "https://webhookmatrix.com/sla" },
};

export const revalidate = 3600;

export default function SlaPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12 space-y-10">
      <header className="space-y-3 border-b border-slate-200 pb-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <span>High-Availability Infrastructure</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950">
          Service Level Agreement (SLA)
        </h1>
        <p className="text-sm text-slate-500">
          Last Updated: December 17, 2026 | Effective Date: Immediately
        </p>
        <p className="text-base text-slate-600 leading-relaxed">
          This Service Level Agreement (&ldquo;SLA&rdquo;) defines availability commitments provided by <strong>Barnes Enterprises LLC</strong> for WebhookMatrix.
        </p>
      </header>

      <div className="prose prose-slate max-w-none space-y-8 text-sm sm:text-base leading-relaxed text-slate-700">
        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">1. Availability Commitments by Tier</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Free Tier</span>
              <div className="text-2xl font-black text-slate-900">Best-Effort</div>
              <p className="text-xs text-slate-600">Standard community support; no contractual uptime warranty.</p>
            </div>
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/30 p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">Pro Tier ($49/mo)</span>
              <div className="text-2xl font-black text-indigo-700">99.9% Uptime</div>
              <p className="text-xs text-slate-600">Max allowable monthly downtime: &lt;43.8 minutes.</p>
            </div>
            <div className="rounded-xl border border-slate-900 bg-slate-900 text-white p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">Enterprise ($199/mo)</span>
              <div className="text-2xl font-black text-white">99.99% Uptime</div>
              <p className="text-xs text-slate-300">Max allowable monthly downtime: &lt;4.32 minutes. Dedicated sovereign routing.</p>
            </div>
          </div>
        </section>


        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">2. Ingress Latency Standard</h2>
          <p>
            WebhookMatrix commits to acknowledging incoming webhook POST requests with an HTTP 202 Accepted status in <strong>under 50ms</strong> at p99.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">3. Service Credit Schedule</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border border-slate-200 text-xs sm:text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="p-3 font-semibold text-slate-900">Monthly Uptime</th>
                  <th className="p-3 font-semibold text-slate-900">Pro Credit</th>
                  <th className="p-3 font-semibold text-slate-900">Enterprise Credit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="p-3">99.0% &ndash; 99.89%</td>
                  <td className="p-3 font-semibold text-indigo-600">10% Credit</td>
                  <td className="p-3 font-semibold text-indigo-600">15% Credit</td>
                </tr>
                <tr>
                  <td className="p-3">95.0% &ndash; 98.99%</td>
                  <td className="p-3 font-semibold text-indigo-600">25% Credit</td>
                  <td className="p-3 font-semibold text-indigo-600">30% Credit</td>
                </tr>
                <tr>
                  <td className="p-3">&lt; 95.0%</td>
                  <td className="p-3 font-semibold text-indigo-600">50% Credit</td>
                  <td className="p-3 font-semibold text-indigo-600">100% Credit (Full Month)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">4. SLA Exclusions</h2>
          <ul className="list-disc pl-6 space-y-1 text-slate-600">
            <li>Scheduled maintenance communicated 48 hours in advance;</li>
            <li>Outages or rate limiting (HTTP 429) of customer destination endpoints;</li>
            <li>Upstream webhook provider outages (e.g. Stripe, Shopify disruptions);</li>
            <li>Force majeure events beyond our reasonable control.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">5. Claim Procedure</h2>
          <p>
            To receive a service credit, email <a href="mailto:billing@webhookmatrix.com" className="text-indigo-600 underline">billing@webhookmatrix.com</a> within thirty (30) days of the incident.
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
