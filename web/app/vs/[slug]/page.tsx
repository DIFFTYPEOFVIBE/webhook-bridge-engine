import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { COMPARISONS } from "@/lib/comparisons_data";
import { generateFaqSchema } from "@/lib/schema";
import CheckoutButton from "@/components/CheckoutButton";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return Object.keys(COMPARISONS).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const comp = COMPARISONS[slug];
  if (!comp) return notFound();

  return {
    title: `${comp.title} | WebhookMatrix`,
    description: comp.summary,
    alternates: { canonical: `https://webhookmatrix.com/vs/${slug}` },
  };
}

export default async function ComparisonPage({ params }: PageProps) {
  const { slug } = await params;
  const comp = COMPARISONS[slug];
  if (!comp) return notFound();

  const faqSchema = generateFaqSchema(comp.faqs);

  return (
    <main className="mx-auto max-w-5xl px-6 py-12 space-y-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />

      <div className="space-y-4 text-center max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <span>Competitive Architecture Breakdown</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-950">
          {comp.title}
        </h1>
        <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
          {comp.tagline}
        </p>
      </div>

      {/* Feature Matrix Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">Direct Capability Matrix</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100/75 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-6 py-3 font-semibold">Capability</th>
                <th className="px-6 py-3 font-bold text-indigo-700">WebhookMatrix</th>
                <th className="px-6 py-3 font-semibold">{comp.competitorName}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {comp.matrix.map((row) => (
                <tr key={row.feature} className="hover:bg-slate-50/50">
                  <td className="px-6 py-3.5 font-medium text-slate-900">{row.feature}</td>
                  <td className="px-6 py-3.5 font-bold text-indigo-700">{row.webhookmatrix}</td>
                  <td className="px-6 py-3.5 text-slate-600">{row.competitor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pricing Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border-2 border-indigo-600 bg-indigo-50/20 p-6 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">WebhookMatrix Plan</span>
            <div className="text-xl font-bold text-slate-950 mt-1">Starting at $49 / month</div>
            <p className="text-xs text-slate-600 mt-2">{comp.pricingComparison.webhookmatrix}</p>
          </div>
          <div className="mt-6">
            <CheckoutButton plan="pro" className="w-full rounded-lg bg-indigo-600 py-2.5 text-center text-xs font-bold text-white hover:bg-indigo-700 shadow-sm">
              Start with Pro ($49/mo)
            </CheckoutButton>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">{comp.competitorName} Pricing</span>
            <div className="text-xl font-bold text-slate-950 mt-1">Metered / Enterprise Only</div>
            <p className="text-xs text-slate-600 mt-2">{comp.pricingComparison.competitor}</p>
          </div>
          <div className="mt-6">
            <Link href="/pricing" className="block w-full rounded-lg border border-slate-300 py-2.5 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50">
              Compare All WebhookMatrix Plans
            </Link>
          </div>
        </div>
      </div>

      {/* FAQs */}
      <section className="space-y-4 pt-6 border-t">
        <h2 className="text-xl font-bold tracking-tight text-slate-950">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {comp.faqs.map((f) => (
            <div key={f.question} className="rounded-lg border border-slate-200 bg-white p-4 space-y-1">
              <h3 className="text-sm font-bold text-slate-900">{f.question}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{f.answer}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
