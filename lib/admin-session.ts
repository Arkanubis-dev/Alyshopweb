export const ADMIN_SESSION_COOKIE = "alyshop_admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 días

function getSigningSecret(): string {
  const configured =
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (configured) return configured;

  if (process.env.NODE_ENV !== "production") {
    return "alyshop-local-dev-admin-secret-only";
  }

  return "";
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array | null {
  try {
    const padded = value.replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (padded.length % 4)) % 4;
    const base64 = padded + "=".repeat(padLen);
    const binary = atob(base64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

async function signPayload(payloadB64: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(payloadB64)
  );
  return toBase64Url(new Uint8Array(sigBuffer));
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function createAdminSessionToken(userId: string): Promise<string> {
  const secret = getSigningSecret();
  if (!secret) {
    throw new Error("ADMIN_SESSION_SECRET / SUPABASE_SERVICE_ROLE_KEY no configurado.");
  }

  const payload = {
    sub: userId,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await signPayload(payloadB64, secret);
  return `${payloadB64}.${signature}`;
}

export async function verifyAdminSessionToken(
  token?: string | null
): Promise<{ valid: boolean; userId?: string }> {
  if (!token || !token.includes(".")) {
    return { valid: false };
  }

  const secret = getSigningSecret();
  if (!secret) {
    return { valid: false };
  }

  const [payloadB64, providedSig] = token.split(".");
  if (!payloadB64 || !providedSig) {
    return { valid: false };
  }

  try {
    const expectedSig = await signPayload(payloadB64, secret);
    if (!timingSafeEqualStr(providedSig, expectedSig)) {
      return { valid: false };
    }

    const decodedBytes = fromBase64Url(payloadB64);
    if (!decodedBytes) return { valid: false };

    const parsed = JSON.parse(new TextDecoder().decode(decodedBytes)) as {
      sub?: string;
      exp?: number;
    };

    if (!parsed.sub || typeof parsed.exp !== "number" || parsed.exp <= Date.now()) {
      return { valid: false };
    }

    return { valid: true, userId: parsed.sub };
  } catch {
    return { valid: false };
  }
}
