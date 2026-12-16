import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://webhookmatrix.com'),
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

        <footer className="border-t border-slate-200 bg-white py-12 text-sm text-slate-500">
          <div className="mx-auto max-w-7xl px-6 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white font-bold text-xs">
                WM
              </div>
              <span className="font-semibold text-slate-800">WebhookMatrix</span>
              <span>— Guaranteed webhook ingestion, retries, and SLA verification.</span>
            </div>
            <div className="flex items-center gap-6">
              <Link href="/integrations" className="hover:text-slate-900 transition-colors">
                Integrations
              </Link>
              <Link href="/regions" className="hover:text-slate-900 transition-colors">
                Regions
              </Link>
              <Link href="/webhooks" className="hover:text-slate-900 transition-colors">
                Pillars
              </Link>
              <Link href="/errors" className="hover:text-slate-900 transition-colors">
                Errors
              </Link>
              <Link href="/tools/hmac-validator" className="hover:text-slate-900 transition-colors">
                HMAC Debugger
              </Link>
              <Link href="/pricing" className="hover:text-slate-900 transition-colors">
                Pricing
              </Link>
              <Link href="/directory" className="hover:text-slate-900 transition-colors">
                Directory
              </Link>
              <Link href="/dashboard/financials" className="hover:text-slate-900 transition-colors">
                Financials
              </Link>
              <Link href="/sitemap.xml" className="hover:text-slate-900 transition-colors">
                XML Sitemap
              </Link>
              <Link href="/robots.txt" className="hover:text-slate-900 transition-colors">
                Robots.txt
              </Link>
              <span>© {new Date().getFullYear()} Barnes Enterprises LLC</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
