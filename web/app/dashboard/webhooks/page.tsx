import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { Pool } from "pg";

export const metadata: Metadata = {
  title: "Webhook Endpoints & Logs | WebhookMatrix Admin",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface EndpointRow {
  id: string;
  ingest_token: string;
  target_url: string;
  is_active: boolean;
  created_at: string;
  recipe_slug: string | null;
  recipe_title: string | null;
  total_deliveries: number;
  failed_deliveries: number;
}

interface DeliveryLogRow {
  id: string;
  endpoint_id: string;
  target_url: string;
  idempotency_key: string;
  status: string;
  attempt_count: number;
  last_http_status: number | null;
  last_error: string | null;
  next_retry_at: string | null;
  delivered_at: string | null;
  created_at: string;
}

const globalForPg = globalThis as typeof globalThis & { __pseoPgPool?: Pool };

function getPgPool(): Pool {
  if (!globalForPg.__pseoPgPool) {
    globalForPg.__pseoPgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      ssl: process.env.NODE_ENV === "production" || process.env.DATABASE_URL?.includes("neon.tech") ? { rejectUnauthorized: false } : undefined,
    });
  }
  return globalForPg.__pseoPgPool;
}

async function retryDeliveryAction(formData: FormData): Promise<void> {
  "use server";

  const deliveryId = String(formData.get("deliveryId") ?? "").trim();
  if (!deliveryId) return;

  const pool = getPgPool();
  await pool.query(
    `
    UPDATE webhook_delivery_logs
    SET
      status = 'pending',
      attempt_count = CASE WHEN status = 'exhausted' THEN 0 ELSE attempt_count END,
      next_retry_at = NOW(),
      last_error = NULL
    WHERE id = $1::uuid
      AND status IN ('retrying', 'exhausted', 'failed')
    `,
    [deliveryId]
  );

  revalidatePath("/dashboard/webhooks");
}

async function fetchDashboardData(): Promise<{
  endpoints: EndpointRow[];
  deliveries: DeliveryLogRow[];
}> {
  const pool = getPgPool();

  const [endpointsResult, deliveriesResult] = await Promise.all([
    pool.query<EndpointRow>(
      `
      SELECT
        e.id::text AS id,
        e.ingest_token,
        e.target_url,
        e.is_active,
        e.created_at::text AS created_at,
        CASE
          WHEN r.id IS NOT NULL THEN r.source_slug || '-to-' || r.target_slug
          ELSE NULL
        END AS recipe_slug,
        CASE
          WHEN r.id IS NOT NULL THEN r.source_name || ' → ' || r.target_name
          ELSE NULL
        END AS recipe_title,
        COUNT(d.id)::int AS total_deliveries,
        COUNT(d.id) FILTER (WHERE d.status IN ('retrying', 'exhausted'))::int AS failed_deliveries
      FROM webhook_endpoints e
      LEFT JOIN integration_recipes r ON r.id = e.recipe_id
      LEFT JOIN webhook_delivery_logs d ON d.endpoint_id = e.id
      GROUP BY e.id, r.id
      ORDER BY e.created_at DESC
      LIMIT 50
      `
    ),
    pool.query<DeliveryLogRow>(
      `
      SELECT
        d.id::text AS id,
        d.endpoint_id::text AS endpoint_id,
        e.target_url,
        d.idempotency_key,
        d.status,
        d.attempt_count,
        d.last_http_status,
        d.last_error,
        d.next_retry_at::text AS next_retry_at,
        d.delivered_at::text AS delivered_at,
        d.created_at::text AS created_at
      FROM webhook_delivery_logs d
      JOIN webhook_endpoints e ON e.id = d.endpoint_id
      ORDER BY d.created_at DESC
      LIMIT 100
      `
    ),
  ]);

  return {
    endpoints: endpointsResult.rows,
    deliveries: deliveriesResult.rows,
  };
}

function statusBadgeClasses(status: string): string {
  switch (status) {
    case "delivered":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "processing":
    case "pending":
      return "bg-sky-50 text-sky-700 border-sky-200";
    case "retrying":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "exhausted":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-neutral-100 text-neutral-700 border-neutral-200";
  }
}


export default async function WebhooksDashboardPage() {
  const { endpoints, deliveries } = await fetchDashboardData();
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://webhookmatrix.com").replace(/\/$/, "");

  return (
    <main className="mx-auto max-w-6xl px-6 py-10 space-y-10">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Webhook Endpoints &amp; Delivery Logs</h1>
          <p className="text-sm text-neutral-600">
            Monitor active ingest routes, inspect HMAC-signed outbound attempts, and requeue failed deliveries.
          </p>
        </div>
        <Link
          href="/dashboard/endpoints/new"
          className="inline-flex items-center justify-center rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
        >
          New Webhook Endpoint
        </Link>
      </header>

      {/* Active Endpoints Table */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Configured Endpoints ({endpoints.length})</h2>
        </div>

        <div className="overflow-x-auto rounded-lg border">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-neutral-50 border-b">
              <tr>
                <th className="px-4 py-3 font-medium">Integration</th>
                <th className="px-4 py-3 font-medium">Ingest URL</th>
                <th className="px-4 py-3 font-medium">Target Destination</th>
                <th className="px-4 py-3 font-medium">Deliveries</th>
                <th className="px-4 py-3 font-medium">State</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {endpoints.length > 0 ? (
                endpoints.map((ep) => (
                  <tr key={ep.id}>
                    <td className="px-4 py-3 font-medium">
                      {ep.recipe_slug && ep.recipe_title ? (
                        <Link
                          href={`/integrations/${ep.recipe_slug}`}
                          className="text-neutral-900 hover:underline"
                        >
                          {ep.recipe_title}
                        </Link>
                      ) : (
                        <span className="text-neutral-600">Custom JSON Bridge</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-neutral-700">
                      {`${baseUrl}/api/v1/webhooks/ingest/${ep.ingest_token}`}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-neutral-700 max-w-xs truncate" title={ep.target_url}>
                      {ep.target_url}
                    </td>
                    <td className="px-4 py-3 text-xs text-neutral-600">
                      <span>{ep.total_deliveries} total</span>
                      {ep.failed_deliveries > 0 && (
                        <span className="ml-2 text-amber-700 font-medium">
                          ({ep.failed_deliveries} retrying/exhausted)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          ep.is_active
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-neutral-100 text-neutral-600 border-neutral-200"
                        }`}
                      >
                        {ep.is_active ? "Active" : "Paused"}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-neutral-500">
                    No webhook endpoints configured yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Delivery Logs & Manual Retry Table */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Recent Delivery Logs ({deliveries.length})</h2>

        <div className="overflow-x-auto rounded-lg border">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-neutral-50 border-b">
              <tr>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">HTTP</th>
                <th className="px-4 py-3 font-medium">Attempts</th>
                <th className="px-4 py-3 font-medium">Idempotency Key</th>
                <th className="px-4 py-3 font-medium">Last Error / Next Retry</th>
                <th className="px-4 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {deliveries.length > 0 ? (
                deliveries.map((log) => {
                  const canRetry = log.status === "retrying" || log.status === "exhausted";
                  return (
                    <tr key={log.id}>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadgeClasses(
                            log.status
                          )}`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {log.last_http_status ? (
                          <span
                            className={
                              log.last_http_status >= 200 && log.last_http_status < 300
                                ? "text-emerald-600 font-semibold"
                                : "text-rose-600 font-semibold"
                            }
                          >
                            {log.last_http_status}
                          </span>
                        ) : (
                          <span className="text-neutral-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-neutral-600">
                        {log.attempt_count}
                      </td>
                      <td
                        className="px-4 py-3 font-mono text-xs text-neutral-700 max-w-[160px] truncate"
                        title={log.idempotency_key}
                      >
                        {log.idempotency_key}
                      </td>
                      <td className="px-4 py-3 text-xs text-neutral-600 max-w-xs">
                        {log.last_error ? (
                          <div className="truncate text-rose-600" title={log.last_error}>
                            {log.last_error}
                          </div>
                        ) : log.next_retry_at ? (
                          <div className="text-neutral-500">
                            Retry: {new Date(log.next_retry_at).toLocaleString()}
                          </div>
                        ) : log.delivered_at ? (
                          <div className="text-neutral-500">
                            Delivered: {new Date(log.delivered_at).toLocaleString()}
                          </div>
                        ) : (
                          <span className="text-neutral-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canRetry ? (
                          <form action={retryDeliveryAction} className="inline-block">
                            <input type="hidden" name="deliveryId" value={log.id} />
                            <button
                              type="submit"
                              className="rounded bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 border border-neutral-300 shadow-sm hover:bg-neutral-50 focus:outline-none focus:ring-2 focus:ring-neutral-400 cursor-pointer"
                            >
                              Retry Now
                            </button>
                          </form>
                        ) : (
                          <span className="text-xs text-neutral-400">None</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-neutral-500">
                    No delivery logs found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
