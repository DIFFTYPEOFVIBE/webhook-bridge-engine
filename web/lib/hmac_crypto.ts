export type ProviderKey = "stripe" | "shopify" | "github" | "svix" | "generic";

export interface ValidationResult {
  isValid: boolean;
  computedSignature: string;
  expectedSignature: string;
  timestamp?: number;
  timeDifferenceSeconds?: number;
  isTimestampExpired?: boolean;
  diagnosis?: string;
  error?: string;
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export async function validateWebhookSignature(
  provider: ProviderKey,
  secret: string,
  header: string,
  rawPayload: string
): Promise<ValidationResult> {
  const s = secret.trim();
  const h = header.trim();
  if (!s) return { isValid: false, computedSignature: "", expectedSignature: "", error: "Missing signing secret" };
  if (!h) return { isValid: false, computedSignature: "", expectedSignature: "", error: "Missing signature header" };

  const enc = new TextEncoder();

  try {
    if (provider === "stripe") {
      const parts = h.split(",");
      const tPart = parts.find((p) => p.startsWith("t="));
      const vPart = parts.find((p) => p.startsWith("v1="));
      if (!tPart || !vPart) {
        return { isValid: false, computedSignature: "", expectedSignature: h, error: "Expected 't=...,v1=...'" };
      }

      const timestamp = parseInt(tPart.replace("t=", ""), 10);
      const expected = vPart.replace("v1=", "").trim();
      const signed = `${timestamp}.${rawPayload}`;

      const key = await crypto.subtle.importKey("raw", enc.encode(s), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const computed = toHex(await crypto.subtle.sign("HMAC", key, enc.encode(signed)));

      const diff = Math.abs(Math.floor(Date.now() / 1000) - timestamp);
      const isExpired = diff > 300;
      const isMatch = computed.toLowerCase() === expected.toLowerCase();

      return {
        isValid: isMatch && !isExpired,
        computedSignature: computed,
        expectedSignature: expected,
        timestamp,
        timeDifferenceSeconds: diff,
        isTimestampExpired: isExpired,
        diagnosis: isMatch ? (isExpired ? `Signature matches, but timestamp is ${diff}s old (>300s limit).` : "Valid signature within 300s tolerance window.") : "Signature mismatch. Verify raw JSON body and secret.",
      };
    }

    if (provider === "shopify") {
      const key = await crypto.subtle.importKey("raw", enc.encode(s), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const computed = toBase64(await crypto.subtle.sign("HMAC", key, enc.encode(rawPayload)));
      const isMatch = computed === h;
      return {
        isValid: isMatch,
        computedSignature: computed,
        expectedSignature: h,
        diagnosis: isMatch ? "Shopify Base64 HMAC-SHA256 verified." : "Base64 signature mismatch. Ensure payload bytes are unaltered.",
      };
    }

    if (provider === "github") {
      const expected = h.startsWith("sha256=") ? h.replace("sha256=", "").trim() : h.trim();
      const key = await crypto.subtle.importKey("raw", enc.encode(s), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const computed = toHex(await crypto.subtle.sign("HMAC", key, enc.encode(rawPayload)));
      const isMatch = computed.toLowerCase() === expected.toLowerCase();
      return {
        isValid: isMatch,
        computedSignature: `sha256=${computed}`,
        expectedSignature: h,
        diagnosis: isMatch ? "GitHub X-Hub-Signature-256 verified." : "Signature mismatch. Check secret and payload.",
      };
    }

    if (provider === "svix") {
      let rawSec = s.startsWith("whsec_") ? s.replace("whsec_", "") : s;
      let secBytes: Uint8Array;
      try {
        const bin = atob(rawSec);
        secBytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) secBytes[i] = bin.charCodeAt(i);
      } catch {
        secBytes = enc.encode(rawSec);
      }
      const key = await crypto.subtle.importKey("raw", secBytes as unknown as BufferSource, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const computed = toBase64(await crypto.subtle.sign("HMAC", key, enc.encode(rawPayload)));
      const isMatch = h.includes(computed);
      return {
        isValid: isMatch,
        computedSignature: `v1,${computed}`,
        expectedSignature: h,
        diagnosis: isMatch ? "Svix/Clerk signature verified." : "Signature mismatch. Ensure secret base64 format is valid.",
      };
    }

    // Generic
    const key = await crypto.subtle.importKey("raw", enc.encode(s), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const computed = toHex(await crypto.subtle.sign("HMAC", key, enc.encode(rawPayload)));
    const isMatch = computed.toLowerCase() === h.toLowerCase();
    return {
      isValid: isMatch,
      computedSignature: computed,
      expectedSignature: h,
      diagnosis: isMatch ? "Generic HMAC-SHA256 verified." : "Computed hex digest does not match header.",
    };
  } catch (err: unknown) {
    return {
      isValid: false,
      computedSignature: "",
      expectedSignature: h,
      error: `Crypto error: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
