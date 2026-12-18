import { NextRequest, NextResponse } from "next/server";
import { processAbandonedCartReminders } from "@/lib/abandoned-carts";

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get("authorization") || "";
  const isAdminCookie =
    req.cookies.get("alyshop_admin_session")?.value === "true";

  if (cronSecret) {
    const validBearer = authHeader === `Bearer ${cronSecret}`;
    if (!validBearer && !isAdminCookie) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
  }

  const result = await processAbandonedCartReminders({ minIdleMinutes: 60 });
  return NextResponse.json({ ok: !result.error, ...result });
}
