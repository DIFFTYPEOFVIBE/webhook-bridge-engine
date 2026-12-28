import type { Metadata } from 'next';
import Link from 'next/link';
import HeroPlayground from '@/components/HeroPlayground';

export const metadata: Metadata = {
  title: 'WebhookMatrix | B2B Webhook Matrix & Guaranteed Delivery Engine',
  description:
    'Enterprise-grade webhook ingestion bridge, programmatic retry engine, and 60+ B2B SaaS webhook integration recipes.',
  alternates: {
    canonical: 'https://webhookmatrix.com',
  },
};

const FEATURED = [
  { slug: 'hubspot-to-postgres', source: 'HubSpot', target: 'PostgreSQL', desc: 'Sync contacts, deals, and engagement webhooks directly into Postgres tables in real time.', tag: 'Database Sync' },
  { slug: 'intercom-to-postgres', source: 'Intercom', target: 'PostgreSQL', desc: 'Stream conversations, customer tickets, and user attributes into relational database storage.', tag: 'Database Sync' },
  { slug: 'twilio-to-postgres', source: 'Twilio', target: 'PostgreSQL', desc: 'Log inbound SMS, call records, and delivery receipt status webhooks with zero dropped events.', tag: 'Database Sync' },
  { slug: 'pipedrive-to-postgres', source: 'Pipedrive', target: 'PostgreSQL', desc: 'Replicate deals, pipeline stage progressions, and contact updates straight to Postgres.', tag: 'Database Sync' },
  { slug: 'stripe-to-postgres', source: 'Stripe', target: 'PostgreSQL', desc: 'Automate invoice line items, charge settlements, and customer balances into relational SQL.', tag: 'Billing Sync' },
  { slug: 'stripe-to-slack', source: 'Stripe', target: 'Slack', desc: 'Instant alerts on paid invoices and subscription cancellations with payload validation.', tag: 'Billing Alerts' },
  { slug: 'shopify-to-google-sheets', source: 'Shopify', target: 'Google Sheets', desc: 'Stream live order creation, fulfillment, and refunds into team spreadsheets.', tag: 'E-Commerce' },
  { slug: 'clerk-to-supabase', source: 'Clerk', target: 'Supabase', desc: 'Mirrors user signup and session events directly into public.users with zero drops.', tag: 'Auth Sync' },
  { slug: 'github-to-notion', source: 'GitHub', target: 'Notion', desc: 'Creates sprint board items and release changelog records on pull request merges.', tag: 'DevOps' },
];

export default function HomePage() {
  return (
    <div className="space-y-16 pb-20">
      <section className="bg-gradient-to-b from-indigo-50/50 via-white to-slate-50 pt-16 pb-12">
        <div className="mx-auto max-w-7xl px-6 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-4 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20 mb-6">
            <span className="h-2 w-2 rounded-full bg-indigo-600"></span>
            60 B2B Integration Recipes Live
          </div>

          <h1 className="mx-auto max-w-4xl text-4xl font-extrabold tracking-tight text-slate-950 sm:text-6xl">
            The Guaranteed <br />
            <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
              Webhook Delivery
            </span> Matrix
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
            Eliminate silent drops and transient downtime. WebhookMatrix bridges 60+ SaaS platforms with sub-millisecond SLA routing, automatic exponential backoff, and full audit logs.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/integrations"
              className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-md hover:bg-indigo-500 transition-all"
            >
              Browse All 60 Integrations →
            </Link>
            <a
              href="https://github.com/DIFFTYPEOFVIBE/webhook-bridge-engine"
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              GitHub Source
            </a>
          </div>

          {/* Interactive Hero Webhook Debugger */}
          <div className="mt-10">
            <HeroPlayground />
          </div>

          <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-4 border-y border-slate-200 bg-white/70 py-6">
            <div>
              <div className="text-2xl font-extrabold text-slate-950">60</div>
              <div className="text-xs text-slate-500 font-semibold uppercase">Recipes</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-indigo-600">0</div>
              <div className="text-xs text-slate-500 font-semibold uppercase">Drops</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-slate-950">&lt; 1ms</div>
              <div className="text-xs text-slate-500 font-semibold uppercase">SLA Time</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-violet-600">15m</div>
              <div className="text-xs text-slate-500 font-semibold uppercase">IndexNow Sync</div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6">
        <div className="flex items-end justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Featured Webhook Pairings
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Battle-tested integration recipes with ready-to-run signatures and transformation code.
            </p>
          </div>
          <Link href="/integrations" className="text-sm font-semibold text-indigo-600 hover:text-indigo-500">
            View all 60 →
          </Link>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FEATURED.map((recipe) => (
            <Link
              key={recipe.slug}
              href={`/integrations/${recipe.slug}`}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-indigo-400 hover:shadow-md transition-all"
            >
              <div>
                <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 mb-3">
                  {recipe.tag}
                </span>
                <div className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                  {recipe.source} → {recipe.target}
                </div>
                <p className="mt-2 text-sm text-slate-600">
                  {recipe.desc}
                </p>
              </div>
              <div className="mt-4 text-xs font-semibold text-indigo-600">
                View recipe →
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
