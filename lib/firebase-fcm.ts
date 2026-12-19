import crypto from "crypto";

interface ServiceAccountCredentials {
  project_id: string;
  client_email: string;
  private_key: string;
}

export interface FcmSendPayload {
  title: string;
  body: string;
  targetUrl?: string;
  imageUrl?: string;
}

export interface FcmBatchResult {
  sentCount: number;
  failedCount: number;
  invalidTokens: string[];
  error?: string;
}

function base64UrlEncode(input: string | Buffer): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function getFirebaseServiceAccount(): ServiceAccountCredentials | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const decoded = rawJson.startsWith("{")
        ? rawJson
        : Buffer.from(rawJson, "base64").toString("utf8");
      const parsed = JSON.parse(decoded) as Partial<ServiceAccountCredentials>;
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          project_id: parsed.project_id,
          client_email: parsed.client_email,
          private_key: parsed.private_key.replace(/\\n/g, "\n"),
        };
      }
    } catch {
      return null;
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim();

  if (projectId && clientEmail && privateKey) {
    return {
      project_id: projectId,
      client_email: clientEmail,
      private_key: privateKey.replace(/\\n/g, "\n"),
    };
  }

  return null;
}

async function fetchGoogleAccessToken(
  creds: ServiceAccountCredentials
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: creds.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now,
    })
  );

  const unsignedJwt = `${header}.${claim}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(unsignedJwt);
  signer.end();
  const signature = base64UrlEncode(signer.sign(creds.private_key));
  const assertion = `${unsignedJwt}.${signature}`;

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  const data = (await response.json()) as {
    access_token?: string;
    error_description?: string;
    error?: string;
  };

  if (!response.ok || !data.access_token) {
    throw new Error(
      data.error_description ||
        data.error ||
        "No se pudo obtener el token de acceso de Firebase"
    );
  }

  return data.access_token;
}

export async function sendFcmNotificationsBatch(
  tokens: string[],
  payload: FcmSendPayload
): Promise<FcmBatchResult> {
  const creds = getFirebaseServiceAccount();
  if (!creds) {
    return {
      sentCount: 0,
      failedCount: tokens.length,
      invalidTokens: [],
      error:
        "Faltan las credenciales de Firebase en las variables de entorno (FIREBASE_SERVICE_ACCOUNT_JSON).",
    };
  }

  if (tokens.length === 0) {
    return { sentCount: 0, failedCount: 0, invalidTokens: [] };
  }

  const accessToken = await fetchGoogleAccessToken(creds);
  const endpoint = `https://fcm.googleapis.com/v1/projects/${creds.project_id}/messages:send`;

  const cleanUrl =
    payload.targetUrl && payload.targetUrl.startsWith("/")
      ? payload.targetUrl
      : "/";

  let sentCount = 0;
  let failedCount = 0;
  let firstError: string | undefined;
  const invalidTokens: string[] = [];

  // Enviar en lotes de 10 para mantener velocidad sin saturar conexiones
  const chunkSize = 10;
  for (let i = 0; i < tokens.length; i += chunkSize) {
    const chunk = tokens.slice(i, i + chunkSize);
    await Promise.all(
      chunk.map(async (deviceToken) => {
        try {
          const messageBody = {
            message: {
              token: deviceToken,
              notification: {
                title: payload.title,
                body: payload.body,
                ...(payload.imageUrl ? { image: payload.imageUrl } : {}),
              },
              data: {
                title: payload.title,
                body: payload.body,
                url: cleanUrl,
                ...(payload.imageUrl ? { image: payload.imageUrl } : {}),
              },
              android: {
                priority: "high",
                notification: {
                  channel_id: "alyshop_promos",
                  sound: "default",
                  color: "#FF4785",
                  ...(payload.imageUrl ? { image: payload.imageUrl } : {}),
                },
              },
            },
          };

          const res = await fetch(endpoint, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(messageBody),
          });

          if (res.ok) {
            sentCount += 1;
          } else {
            failedCount += 1;
            const errBody = (await res.json().catch(() => ({}))) as {
              error?: {
                status?: string;
                message?: string;
                details?: Array<{ errorCode?: string }>;
              };
            };
            const fcmCode = errBody.error?.details?.[0]?.errorCode || errBody.error?.status;
            const errMsg = errBody.error?.message || "";
            if (!firstError) {
              firstError = errMsg
                ? `${fcmCode || res.status}: ${errMsg}`
                : `HTTP ${res.status}`;
            }
            const isBadRegistrationToken =
              fcmCode === "UNREGISTERED" ||
              (fcmCode === "INVALID_ARGUMENT" &&
                errMsg.toLowerCase().includes("registration token"));
            if (isBadRegistrationToken) {
              invalidTokens.push(deviceToken);
            }
          }
        } catch (err: unknown) {
          failedCount += 1;
          if (!firstError && err instanceof Error) {
            firstError = err.message;
          }
        }
      })
    );
  }

  return { sentCount, failedCount, invalidTokens, error: sentCount === 0 ? firstError : undefined };
}
