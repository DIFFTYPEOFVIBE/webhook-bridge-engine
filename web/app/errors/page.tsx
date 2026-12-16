import type { Metadata } from "next";
import Link from "next/link";
import { ERROR_GUIDES } from "@/lib/errors_data";

export const metadata: Metadata = {
  title: "Webhook Error Diagnostic Guides & Troubleshooting | WebhookMatrix",
  description:
    "Step-by-step diagnostic fixes for signature verification failures, 429 rate limits, 504 timeouts, and dropped webhook events.",
  alternates: {
    canonical: "https://webhookmatrix.com/errors",
  },
};

export default function ErrorsDirectoryPage() {
  const guides = Object.values(ERROR_GUIDES);

  return (
    <div className="mx-auto max-w-6xl px-6 py-14 space-y-12">
      <header className="border-b pb-8 max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 mb-4">
          <span>Production Webhook Diagnostics</span>
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
          Webhook Error Diagnostic Guides
        </h1>
        <p className="mt-4 text-lg text-slate-600 leading-relaxed">
          Resolve failing webhook signatures, rate limit drops, and gateway timeouts with verified code snippets and zero-loss queuing architecture.
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        {guides.map((guide) => (
          <article
            key={guide.slug}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-rose-400 hover:shadow-md transition-all"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-semibold uppercase text-rose-600 bg-rose-50 px-2 py-0.5 rounded">
                  {guide.errorCode}
                </span>
                <span className="text-xs text-slate-400 font-medium">{guide.sourceService}</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 hover:text-rose-600 transition-colors">
                <Link href={`/errors/${guide.slug}`}>{guide.title}</Link>
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">{guide.symptom}</p>
            </div>

            <div className="pt-4 border-t mt-4 flex items-center justify-between text-xs font-semibold text-rose-600">
              <Link href={`/errors/${guide.slug}`}>Read diagnostic guide &amp; fix code →</Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
