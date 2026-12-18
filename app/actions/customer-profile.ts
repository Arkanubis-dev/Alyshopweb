"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendAccountDeletedAdminEmail } from "@/lib/email";
import { revalidatePath } from "next/cache";

export interface CustomerProfileData {
  user_id: string;
  email: string;
  full_name: string;
  id_number: string;
  phone: string;
  city: string;
  neighborhood: string;
  address: string;
  indications: string;
  avatar_url?: string;
}

export interface CustomerOrderSummary {
  id: string;
  code: string;
  public_token: string;
  total: number;
  status: string;
  delivery_method: string;
  created_at: string;
}

export interface CustomerAccountState {
  authenticated: boolean;
  profile: CustomerProfileData | null;
  orders: CustomerOrderSummary[];
}

const profileUpdateSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(3, "Por favor ingresa tu nombre completo")
    .max(100, "El nombre es demasiado largo"),
  id_number: z
    .string()
    .trim()
    .min(5, "Por favor ingresa tu cédula o documento válido")
    .max(20, "El documento no puede superar 20 caracteres")
    .regex(/^[0-9a-zA-Z\s.-]+$/, "Ingresa un número de documento válido"),
  phone: z
    .string()
    .trim()
    .regex(
      /^3[0-9]{9}$/,
      "Ingresa un celular colombiano válido de 10 dígitos (ej. 3001234567)"
    ),
  city: z
    .string()
    .trim()
    .min(2, "Ingresa tu ciudad o municipio")
    .max(50, "Nombre de ciudad demasiado largo"),
  neighborhood: z
    .string()
    .trim()
    .min(2, "Ingresa tu barrio")
    .max(60, "Nombre de barrio demasiado largo"),
  address: z
    .string()
    .trim()
    .min(5, "Ingresa tu dirección completa de entrega")
    .max(120, "La dirección es demasiado larga"),
  indications: z
    .string()
    .trim()
    .max(150, "Las indicaciones son demasiado largas")
    .optional()
    .or(z.literal("")),
});

export type CustomerProfileInput = z.infer<typeof profileUpdateSchema>;

interface MetadataProfileShape {
  full_name?: string;
  id_number?: string;
  phone?: string;
  city?: string;
  neighborhood?: string;
  address?: string;
  indications?: string;
}

export async function getCurrentCustomerProfileAction(): Promise<CustomerAccountState> {
  try {
    const supabase = await createClient();
    if (!supabase) {
      return { authenticated: false, profile: null, orders: [] };
    }

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return { authenticated: false, profile: null, orders: [] };
    }

    const meta = (user.user_metadata || {}) as Record<string, unknown>;
    const savedMeta = (meta.alyshop_profile || {}) as MetadataProfileShape;
    const googleName =
      typeof meta.full_name === "string"
        ? meta.full_name
        : typeof meta.name === "string"
        ? meta.name
        : "";
    const avatarUrl =
      typeof meta.avatar_url === "string"
        ? meta.avatar_url
        : typeof meta.picture === "string"
        ? meta.picture
        : undefined;

    let profile: CustomerProfileData = {
      user_id: user.id,
      email: user.email || "",
      full_name: savedMeta.full_name || googleName || "",
      id_number: savedMeta.id_number || "",
      phone: savedMeta.phone || "",
      city: savedMeta.city || "Bogotá",
      neighborhood: savedMeta.neighborhood || "",
      address: savedMeta.address || "",
      indications: savedMeta.indications || "",
      avatar_url: avatarUrl,
    };

    const dbClient = createAdminClient() || supabase;

    // Leer de customer_profiles si la tabla ya existe en Supabase
    try {
      const { data: dbProfile } = await dbClient
        .from("customer_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (dbProfile) {
        profile = {
          user_id: user.id,
          email: user.email || dbProfile.email || "",
          full_name: dbProfile.full_name || profile.full_name,
          id_number: dbProfile.id_number || profile.id_number,
          phone: dbProfile.phone || profile.phone,
          city: dbProfile.city || profile.city,
          neighborhood: dbProfile.neighborhood || profile.neighborhood,
          address: dbProfile.address || profile.address,
          indications: dbProfile.indications || profile.indications,
          avatar_url: dbProfile.avatar_url || profile.avatar_url,
        };
      }
    } catch {
      // Si aún no se corrió la migración SQL, se usa el respaldo de user_metadata
    }

    // Consultar pedidos asociados al correo de Google del cliente
    let orders: CustomerOrderSummary[] = [];
    if (profile.email) {
      try {
        const { data: dbOrders } = await dbClient
          .from("orders")
          .select("id, code, public_token, total, status, delivery_method, created_at")
          .eq("customer_email", profile.email)
          .order("created_at", { ascending: false })
          .limit(15);

        if (dbOrders) {
          orders = dbOrders.map((o) => ({
            id: String(o.id),
            code: String(o.code),
            public_token: String(o.public_token),
            total: Number(o.total) || 0,
            status: String(o.status || "pendiente"),
            delivery_method: String(o.delivery_method || "envio"),
            created_at: String(o.created_at),
          }));
        }
      } catch {
        orders = [];
      }
    }

    return { authenticated: true, profile, orders };
  } catch {
    return { authenticated: false, profile: null, orders: [] };
  }
}

export async function saveCustomerProfileAction(
  input: CustomerProfileInput
): Promise<{ success: boolean; error?: string; profile?: CustomerProfileData }> {
  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Verifica los campos del perfil.",
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { success: false, error: "Supabase no está configurado." };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.email) {
    return {
      success: false,
      error: "Debes iniciar sesión con tu cuenta de Google para guardar tu perfil.",
    };
  }

  const values = parsed.data;
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const avatarUrl =
    typeof meta.avatar_url === "string"
      ? meta.avatar_url
      : typeof meta.picture === "string"
      ? meta.picture
      : undefined;

  // 1. Guardar en metadata de Supabase Auth (funciona inmediato sin depender de migración)
  const { error: metaError } = await supabase.auth.updateUser({
    data: {
      alyshop_profile: {
        full_name: values.full_name,
        id_number: values.id_number,
        phone: values.phone,
        city: values.city,
        neighborhood: values.neighborhood,
        address: values.address,
        indications: values.indications || "",
      },
    },
  });

  if (metaError) {
    return {
      success: false,
      error: "No se pudo actualizar tu perfil: " + metaError.message,
    };
  }

  const dbClient = createAdminClient() || supabase;

  // 2. Guardar en tabla customer_profiles si existe
  try {
    await dbClient.from("customer_profiles").upsert(
      {
        user_id: user.id,
        email: user.email,
        full_name: values.full_name,
        id_number: values.id_number,
        phone: values.phone,
        city: values.city,
        neighborhood: values.neighborhood,
        address: values.address,
        indications: values.indications || "",
        avatar_url: avatarUrl || null,
      },
      { onConflict: "user_id" }
    );
  } catch {
    // Continuar si la tabla aún no fue creada en Supabase
  }

  // 3. Actualizar también directorio customers si ya existía con esa cédula
  try {
    await dbClient
      .from("customers")
      .update({
        name: values.full_name,
        email: user.email,
        phone: values.phone,
        city: values.city,
        neighborhood: values.neighborhood,
        address: values.address,
      })
      .eq("id_number", values.id_number);
  } catch {
    // Ignorar si aún no existe cliente previo
  }

  revalidatePath("/mi-cuenta");
  revalidatePath("/checkout");

  return {
    success: true,
    profile: {
      user_id: user.id,
      email: user.email,
      full_name: values.full_name,
      id_number: values.id_number,
      phone: values.phone,
      city: values.city,
      neighborhood: values.neighborhood,
      address: values.address,
      indications: values.indications || "",
      avatar_url: avatarUrl,
    },
  };
}

export async function deleteCustomerAccountAction(): Promise<{
  success: boolean;
  error?: string;
}> {
  const supabase = await createClient();
  if (!supabase) {
    return { success: false, error: "Supabase no está configurado." };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      success: false,
      error: "No encontramos una sesión activa para eliminar.",
    };
  }

  const adminClient = createAdminClient();
  if (!adminClient) {
    return {
      success: false,
      error:
        "El servicio administrativo no está disponible en este entorno. Escribe a admin@alyshopoficial.com para eliminar tu cuenta.",
    };
  }

  // Eliminar perfil guardado y tokens de notificación asociados al usuario
  try {
    await adminClient.from("customer_profiles").delete().eq("user_id", user.id);
  } catch {
    // Continuar aunque la tabla aún no exista o no tenga fila
  }

  try {
    await adminClient.from("push_tokens").delete().eq("user_id", user.id);
    if (user.email) {
      await adminClient.from("push_tokens").delete().eq("email", user.email);
    }
  } catch {
    // Continuar aunque la tabla aún no exista
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id);
  if (deleteError) {
    return {
      success: false,
      error: "No se pudo eliminar tu cuenta en este momento: " + deleteError.message,
    };
  }

  await supabase.auth.signOut();
  await sendAccountDeletedAdminEmail({ email: user.email, userId: user.id });
  revalidatePath("/mi-cuenta");
  revalidatePath("/checkout");

  return { success: true };
}
