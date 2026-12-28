import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://webhookmatrix.com'),
  alternates: {
    canonical: '/',
  },
  title: {
    default: 'WebhookMatrix | B2B Webhook Matrix & Guaranteed Delivery Engine',
    template: '%s | WebhookMatrix',
  },
  description:
    'Enterprise-grade webhook ingestion bridge, programmatic retry engine, and 60+ B2B SaaS webhook integration recipes.',
  keywords: [
    'webhook delivery',
    'webhook retry engine',
    'webhook ingestion',
    'B2B webhooks',
    'Stripe webhooks',
    'Shopify webhooks',
    'HubSpot webhooks',
  ],
  openGraph: {
    title: 'WebhookMatrix | B2B Webhook Matrix & Guaranteed Delivery Engine',
    description:
      'Enterprise-grade webhook ingestion bridge, programmatic retry engine, and 60+ B2B SaaS webhook integration recipes.',
    url: 'https://webhookmatrix.com',
    siteName: 'WebhookMatrix',
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'WebhookMatrix | B2B Webhook Matrix & Guaranteed Delivery Engine',
    description:
      'Enterprise-grade webhook ingestion bridge, programmatic retry engine, and 3,000+ regional integration blueprints.',
  },
};

const GLOBAL_SCHEMA = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      name: 'WebhookMatrix',
      url: 'https://webhookmatrix.com',
      description: 'Guaranteed webhook delivery and programmatic SEO matrix.',
      potentialAction: {
        '@type': 'SearchAction',
        target: 'https://webhookmatrix.com/integrations?q={search_term_string}',
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'Organization',
      name: 'Barnes Enterprises LLC',
      url: 'https://webhookmatrix.com',
      logo: 'https://webhookmatrix.com/api/og?title=WebhookMatrix&badge=Barnes+Enterprises',
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(GLOBAL_SCHEMA) }}
        />
      </head>
      <body className="flex flex-col min-h-screen text-slate-900 bg-slate-50 antialiased selection:bg-indigo-500 selection:text-white">
        <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 text-white font-bold shadow-md shadow-indigo-500/20 group-hover:scale-105 transition-transform">
                WM
              </div>
              <div>
                <span className="text-xl font-extrabold tracking-tight text-slate-950">
                  Webhook<span className="text-indigo-600">Matrix</span>
                </span>
                <span className="ml-2 inline-flex items-center rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
                  Engine
                </span>
              </div>
            </Link>

            <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
              <Link href="/integrations" className="hover:text-indigo-600 transition-colors">
                Recipes (60)
              </Link>
              <Link href="/regions" className="hover:text-indigo-600 transition-colors">
                Regions (50)
              </Link>
              <Link href="/webhooks" className="hover:text-indigo-600 transition-colors">
                Pillars
              </Link>
              <Link href="/errors" className="hover:text-indigo-600 transition-colors">
                Errors
              </Link>
              <Link href="/tools/hmac-validator" className="hover:text-indigo-600 transition-colors">
                HMAC Debugger
              </Link>
              <Link href="/pricing" className="hover:text-indigo-600 transition-colors">
                Pricing
              </Link>
              <a
                href="https://github.com/DIFFTYPEOFVIBE/webhook-bridge-engine"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 transition-all hover:shadow"
              >
                GitHub Repo
              </a>
            </nav>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-slate-200 bg-white py-14 text-sm text-slate-500">
          <div className="mx-auto max-w-7xl px-6 space-y-10">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
              <div className="space-y-4 md:col-span-1">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white font-bold text-sm shadow-md shadow-indigo-500/20">
                    WM
                  </div>
                  <div>
                    <span className="font-extrabold text-slate-900 tracking-tight">WebhookMatrix</span>
                    <span className="ml-1.5 text-xs text-indigo-600 font-semibold">Engine</span>
                  </div>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Enterprise-grade webhook ingestion bridge, programmatic retry engine, and sovereign data boundary routing across 50 jurisdictions.
                </p>
                <div className="pt-2 text-xs text-slate-400">
                  Operated by <strong className="text-slate-700 font-semibold">Barnes Enterprises LLC</strong>.<br />
                  &copy; {new Date().getFullYear()} All rights reserved.
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">Architecture &amp; Tools</h4>
                <ul className="space-y-2 text-xs">
                  <li><Link href="/integrations" className="hover:text-indigo-600 transition-colors">Integration Recipes (60)</Link></li>
                  <li><Link href="/regions" className="hover:text-indigo-600 transition-colors">Sovereign Regions (50)</Link></li>
                  <li><Link href="/webhooks" className="hover:text-indigo-600 transition-colors">Ingress Pillars</Link></li>
                  <li><Link href="/errors" className="hover:text-indigo-600 transition-colors">Diagnostic Guides</Link></li>
                  <li><Link href="/tools/hmac-validator" className="hover:text-indigo-600 transition-colors">Free HMAC Debugger</Link></li>
                  <li><Link href="/pricing" className="hover:text-indigo-600 transition-colors">Self-Serve Pricing Plans</Link></li>
                  <li><Link href="/directory" className="hover:text-indigo-600 transition-colors">Master Index Directory</Link></li>
                </ul>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">Legal &amp; Trust</h4>
                <ul className="space-y-2 text-xs">
                  <li><Link href="/legal" className="text-indigo-600 font-medium hover:underline">Trust &amp; Compliance Center &rarr;</Link></li>
                  <li><Link href="/terms" className="hover:text-indigo-600 transition-colors">Terms of Service</Link></li>
                  <li><Link href="/privacy" className="hover:text-indigo-600 transition-colors">Privacy Policy (GDPR/CCPA)</Link></li>
                  <li><Link href="/dpa" className="hover:text-indigo-600 transition-colors">Data Processing Addendum (DPA)</Link></li>
                  <li><Link href="/sla" className="hover:text-indigo-600 transition-colors">Service Level Agreement (SLA)</Link></li>
                  <li><Link href="/security" className="hover:text-indigo-600 transition-colors">Security &amp; Encryption Controls</Link></li>
                  <li><Link href="/legal/subprocessors" className="hover:text-indigo-600 transition-colors">Authorized Sub-processors</Link></li>
                </ul>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">System &amp; Verification</h4>
                <ul className="space-y-2 text-xs">
                  <li><Link href="/dashboard/financials" className="hover:text-indigo-600 transition-colors">Real-Time Financial Statements</Link></li>
                  <li><Link href="/sitemap.xml" className="hover:text-indigo-600 transition-colors">XML Sitemap (3,124+ URLs)</Link></li>
                  <li><Link href="/robots.txt" className="hover:text-indigo-600 transition-colors">Robots.txt Directives</Link></li>
                  <li><Link href="/feed.xml" className="hover:text-indigo-600 transition-colors">RSS / Syndication Feed</Link></li>
                  <li><a href="https://github.com/DIFFTYPEOFVIBE/webhook-bridge-engine" target="_blank" rel="noreferrer" className="hover:text-indigo-600 transition-colors">Open-Source GitHub Repository</a></li>
                </ul>
              </div>
            </div>

            {/* Sitewide High-Demand Webhook Sync Internal Links */}
            <div className="border-t border-slate-100 pt-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-900 whitespace-nowrap">
                  Popular Database &amp; SaaS Syncs:
                </span>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600">
                  <Link href="/integrations/hubspot-to-postgres" className="hover:text-indigo-600 transition-colors font-medium">HubSpot to PostgreSQL</Link>
                  <span>&bull;</span>
                  <Link href="/integrations/intercom-to-postgres" className="hover:text-indigo-600 transition-colors font-medium">Intercom to PostgreSQL</Link>
                  <span>&bull;</span>
                  <Link href="/integrations/twilio-to-postgres" className="hover:text-indigo-600 transition-colors font-medium">Twilio to PostgreSQL</Link>
                  <span>&bull;</span>
                  <Link href="/integrations/pipedrive-to-postgres" className="hover:text-indigo-600 transition-colors font-medium">Pipedrive to PostgreSQL</Link>
                  <span>&bull;</span>
                  <Link href="/integrations/stripe-to-postgres" className="hover:text-indigo-600 transition-colors font-medium">Stripe to PostgreSQL</Link>
                  <span>&bull;</span>
                  <Link href="/integrations/shopify-to-google-sheets" className="hover:text-indigo-600 transition-colors font-medium">Shopify to Google Sheets</Link>
                  <span>&bull;</span>
                  <Link href="/integrations/stripe-to-slack" className="hover:text-indigo-600 transition-colors font-medium">Stripe to Slack</Link>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-4">
              <div>
                WebhookMatrix guarantees sub-15ms edge ingress, persistent queuing, and zero drop delivery.
              </div>
              <div className="flex items-center gap-4">
                <Link href="/privacy" className="hover:underline">Privacy</Link>
                <span>&bull;</span>
                <Link href="/terms" className="hover:underline">Terms</Link>
                <span>&bull;</span>
                <Link href="/dpa" className="hover:underline">DPA</Link>
                <span>&bull;</span>
                <Link href="/sla" className="hover:underline">SLA</Link>
              </div>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
