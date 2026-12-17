import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/mi-cuenta";
  }
  return rawNext;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const app = searchParams.get("app");
  const oauthError = searchParams.get("error");
  const nextPath = sanitizeNextPath(searchParams.get("next"));

  if (oauthError) {
    if (app === "android") {
      const failDeepLink = `alyshop://auth/callback?error=${encodeURIComponent(oauthError)}&next=${encodeURIComponent(nextPath)}`;
      return new NextResponse(buildAndroidRedirectHtml(failDeepLink, true), {
        status: 302,
        headers: {
          Location: failDeepLink,
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }
    return NextResponse.redirect(`${origin}/mi-cuenta?auth_error=1`);
  }

  // En la APK Android, Chrome Custom Tab recibe el code y responde 302 hacia alyshop://
  // para regresar automáticamente al WebView donde vive la cookie PKCE code_verifier.
  if (app === "android" && code) {
    const deepLink = `alyshop://auth/callback?code=${encodeURIComponent(code)}&next=${encodeURIComponent(nextPath)}`;
    return new NextResponse(buildAndroidRedirectHtml(deepLink, false), {
      status: 302,
      headers: {
        Location: deepLink,
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  if (code) {
    const supabase = await createClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}${nextPath}`);
      }
    }
  }

  return NextResponse.redirect(`${origin}/mi-cuenta?auth_error=1`);
}

function buildAndroidRedirectHtml(deepLink: string, isError: boolean): string {
  const safeHref = deepLink.replace(/"/g, "&quot;");
  const title = isError ? "No se pudo completar el acceso" : "¡Listo! Volviendo a alyshop...";
  const subtitle = isError
    ? "Toca el botón para regresar a la aplicación."
    : "Tu cuenta de Google fue verificada. Si no regresas automáticamente, toca el botón:";

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>alyshop</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #FFFBF7;
      font-family: system-ui, -apple-system, sans-serif;
      color: #2E2A3B;
      padding: 24px;
      text-align: center;
    }
    .card {
      max-width: 360px;
      background: #FFFFFF;
      border: 1px solid #F0E8F2;
      border-radius: 24px;
      padding: 28px 22px;
      box-shadow: 0 12px 30px rgba(109, 75, 184, 0.12);
    }
    h1 { font-size: 18px; margin: 0 0 8px; color: #6D4BB8; }
    p { font-size: 13px; color: #7A7590; line-height: 1.5; margin: 0 0 20px; }
    a.btn {
      display: inline-block;
      background: #F472A8;
      color: #FFFFFF;
      text-decoration: none;
      font-weight: 700;
      font-size: 14px;
      padding: 12px 24px;
      border-radius: 999px;
    }
  </style>
</head>
<body>
  <div class="card">
    <h1>${title}</h1>
    <p>${subtitle}</p>
    <a class="btn" href="${safeHref}">Continuar en alyshop</a>
  </div>
  <script>
    window.location.replace(${JSON.stringify(deepLink)});
  </script>
</body>
</html>`;
}
