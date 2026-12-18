"use client";

import { createClient } from "@/lib/supabase/client";

declare global {
  interface Window {
    AlyshopNative?: {
      openGoogleAuth?: (url: string) => void;
      areNotificationsEnabled?: () => boolean;
      requestNotificationPermission?: () => void;
    };
  }
}

export function isAlyshopAndroidApp(): boolean {
  return (
    typeof window !== "undefined" &&
    (Boolean(window.AlyshopNative) ||
      (typeof navigator !== "undefined" &&
        navigator.userAgent.includes("AlyshopAndroid")))
  );
}

/**
 * Inicia sesión con Google usando Supabase Auth (PKCE).
 * En navegadores web redirige directamente; en la APK Android abre Chrome Custom Tabs
 * para evitar el bloqueo disallowed_useragent de Google y vuelve via deep link.
 */
export async function signInWithGoogleForStore(
  nextPath: string = "/checkout"
): Promise<{ ok: boolean; error?: string }> {
  const supabase = createClient();
  if (!supabase) {
    return {
      ok: false,
      error: "La conexión con Supabase no está configurada todavía.",
    };
  }

  const safeNext =
    nextPath.startsWith("/") && !nextPath.startsWith("//")
      ? nextPath
      : "/checkout";
  const inAndroidApp = isAlyshopAndroidApp();
  const origin = window.location.origin;

  const redirectTo = inAndroidApp
    ? `${origin}/auth/callback?app=android&next=${encodeURIComponent(safeNext)}`
    : `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: inAndroidApp,
      queryParams: {
        prompt: "select_account",
      },
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("provider") || msg.includes("unsupported")) {
      return {
        ok: false,
        error:
          "El proveedor Google aún no está activado en tu panel de Supabase (Authentication → Providers → Google).",
      };
    }
    return { ok: false, error: error.message };
  }

  if (inAndroidApp && data?.url) {
    if (window.AlyshopNative?.openGoogleAuth) {
      window.AlyshopNative.openGoogleAuth(data.url);
    } else {
      window.location.href = data.url;
    }
  }

  return { ok: true };
}

export async function signInWithPasswordForStore(
  email: string,
  password: string
): Promise<{ ok: boolean; error?: string }> {
  const supabase = createClient();
  if (!supabase) {
    return {
      ok: false,
      error: "La conexión con Supabase no está configurada todavía.",
    };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    return {
      ok: false,
      error: "Correo o contraseña incorrectos.",
    };
  }

  return { ok: true };
}

export async function signOutCustomer(): Promise<void> {
  const supabase = createClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
}
