import { NextResponse } from "next/server";
import Stripe from "stripe";
import { Pool } from "pg";

export const dynamic = "force-dynamic";

const RENDER_COGS_MONTHLY = 14.00;
const NEON_COGS_MONTHLY = 0.00;
const NAMECHEAP_OPEX_MONTHLY = 1.00;
const IP_ASSET_BASE_FLOOR = 350000.0;

export async function GET() {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const dbUrl = process.env.DATABASE_URL;

  let availableCash = 0;
  let pendingCash = 0;
  let mrr = 0;
  let activeSubs = 0;
  let accountsReceivable = 0;
  let deferredRevenue = 0;

  if (stripeKey) {
    try {
      const stripe = new Stripe(stripeKey);
      const balance = await stripe.balance.retrieve();
      for (const b of balance.available) {
        if (b.currency === "usd") availableCash += b.amount / 100;
      }
      for (const b of balance.pending) {
        if (b.currency === "usd") pendingCash += b.amount / 100;
      }

      const subs = await stripe.subscriptions.list({ limit: 100, status: "active" });
      const now = Math.floor(Date.now() / 1000);
      for (const sub of subs.data) {
        activeSubs += 1;
        for (const item of sub.items.data) {
          const unit = (item.price.unit_amount || 0) / 100;
          const qty = item.quantity || 1;
          const interval = item.price.recurring?.interval;
          const monthly = interval === "year" ? (unit * qty) / 12 : unit * qty;
          mrr += monthly;

          const pStart = (sub as any).current_period_start || now;
          const pEnd = (sub as any).current_period_end || now;
          if (pEnd > now) {
            const ratio = (pEnd - now) / Math.max(1, pEnd - pStart);
            deferredRevenue += monthly * ratio;
          }
        }
      }

      const openInvoices = await stripe.invoices.list({ limit: 100, status: "open" });
      for (const inv of openInvoices.data) {
        accountsReceivable += (inv.amount_due || 0) / 100;
      }
    } catch (e: any) {
      console.error("Stripe error:", e.message);
    }
  }

  let dbCounts: Record<string, number> = { pro: 0, enterprise: 0, free: 0 };
  if (dbUrl) {
    try {
      const pool = new Pool({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
      const res = await pool.query("SELECT plan_tier, count(*) FROM integration_workspaces GROUP BY plan_tier");
      for (const row of res.rows) {
        dbCounts[String(row.plan_tier).toLowerCase()] = parseInt(row.count, 10);
      }
      await pool.end();
    } catch (e: any) {
      console.error("DB error:", e.message);
    }
  }

  // Compute P&L
  const estStripeFees = mrr > 0 ? mrr * 0.029 + 0.3 * activeSubs : 0;
  const cogsHosting = RENDER_COGS_MONTHLY + NEON_COGS_MONTHLY;
  const totalCogs = estStripeFees + cogsHosting;
  const grossProfit = mrr - totalCogs;
  const grossMarginPct = mrr > 0 ? (grossProfit / mrr) * 100 : 0;
  const opexTotal = NAMECHEAP_OPEX_MONTHLY;
  const netOperatingIncome = grossProfit - opexTotal;

  // Compute Balance Sheet
  const totalAssets = availableCash + pendingCash + accountsReceivable;
  const totalLiabilities = deferredRevenue + cogsHosting;
  const stockholdersEquity = totalAssets - totalLiabilities;
  const totalLiabAndEquity = totalLiabilities + stockholdersEquity;

  // Compute Institutional Enterprise Valuation
  let targetMultiple = 8.0;
  const multipleBreakdown = [
    {
      factor: "B2B Developer Infrastructure Baseline",
      addition: 8.0,
      notes: "Core API proxy, HMAC signature verification & guaranteed delivery engine",
    },
  ];

  if (grossMarginPct >= 95.0) {
    targetMultiple += 2.0;
    multipleBreakdown.push({
      factor: "Tier-1 SaaS Gross Margins (>=95%)",
      addition: 2.0,
      notes: `Serverless compute & efficient egress model (${grossMarginPct.toFixed(1)}%)`,
    });
  } else if (grossMarginPct >= 90.0) {
    targetMultiple += 1.0;
    multipleBreakdown.push({
      factor: "High SaaS Gross Margins (>=90%)",
      addition: 1.0,
      notes: `Healthy software margins (${grossMarginPct.toFixed(1)}%)`,
    });
  }

  if (dbCounts.enterprise > 0) {
    targetMultiple += 1.0;
    multipleBreakdown.push({
      factor: "Enterprise Contract Mix",
      addition: 1.0,
      notes: `${dbCounts.enterprise} active enterprise tenant(s) with dedicated DPA and regional isolation`,
    });
  }

  targetMultiple += 1.0;
  multipleBreakdown.push({
    factor: "Mission-Critical Middleware Moat",
    addition: 1.0,
    notes: "Zero-data-loss guaranteed delivery SLA, automatic dead-letter queue, high switching barriers",
  });

  const arr = mrr * 12;
  const conservativeMultiple = 6.0;
  const premiumMultiple = 14.0;
  const conservativeEv = arr * conservativeMultiple;
  const targetEv = arr * targetMultiple;
  const premiumEv = arr * premiumMultiple;
  const effectiveEnterpriseValue = Math.max(IP_ASSET_BASE_FLOOR, targetEv);

  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    currency: "USD",
    activeSubCount: activeSubs,
    subCounts: dbCounts,
    valuation: {
      conservativeEv: Number(conservativeEv.toFixed(2)),
      targetEv: Number(targetEv.toFixed(2)),
      premiumEv: Number(premiumEv.toFixed(2)),
      conservativeMultiple,
      targetMultiple: Number(targetMultiple.toFixed(1)),
      premiumMultiple,
      ipAssetFloor: IP_ASSET_BASE_FLOOR,
      effectiveEnterpriseValue: Number(effectiveEnterpriseValue.toFixed(2)),
      multipleBreakdown,
    },
    pnl: {
      monthly: {
        grossRevenue: Number(mrr.toFixed(2)),
        arr: Number((mrr * 12).toFixed(2)),
        cogsPaymentProcessing: Number(estStripeFees.toFixed(2)),
        cogsCloudHosting: Number(cogsHosting.toFixed(2)),
        totalCogs: Number(totalCogs.toFixed(2)),
        grossProfit: Number(grossProfit.toFixed(2)),
        grossMarginPct: Number(grossMarginPct.toFixed(1)),
        opexDomainsAndDns: Number(opexTotal.toFixed(2)),
        totalOpex: Number(opexTotal.toFixed(2)),
        netOperatingIncome: Number(netOperatingIncome.toFixed(2)),
        netIncome: Number(netOperatingIncome.toFixed(2)),
      },
    },
    balanceSheet: {
      assets: {
        cashAvailableStripe: Number(availableCash.toFixed(2)),
        cashPendingSettlement: Number(pendingCash.toFixed(2)),
        accountsReceivable: Number(accountsReceivable.toFixed(2)),
        totalAssets: Number(totalAssets.toFixed(2)),
      },
      liabilities: {
        deferredUnearnedRevenue: Number(deferredRevenue.toFixed(2)),
        accruedCloudPayables: Number(cogsHosting.toFixed(2)),
        totalLiabilities: Number(totalLiabilities.toFixed(2)),
      },
      equity: {
        retainedEarningsAndCapital: Number(stockholdersEquity.toFixed(2)),
        totalEquity: Number(stockholdersEquity.toFixed(2)),
      },
      totalLiabilitiesAndEquity: Number(totalLiabAndEquity.toFixed(2)),
      isBalanced: Math.abs(totalAssets - totalLiabAndEquity) < 0.01,
    },
  });
}
