import crypto from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { Pool } from "pg";
import { ProvisionForm, type RecipeOption, type ProvisionedResult } from "./ProvisionForm";

export const metadata: Metadata = {
  title: "New Webhook Endpoint | WebhookMatrix Admin",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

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

function isValidHttpsOrLocalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === "https:") return true;
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function listPublishedRecipes(): Promise<RecipeOption[]> {
  const pool = getPgPool();
  const { rows } = await pool.query<RecipeOption>(
    `
    SELECT
      id::text AS id,
      source_slug,
      source_name,
      target_slug,
      target_name,
      category,
      field_mappings
    FROM integration_recipes
    WHERE is_published = TRUE
    ORDER BY source_name ASC, target_name ASC
    `
  );
  return rows;
}



async function createEndpointAction(
  _prevState: { error?: string; created?: ProvisionedResult } | null,
  formData: FormData
): Promise<{ error?: string; created?: ProvisionedResult }> {
  "use server";

  const targetUrl = String(formData.get("targetUrl") ?? "").trim();
  const recipeIdRaw = String(formData.get("recipeId") ?? "").trim();
  const customFieldsJson = String(formData.get("customFieldsJson") ?? "").trim();
  const staticFieldsJson = String(formData.get("staticFieldsJson") ?? "").trim();
  const tenantIdRaw = String(formData.get("tenantId") ?? "").trim();

  if (!isValidHttpsOrLocalUrl(targetUrl)) {
    return {
      error: "Target URL must be a valid HTTPS URL (or http://localhost for local testing).",
    };
  }

  let parsedFields: Record<string, string> = {};
  if (customFieldsJson) {
    try {
      const candidate = JSON.parse(customFieldsJson);
      if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
        return { error: "Field mappings must be a JSON object mapping target fields to source paths." };
      }
      parsedFields = Object.fromEntries(
        Object.entries(candidate).map(([k, v]) => [String(k), String(v)])
      );
    } catch {
      return { error: "Field mappings contain invalid JSON." };
    }
  }

  let parsedStaticFields: Record<string, unknown> = {};
  if (staticFieldsJson) {
    try {
      const candidate = JSON.parse(staticFieldsJson);
      if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
        return { error: "Static fields must be a JSON object." };
      }
      parsedStaticFields = candidate as Record<string, unknown>;
    } catch {
      return { error: "Static fields contain invalid JSON." };
    }
  }

  const pool = getPgPool();
  let recipeId: string | null = null;
  let starterFields: Record<string, string> = {};

  if (recipeIdRaw && recipeIdRaw !== "custom") {
    const { rows } = await pool.query<{
      id: string;
      field_mappings: { fields?: Record<string, string> } | null;
    }>(
      `
      SELECT id::text AS id, field_mappings
      FROM integration_recipes
      WHERE id = $1::uuid AND is_published = TRUE
      LIMIT 1
      `,
      [recipeIdRaw]
    );

    if (rows.length === 0) {
      return { error: "Selected integration recipe was not found." };
    }
    recipeId = rows[0].id;
    if (rows[0].field_mappings?.fields && typeof rows[0].field_mappings.fields === "object") {
      starterFields = { ...rows[0].field_mappings.fields };
    }
  }

  const effectiveFields =
    Object.keys(parsedFields).length > 0 ? parsedFields : starterFields;

  const tenantUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantIdRaw)
      ? tenantIdRaw
      : (process.env.DEFAULT_TENANT_ID ?? crypto.randomUUID());

  const ingestToken = `tok_live_${crypto.randomBytes(24).toString("hex")}`;
  const signingSecret = `whsec_${crypto.randomBytes(32).toString("hex")}`;
  const signingSecretHash = crypto
    .createHash("sha256")
    .update(signingSecret)
    .digest("hex");

  const transformConfig = {
    fields: effectiveFields,
    static_fields: parsedStaticFields,
    signing_secret: signingSecret,
  };

  const { rows: insertedRows } = await pool.query<{ id: string }>(
    `
    INSERT INTO webhook_endpoints (
      id,
      tenant_id,
      recipe_id,
      ingest_token,
      target_url,
      signing_secret_hash,
      transform_config,
      is_active
    )
    VALUES (
      gen_random_uuid(),
      $1::uuid,
      $2::uuid,
      $3,
      $4,
      $5,
      $6::jsonb,
      TRUE
    )
    RETURNING id::text AS id
    `,
    [
      tenantUuid,
      recipeId,
      ingestToken,
      targetUrl,
      signingSecretHash,
      JSON.stringify(transformConfig),
    ]
  );

  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://webhookmatrix.com").replace(/\/$/, "");
  const ingestUrl = `${baseUrl}/api/v1/webhooks/ingest/${ingestToken}`;

  revalidatePath("/dashboard/webhooks");

  return {
    created: {
      endpointId: insertedRows[0].id,
      ingestUrl,
      signingSecret,
      targetUrl,
    },
  };
}


export default async function NewEndpointPage({
  searchParams,
}: {
  searchParams: Promise<{ recipe?: string }>;
}) {
  const { recipe: recipeParam } = await searchParams;
  const recipes = await listPublishedRecipes();

  const normalizedParam = (recipeParam ?? "").trim().toLowerCase();
  const matchedRecipe = recipes.find(
    (r) => `${r.source_slug}-to-${r.target_slug}` === normalizedParam
  );

  const defaultRecipeId = matchedRecipe?.id ?? "custom";
  const defaultFieldsJson = JSON.stringify(
    (matchedRecipe?.field_mappings as { fields?: Record<string, string> } | null)?.fields ?? {
      email: "data.object.customer_email",
      event_type: "type",
    },
    null,
    2
  );

  return (
    <main className="mx-auto max-w-3xl px-6 py-10 space-y-8">
      <div className="flex items-center justify-between border-b pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
            Webhook Bridge Provisioning
          </p>
          <h1 className="text-2xl font-bold tracking-tight">Create Webhook Endpoint</h1>
          <p className="text-sm text-neutral-600">
            Generate a dedicated ingest token, HMAC-SHA256 signing secret, and field transformation rule.
          </p>
        </div>
        <Link
          href="/dashboard/webhooks"
          className="text-sm font-medium text-neutral-700 hover:underline"
        >
          ← Back to Endpoints
        </Link>
      </div>

      <ProvisionForm
        recipes={recipes}
        defaultRecipeId={defaultRecipeId}
        defaultFieldsJson={defaultFieldsJson}
        action={createEndpointAction}
      />
    </main>
  );
}


