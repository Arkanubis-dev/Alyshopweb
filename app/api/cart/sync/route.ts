import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AbandonedCartItemSnapshot } from "@/types";

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !user.email) {
      return NextResponse.json({ ok: true, skipped: "unauthenticated" });
    }

    const body = (await req.json().catch(() => ({}))) as {
      items?: AbandonedCartItemSnapshot[];
      subtotal?: number;
    };

    const rawItems = Array.isArray(body.items) ? body.items : [];
    const safeItems = rawItems
      .filter((i) => i && i.product_id && i.name)
      .slice(0, 20)
      .map((i) => ({
        product_id: String(i.product_id),
        name: String(i.name),
        slug: String(i.slug || ""),
        price: Number(i.price) || 0,
        quantity: Math.max(1, Number(i.quantity) || 1),
        image_url: i.image_url ? String(i.image_url) : undefined,
      }));

    const subtotal = Math.max(0, Number(body.subtotal) || 0);
    const admin = createAdminClient() || supabase;
    const sessionKey = `user:${user.id}`;

    if (safeItems.length === 0 || subtotal <= 0) {
      await admin
        .from("abandoned_carts")
        .update({ recovered: true, items: [], subtotal: 0 })
        .eq("session_key", sessionKey);
      return NextResponse.json({ ok: true, cleared: true });
    }

    const meta = (user.user_metadata || {}) as Record<string, unknown>;
    const savedProfile = (meta.alyshop_profile || {}) as { full_name?: string };
    const customerName =
      savedProfile.full_name ||
      (typeof meta.full_name === "string" ? meta.full_name : "") ||
      user.email.split("@")[0];

    await admin.from("abandoned_carts").upsert(
      {
        session_key: sessionKey,
        user_id: user.id,
        customer_email: user.email,
        customer_name: customerName,
        items: safeItems,
        subtotal,
        recovered: false,
      },
      { onConflict: "session_key" }
    );

    return NextResponse.json({ ok: true, synced: safeItems.length });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
