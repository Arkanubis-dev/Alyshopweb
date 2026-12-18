"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  verifyAdminSessionToken,
} from "@/lib/admin-session";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { checkRateLimit, getRequestClientIp } from "@/lib/rate-limit";

export interface LoginResult {
  success: boolean;
  error?: string;
}

export async function loginAdminAction(
  formData: FormData
): Promise<LoginResult> {
  const email = (formData.get("email") as string)?.trim();
  const password = (formData.get("password") as string)?.trim();

  if (!email || !password) {
    return { success: false, error: "Por favor ingresa correo y contraseña" };
  }

  const ip = await getRequestClientIp();
  const loginAllowed = checkRateLimit(`admin-login:${ip}`, 8, 10 * 60 * 1000);
  if (!loginAllowed) {
    return {
      success: false,
      error: "Demasiados intentos de inicio de sesión. Espera unos minutos.",
    };
  }

  try {
    const supabase = await createClient();

    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { success: false, error: "Credenciales inválidas: " + error.message };
      }

      if (data?.user) {
        // Asegurar que el usuario tenga registro en profiles con rol 'admin'
        const adminSupabase = createAdminClient();
        if (adminSupabase) {
          const { data: profile } = await adminSupabase
            .from("profiles")
            .select("role, nombre")
            .eq("id", data.user.id)
            .single();

          if (profile && profile.role !== "admin") {
            await supabase.auth.signOut();
            return {
              success: false,
              error: "Acceso denegado: tu cuenta no tiene permisos de administrador.",
            };
          }

          if (!profile) {
            // Solo permitir bootstrap inicial si todavía no existe ningún admin en profiles
            const { count } = await adminSupabase
              .from("profiles")
              .select("id", { count: "exact", head: true })
              .eq("role", "admin");

            if ((count ?? 0) > 0) {
              await supabase.auth.signOut();
              return {
                success: false,
                error: "Acceso denegado: tu cuenta no tiene rol de administrador.",
              };
            }

            await adminSupabase.from("profiles").insert({
              id: data.user.id,
              nombre:
                data.user.user_metadata?.full_name ||
                email.split("@")[0] ||
                "Administrador",
              role: "admin",
            });
          }
        } else {
          return {
            success: false,
            error: "Falta configuración de servicio de administrador en el servidor.",
          };
        }

        const signedToken = await createAdminSessionToken(data.user.id);
        const cookieStore = await cookies();
        cookieStore.set(ADMIN_SESSION_COOKIE, signedToken, {
          path: "/",
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          maxAge: 60 * 60 * 24 * 7, // 7 days
        });

        return { success: true };
      }
    }

    // Modo demostración permitido ÚNICAMENTE fuera de producción y sin Supabase configurado
    if (
      process.env.NODE_ENV !== "production" &&
      !supabase &&
      (email === "admin@alyshop.co" || email === "admin@alyshop.com" || email === "admin") &&
      (password === "admin123" || password === "alyshop2026")
    ) {
      const signedToken = await createAdminSessionToken("local-dev-admin");
      const cookieStore = await cookies();
      cookieStore.set(ADMIN_SESSION_COOKIE, signedToken, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        maxAge: 60 * 60 * 24 * 7,
      });

      return { success: true };
    }

    return {
      success: false,
      error: "Correo o contraseña incorrectos.",
    };
  } catch (err: unknown) {
    console.error("Login error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Error al iniciar sesión",
    };
  }
}

export async function logoutAdminAction() {
  try {
    const supabase = await createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    const cookieStore = await cookies();
    cookieStore.delete(ADMIN_SESSION_COOKIE);
  } catch (err) {
    console.error("Logout error:", err);
  }

  redirect("/admin/login");
}

export async function checkIsAdmin(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
    const verified = await verifyAdminSessionToken(rawCookie);
    if (verified.valid) {
      return true;
    }

    const supabase = await createClient();
    if (!supabase) return false;

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return false;

    const adminSupabase = createAdminClient();
    if (!adminSupabase) return false;

    const { data: profile } = await adminSupabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    return profile?.role === "admin";
  } catch {
    return false;
  }
}

export async function requireAdmin(): Promise<void> {
  const ok = await checkIsAdmin();
  if (!ok) {
    throw new Error("Acceso no autorizado: se requiere sesión de administrador.");
  }
}
