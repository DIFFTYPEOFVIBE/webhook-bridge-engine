"use client";

import React, { useActionState } from "react";
import Link from "next/link";

export interface RecipeOption {
  id: string;
  source_slug: string;
  source_name: string;
  target_slug: string;
  target_name: string;
  category: string;
  field_mappings: Record<string, unknown> | null;
}

export interface ProvisionedResult {
  endpointId: string;
  ingestUrl: string;
  signingSecret: string;
  targetUrl: string;
}

export function ProvisionForm({
  recipes,
  defaultRecipeId,
  defaultFieldsJson,
  action,
}: {
  recipes: RecipeOption[];
  defaultRecipeId: string;
  defaultFieldsJson: string;
  action: (
    prevState: { error?: string; created?: ProvisionedResult } | null,
    formData: FormData
  ) => Promise<{ error?: string; created?: ProvisionedResult }>;
}) {
  const [state, formAction, isPending] = useActionState(action, null);

  return (
    <div className="space-y-6">
      {state?.error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {state.error}
        </div>
      )}

      {state?.created && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-5 space-y-3 text-sm text-emerald-950">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">Webhook Endpoint Provisioned</h2>
            <Link
              href="/dashboard/webhooks"
              className="rounded bg-emerald-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
            >
              View in Dashboard
            </Link>
          </div>
          <p className="text-xs text-emerald-800">
            Copy your signing secret now—verify outbound <code className="font-mono">X-Webhook-Signature</code>{" "}
            headers using this secret on your destination server.
          </p>
          <div className="space-y-2 pt-1">
            <div>
              <span className="block text-xs font-medium text-emerald-900">Ingest URL</span>
              <code className="block overflow-x-auto rounded bg-white px-3 py-2 font-mono text-xs border border-emerald-200">
                {state.created.ingestUrl}
              </code>
            </div>
            <div>
              <span className="block text-xs font-medium text-emerald-900">HMAC-SHA256 Signing Secret</span>
              <code className="block overflow-x-auto rounded bg-white px-3 py-2 font-mono text-xs border border-emerald-200">
                {state.created.signingSecret}
              </code>
            </div>
            <div>
              <span className="block text-xs font-medium text-emerald-900">Destination URL</span>
              <code className="block overflow-x-auto rounded bg-white px-3 py-2 font-mono text-xs border border-emerald-200">
                {state.created.targetUrl}
              </code>
            </div>
          </div>
        </div>
      )}

      <form action={formAction} className="space-y-5 rounded-lg border p-6 bg-white">
        <div className="space-y-1.5">
          <label htmlFor="recipeId" className="block text-sm font-medium">
            Integration Recipe Template
          </label>
          <select
            id="recipeId"
            name="recipeId"
            defaultValue={defaultRecipeId}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm bg-white"
          >
            <option value="custom">Custom JSON Webhook Bridge</option>
            {recipes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.source_name} → {r.target_name} ({r.category})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="targetUrl" className="block text-sm font-medium">
            Destination Webhook URL <span className="text-rose-600">*</span>
          </label>
          <input
            id="targetUrl"
            name="targetUrl"
            type="url"
            required
            placeholder="https://your-domain.com/api/webhooks/receive"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="customFieldsJson" className="block text-sm font-medium">
            Field Mappings (JSON Object)
          </label>
          <textarea
            id="customFieldsJson"
            name="customFieldsJson"
            rows={5}
            defaultValue={defaultFieldsJson}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 font-mono text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="staticFieldsJson" className="block text-sm font-medium">
            Static Fields Override (Optional JSON)
          </label>
          <textarea
            id="staticFieldsJson"
            name="staticFieldsJson"
            rows={3}
            placeholder='{"environment": "production"}'
            className="w-full rounded-md border border-neutral-300 px-3 py-2 font-mono text-xs"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center justify-center rounded-md bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white shadow hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
        >
          {isPending ? "Provisioning..." : "Provision Webhook Endpoint"}
        </button>
      </form>
    </div>
  );
}
