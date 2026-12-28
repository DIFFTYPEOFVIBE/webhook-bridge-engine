import { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";

export const metadata: Metadata = {
  title: "Financial Statements | WebhookMatrix Admin",
  description: "Real-time SaaS Profit & Loss and Balance Sheet engine.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

async function getFinancials() {
  const host = (await headers()).get("host") || "webhookmatrix.com";
  const protocol = process.env.NODE_ENV === "development" ? "http" : "https";
  const res = await fetch(`${protocol}://${host}/api/financials`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch financials");
  return res.json();
}

export default async function FinancialsPage() {
  let data: any = null;
  try {
    data = await getFinancials();
  } catch (e: any) {
    data = null;
  }

  if (!data) {
    return (
      <main className="mx-auto max-w-6xl px-6 py-12">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-800">
          Failed to load live financial statements. Check your database and Stripe credentials.
        </div>
      </main>
    );
  }

  const pnl = data.pnl.monthly;
  const bs = data.balanceSheet;
  const subs = data.subCounts;
  const val = data.valuation || {
    effectiveEnterpriseValue: 350000.0,
    targetMultiple: 10.0,
    targetEv: 0.0,
    conservativeEv: 0.0,
    premiumEv: 0.0,
    ipAssetFloor: 350000.0,
    multipleBreakdown: [],
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between border-b border-slate-200 pb-8">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">
            <Link href="/dashboard/webhooks" className="hover:text-indigo-600 transition-colors">Dashboard</Link>
            <span>/</span>
            <span className="text-indigo-600">Financial Reporting</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 mt-2">
            Automated Financial Statements
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time GAAP-compliant SaaS Income Statement, Balance Sheet, and Institutional Valuation Engine synchronized with Stripe and Neon PostgreSQL.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
            Target Multiple: {val.targetMultiple.toFixed(1)}x ARR
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Accounting Identity: {bs.isBalanced ? "Balanced ($0.00 Variance)" : "Discrepancy"}
          </span>
        </div>
      </div>

      {/* KPI Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 my-8">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">Monthly Recurring Revenue</div>
          <div className="text-2xl font-bold text-slate-900 mt-2">${pnl.grossRevenue.toFixed(2)}</div>
          <div className="text-xs text-slate-500 mt-1">ARR: ${pnl.arr.toFixed(2)}</div>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-sm">
          <div className="text-xs font-bold text-indigo-700 uppercase tracking-wider">Implied Valuation (EV)</div>
          <div className="text-2xl font-black text-indigo-950 mt-2">
            ${val.effectiveEnterpriseValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-indigo-600 font-medium mt-1">Multiple: {val.targetMultiple.toFixed(1)}x ARR</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">Stripe Cleared Cash</div>
          <div className="text-2xl font-bold text-slate-900 mt-2">${bs.assets.cashAvailableStripe.toFixed(2)}</div>
          <div className="text-xs text-slate-500 mt-1">Pending: ${bs.assets.cashPendingSettlement.toFixed(2)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">Gross Margin %</div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{pnl.grossMarginPct}%</div>
          <div className="text-xs text-slate-500 mt-1">COGS: ${pnl.totalCogs.toFixed(2)}/mo</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">Registered Tenants</div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{subs.enterprise + subs.pro + subs.free}</div>
          <div className="text-xs text-slate-500 mt-1">Enterprise: {subs.enterprise} | Pro: {subs.pro}</div>
        </div>
      </div>

      {/* Section 1: Profit & Loss Statement */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden mb-8">
        <div className="border-b border-slate-200 bg-slate-50/50 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">1. Profit &amp; Loss Statement (Monthly Run-Rate)</h2>
          <p className="text-xs text-slate-500 mt-0.5">Summary of monthly subscription ingress, direct infrastructure COGS, and net earnings.</p>
        </div>
        <div className="divide-y divide-slate-100 text-sm">
          <div className="flex justify-between px-6 py-3 font-semibold text-slate-900 bg-slate-50/30">
            <span>Gross Subscription Revenue</span>
            <span>${pnl.grossRevenue.toFixed(2)}</span>
          </div>
          <div className="flex justify-between px-6 py-2.5 text-slate-600 pl-10">
            <span>Payment Gateway Fees (Stripe 2.9% + $0.30)</span>
            <span className="text-slate-500">-${pnl.cogsPaymentProcessing.toFixed(2)}</span>
          </div>
          <div className="flex justify-between px-6 py-2.5 text-slate-600 pl-10">
            <span>Cloud Compute &amp; DB Ingress (Render + Neon)</span>
            <span className="text-slate-500">-${pnl.cogsCloudHosting.toFixed(2)}</span>
          </div>
          <div className="flex justify-between px-6 py-3 font-semibold text-slate-900 bg-slate-50/50">
            <span>Total Cost of Goods Sold (COGS)</span>
            <span className="text-rose-600">-${pnl.totalCogs.toFixed(2)}</span>
          </div>
          <div className="flex justify-between px-6 py-3.5 font-bold text-indigo-700 bg-indigo-50/30">
            <span>GROSS PROFIT</span>
            <span>${pnl.grossProfit.toFixed(2)}</span>
          </div>
          <div className="flex justify-between px-6 py-2.5 text-slate-600 pl-10">
            <span>Domain Registrar &amp; DNS Amortization (Namecheap)</span>
            <span className="text-slate-500">-${pnl.opexDomainsAndDns.toFixed(2)}</span>
          </div>
          <div className="flex justify-between px-6 py-4 font-extrabold text-base text-slate-900 bg-slate-100/60 border-t border-slate-200">
            <span>NET OPERATING INCOME (EBITDA)</span>
            <span className={pnl.netOperatingIncome >= 0 ? "text-emerald-700" : "text-rose-600"}>
              ${pnl.netOperatingIncome.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* Section 2: Balance Sheet */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50/50 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">2. Balance Sheet (Point-in-Time)</h2>
            <p className="text-xs text-slate-500 mt-0.5">Assets = Liabilities + Stockholders' Equity</p>
          </div>
          <span className="rounded bg-slate-100 px-2 py-1 text-xs font-mono text-slate-600">
            Generated: {new Date(data.generatedAt).toLocaleTimeString()}
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 text-sm">
          <div>
            <div className="bg-slate-50/80 px-6 py-2.5 font-bold text-slate-800 uppercase text-xs tracking-wider">
              Assets
            </div>
            <div className="divide-y divide-slate-100">
              <div className="flex justify-between px-6 py-2.5 text-slate-700">
                <span>Stripe Cleared Cash</span>
                <span className="font-mono">${bs.assets.cashAvailableStripe.toFixed(2)}</span>
              </div>
              <div className="flex justify-between px-6 py-2.5 text-slate-700">
                <span>Pending Settlement (In-Flight)</span>
                <span className="font-mono">${bs.assets.cashPendingSettlement.toFixed(2)}</span>
              </div>
              <div className="flex justify-between px-6 py-2.5 text-slate-700">
                <span>Accounts Receivable (Dunning)</span>
                <span className="font-mono">${bs.assets.accountsReceivable.toFixed(2)}</span>
              </div>
              <div className="flex justify-between px-6 py-3.5 font-bold text-slate-900 bg-slate-50/50 border-t border-slate-200">
                <span>TOTAL ASSETS</span>
                <span className="font-mono text-indigo-700">${bs.assets.totalAssets.toFixed(2)}</span>
              </div>
            </div>
          </div>
          <div>
            <div className="bg-slate-50/80 px-6 py-2.5 font-bold text-slate-800 uppercase text-xs tracking-wider">
              Liabilities &amp; Stockholders' Equity
            </div>
            <div className="divide-y divide-slate-100">
              <div className="flex justify-between px-6 py-2.5 text-slate-700">
                <span>Deferred (Unearned) Revenue</span>
                <span className="font-mono">${bs.liabilities.deferredUnearnedRevenue.toFixed(2)}</span>
              </div>
              <div className="flex justify-between px-6 py-2.5 text-slate-700">
                <span>Accrued Cloud Payables</span>
                <span className="font-mono">${bs.liabilities.accruedCloudPayables.toFixed(2)}</span>
              </div>
              <div className="flex justify-between px-6 py-2.5 font-semibold text-slate-800 bg-slate-50/30">
                <span>Total Liabilities</span>
                <span className="font-mono">${bs.liabilities.totalLiabilities.toFixed(2)}</span>
              </div>
              <div className="flex justify-between px-6 py-2.5 text-slate-700">
                <span>Retained Earnings &amp; Capital</span>
                <span className="font-mono">${bs.equity.retainedEarningsAndCapital.toFixed(2)}</span>
              </div>
              <div className="flex justify-between px-6 py-3.5 font-bold text-slate-900 bg-slate-50/50 border-t border-slate-200">
                <span>TOTAL LIABILITIES &amp; EQUITY</span>
                <span className="font-mono text-indigo-700">${bs.totalLiabilitiesAndEquity.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Institutional Enterprise Valuation Engine */}
      <div className="rounded-xl border border-indigo-200 bg-white shadow-sm overflow-hidden my-8">
        <div className="border-b border-indigo-100 bg-gradient-to-r from-indigo-50/70 to-purple-50/40 px-6 py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-800 tracking-wide uppercase mb-1">
              Valuation Synthesis
            </div>
            <h2 className="text-lg font-black text-slate-950">
              3. Institutional Enterprise Valuation Engine (10x–12x ARR Model)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Defensible SaaS valuation model dynamically updated from live Stripe ledger metrics, gross margin efficiency, and verified tenant mix.
            </p>
          </div>
          <div className="text-right">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Effective Enterprise Value</div>
            <div className="text-2xl font-black text-indigo-900">
              ${val.effectiveEnterpriseValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        {/* 3 Scenario Comparison Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 border-b border-slate-200 text-sm">
          <div className="p-5 bg-slate-50/30">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Conservative Scenario</div>
            <div className="text-xl font-bold text-slate-800 mt-2">
              ${val.conservativeEv.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-xs text-slate-500 mt-1">Multiplier: {val.conservativeMultiple.toFixed(1)}x ARR</div>
            <p className="text-xs text-slate-500 mt-2">Trough valuation multiple applied during risk-off market conditions.</p>
          </div>

          <div className="p-5 bg-indigo-50/20 ring-1 ring-inset ring-indigo-500/10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-700 uppercase tracking-wider">Target Case (Dynamic)</span>
              <span className="inline-flex items-center rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
                Active Benchmark
              </span>
            </div>
            <div className="text-2xl font-extrabold text-indigo-950 mt-2">
              ${val.targetEv.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-xs text-indigo-700 font-semibold mt-1">Applied Multiple: {val.targetMultiple.toFixed(1)}x ARR</div>
            <p className="text-xs text-slate-600 mt-2">Standard dev-infra multiple adjusted for gross margins &gt;95% and enterprise mix.</p>
          </div>

          <div className="p-5 bg-slate-50/30">
            <div className="text-xs font-bold text-purple-700 uppercase tracking-wider">Top-Decile Premium</div>
            <div className="text-xl font-bold text-purple-950 mt-2">
              ${val.premiumEv.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-xs text-purple-600 mt-1">Multiplier: {val.premiumMultiple.toFixed(1)}x ARR</div>
            <p className="text-xs text-slate-500 mt-2">Premium multiple commanded by sticky dev tools with &gt;110% Net Dollar Retention.</p>
          </div>
        </div>

        {/* Quality Multiplier Breakdown */}
        <div className="p-6">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
            Multiplier Quality Scorecard (+{val.targetMultiple.toFixed(1)}x Total Weight)
          </h3>
          <div className="space-y-2">
            {val.multipleBreakdown.map((item: any, idx: number) => (
              <div key={idx} className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50/60 px-3 py-2 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center rounded bg-indigo-600 px-2 py-0.5 font-mono font-bold text-white text-[11px]">
                    +{item.addition.toFixed(1)}x
                  </span>
                  <span className="font-bold text-slate-900">{item.factor}</span>
                </div>
                <span className="text-slate-500 text-right">{item.notes}</span>
              </div>
            ))}
          </div>

          {/* Operational Levers */}
          <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Automated Levers Systematically Expanding Enterprise Valuation
            </h4>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="rounded border border-slate-200 bg-white p-3">
                <span className="font-bold text-slate-900">1. Usage Upgrades</span>
                <p className="text-slate-500 mt-1">Automated quota triggers driving Pro/Enterprise expansions.</p>
              </div>
              <div className="rounded border border-slate-200 bg-white p-3">
                <span className="font-bold text-slate-900">2. Pre-Dunning Sentinel</span>
                <p className="text-slate-500 mt-1">Daily card sweeps eliminating involuntary churn.</p>
              </div>
              <div className="rounded border border-slate-200 bg-white p-3">
                <span className="font-bold text-slate-900">3. Organic pSEO Scale</span>
                <p className="text-slate-500 mt-1">3,000+ recipes driving zero-CAC high-intent developer acquisition.</p>
              </div>
              <div className="rounded border border-slate-200 bg-white p-3">
                <span className="font-bold text-slate-900">4. Serverless Economics</span>
                <p className="text-slate-500 mt-1">Render + Neon compute guaranteeing ~96% sustained gross margins.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

    </main>
  );
}
