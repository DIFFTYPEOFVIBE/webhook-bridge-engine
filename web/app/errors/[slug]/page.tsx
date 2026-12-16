import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ERROR_GUIDES } from "@/lib/errors_data";
import { generateFaqSchema, generateHowToSchema } from "@/lib/schema";

export const revalidate = 3600;

export function generateStaticParams() {
  return Object.keys(ERROR_GUIDES).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = ERROR_GUIDES[slug];
  if (!guide) return { title: "Error Guide Not Found" };
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://webhookmatrix.com").replace(/\/+$/, "");
  return {
    title: `${guide.title} | WebhookMatrix Troubleshooting`,
    description: `Diagnose and fix ${guide.errorCode}. Root cause analysis, code solution, and architectural prevention.`,
    alternates: { canonical: `${base}/errors/${guide.slug}` },
  };
}

export default async function ErrorDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = ERROR_GUIDES[slug];
  if (!guide) notFound();

  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://webhookmatrix.com").replace(/\/+$/, "");
  const pageUrl = `${base}/errors/${guide.slug}`;
  const faqSchema = generateFaqSchema(guide.faqList);
  const howToSchema = generateHowToSchema(guide.title, guide.rootCause, guide.howToSteps);

  return (
    <main className="mx-auto max-w-4xl px-6 py-12 space-y-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(howToSchema) }} />

      <nav className="text-sm text-slate-500 flex items-center gap-2">
        <Link href="/" className="hover:underline">Home</Link>
        <span>/</span>
        <Link href="/errors" className="hover:underline">Errors</Link>
        <span>/</span>
        <span className="text-slate-900 font-medium truncate">{guide.title}</span>
      </nav>

      <header className="space-y-3 border-b pb-6">
        <div className="flex items-center gap-2">
          <span className="rounded bg-rose-50 px-2.5 py-1 text-xs font-mono font-semibold text-rose-700">{guide.errorCode}</span>
          <span className="rounded bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{guide.sourceService}</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950">{guide.title}</h1>
        <p className="text-base text-slate-600 leading-relaxed">{guide.symptom}</p>
      </header>

      {/* Root Cause Analysis */}
      <section className="rounded-xl border border-rose-200 bg-rose-50/50 p-5 space-y-2">
        <h2 className="text-base font-bold text-rose-950">Root Cause Analysis</h2>
        <p className="text-sm text-rose-900 leading-relaxed">{guide.rootCause}</p>
      </section>

      {/* Verified Fix Code */}
      <section className="space-y-3">
        <h2 className="text-xl font-bold tracking-tight text-slate-950">Verified Fix Code</h2>
        <div className="rounded-xl bg-slate-950 p-5 text-slate-100 shadow-xl overflow-x-auto">
          <pre className="text-xs font-mono leading-relaxed"><code>{guide.fixCode}</code></pre>
        </div>
      </section>

      {/* Step-by-Step Resolution */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold tracking-tight text-slate-950">Step-by-Step Resolution</h2>
        <div className="space-y-3">
          {guide.howToSteps.map((step, idx) => (
            <div key={step.name} className="flex gap-4 rounded-lg border border-slate-200 bg-white p-4">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                {idx + 1}
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">{step.name}</h3>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{step.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section className="space-y-4 border-t pt-8">
        <h2 className="text-xl font-bold tracking-tight text-slate-950">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {guide.faqList.map((faq) => (
            <div key={faq.question} className="rounded-lg border border-slate-200 bg-white p-4 space-y-1">
              <h3 className="text-sm font-bold text-slate-900">{faq.question}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{faq.answer}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="rounded-xl bg-slate-950 text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 shadow-xl">
        <div>
          <h2 className="text-lg font-bold">Eliminate Webhook Failures with WebhookMatrix</h2>
          <p className="text-xs text-slate-400 mt-1">Automatic HMAC validation, zero-loss queue buffering, and SLA alerts.</p>
        </div>
        <Link href="/dashboard/endpoints/new" className="rounded-lg bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors shrink-0">
          Create Ingest Endpoint
        </Link>
      </section>
    </main>
  );
}
