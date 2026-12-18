import { NextRequest, NextResponse } from "next/server";
import { processAbandonedCartReminders } from "@/lib/abandoned-carts";
import {
  ADMIN_SESSION_COOKIE,
  verifyAdminSessionToken,
} from "@/lib/admin-session";

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get("authorization") || "";
  const adminToken = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const adminCheck = await verifyAdminSessionToken(adminToken);

  const validBearer = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

  if (!validBearer && !adminCheck.valid) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const result = await processAbandonedCartReminders({ minIdleMinutes: 60 });
  return NextResponse.json({ ok: !result.error, ...result });
}
