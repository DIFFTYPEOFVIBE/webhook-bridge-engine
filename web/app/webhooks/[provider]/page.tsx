import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PROVIDER_PILLARS } from "@/lib/providers_data";
import { generateFaqSchema } from "@/lib/schema";

export const revalidate = 3600;

export function generateStaticParams() {
  return Object.keys(PROVIDER_PILLARS).map((slug) => ({ provider: slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ provider: string }> }): Promise<Metadata> {
  const { provider } = await params;
  const p = PROVIDER_PILLARS[provider];
  if (!p) return { title: "Provider Not Found" };
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://webhookmatrix.com").replace(/\/+$/, "");
  return {
    title: `${p.name} Webhook Architecture: Retries, HMAC & Reliability | WebhookMatrix`,
    description: `Complete guide to ${p.name} webhooks. ${p.retryWindowHours}h retries, ${p.signatureHeader} HMAC validation, and zero-drop ingress.`,
    alternates: { canonical: `${base}/webhooks/${p.slug}` },
  };
}

export default async function ProviderPillarPage({ params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const p = PROVIDER_PILLARS[provider];
  if (!p) notFound();
  const faqSchema = generateFaqSchema(p.faqs);

  return (
    <main className="mx-auto max-w-5xl px-6 py-12 space-y-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />

      <nav className="text-sm text-slate-500 flex items-center gap-2">
        <Link href="/" className="hover:underline">Home</Link>
        <span>/</span>
        <Link href="/webhooks" className="hover:underline">Webhooks</Link>
        <span>/</span>
        <span className="text-slate-900 font-medium">{p.name}</span>
      </nav>

      <header className="space-y-3 border-b pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">{p.name} Standard</span>
          <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">{p.timeoutSeconds}s Timeout</span>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{p.retryWindowHours}h Window</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950">
          {p.name} Webhook Architecture
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl">{p.tagline}</p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2.5 shadow-sm">
          <h2 className="text-base font-bold text-slate-950">Delivery &amp; Retry Tolerances</h2>
          <div className="text-xs space-y-1 border-b pb-2">
            <div className="flex justify-between"><span className="text-slate-500">Timeout:</span><span className="font-semibold text-rose-600">{p.timeoutSeconds}s</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Retries:</span><span className="font-semibold">{p.retryWindowHours}h ({p.maxAttempts} Attempts)</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Header:</span><span className="font-mono text-indigo-600">{p.signatureHeader}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Algorithm:</span><span className="font-mono">{p.signatureAlgorithm}</span></div>
          </div>
          <p className="text-xs text-amber-800 bg-amber-50 p-2 rounded border border-amber-200"><strong>Policy: </strong>{p.endpointDisablePolicy}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 shadow-sm">
          <h2 className="text-base font-bold text-slate-950">Key Vulnerabilities</h2>
          <ul className="space-y-1 text-xs text-slate-600">
            {p.keyVulnerabilities.map((v) => <li key={v} className="bg-slate-50 p-2 rounded border border-slate-100">{v}</li>)}
          </ul>
        </div>
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-bold tracking-tight text-slate-950">Architecture Overview</h2>
        <div className="rounded-xl border bg-white p-5 text-xs text-slate-600 leading-relaxed shadow-sm">
          <p>{p.architectureOverview}</p>
        </div>
      </section>

      <section className="space-y-3 pt-4 border-t">
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-bold tracking-tight text-slate-950">Recommended {p.name} Recipes</h2>
          <Link href="/integrations" className="text-xs font-semibold text-indigo-600 hover:text-indigo-500">All 60 recipes →</Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
          {p.recommendedRecipes.map((rec) => (
            <Link key={rec.slug} href={`/integrations/${rec.slug}`} className="rounded-lg border bg-white p-3 hover:border-indigo-400 text-xs shadow-sm block">
              <p className="font-bold text-slate-900">{rec.name}</p>
              <span className="text-indigo-600 mt-1 block">Inspect recipe →</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-3 pt-4 border-t">
        <h2 className="text-lg font-bold tracking-tight text-slate-950">Frequently Asked Questions</h2>
        <div className="space-y-2">
          {p.faqs.map((faq) => (
            <div key={faq.question} className="rounded-lg border bg-white p-3.5 space-y-0.5 text-xs">
              <h3 className="font-bold text-slate-900">{faq.question}</h3>
              <p className="text-slate-600">{faq.answer}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl bg-slate-950 text-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-xl">
        <div>
          <h2 className="text-base font-bold">Deploy a Bulletproof {p.name} Ingress Proxy</h2>
          <p className="text-xs text-slate-400">Under 50ms ingress acknowledgement, edge HMAC validation, and automatic retries.</p>
        </div>
        <Link href="/dashboard/endpoints/new" className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 shrink-0">
          Create Ingest Endpoint
        </Link>
      </section>
    </main>
  );
}

