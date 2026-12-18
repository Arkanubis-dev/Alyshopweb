import { createAdminClient } from "@/lib/supabase/admin";
import { AdminAuditEntry } from "@/types";

const AUDIT_SETTINGS_KEY = "admin_audit_log";
const MAX_AUDIT_ENTRIES = 120;

const globalForAudit = globalThis as unknown as {
  __alyshopAuditFallback?: AdminAuditEntry[];
};

function getFallbackAudit(): AdminAuditEntry[] {
  if (!globalForAudit.__alyshopAuditFallback) {
    globalForAudit.__alyshopAuditFallback = [];
  }
  return globalForAudit.__alyshopAuditFallback;
}

export async function recordAdminAuditLog(entry: {
  action: string;
  entity_type: AdminAuditEntry["entity_type"];
  entity_id?: string;
  details: string;
}): Promise<void> {
  const newEntry: AdminAuditEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    action: entry.action,
    entity_type: entry.entity_type,
    entity_id: entry.entity_id,
    details: entry.details,
    created_at: new Date().toISOString(),
  };

  const fallback = getFallbackAudit();
  fallback.unshift(newEntry);
  if (fallback.length > MAX_AUDIT_ENTRIES) {
    fallback.length = MAX_AUDIT_ENTRIES;
  }

  try {
    const admin = createAdminClient();
    if (!admin) return;

    const { data: existing } = await admin
      .from("settings")
      .select("value")
      .eq("key", AUDIT_SETTINGS_KEY)
      .maybeSingle();

    const prevEntries: AdminAuditEntry[] = Array.isArray(
      (existing?.value as { entries?: AdminAuditEntry[] } | null)?.entries
    )
      ? (existing?.value as { entries: AdminAuditEntry[] }).entries
      : [];

    const nextEntries = [newEntry, ...prevEntries].slice(0, MAX_AUDIT_ENTRIES);

    await admin.from("settings").upsert(
      {
        key: AUDIT_SETTINGS_KEY,
        value: { entries: nextEntries },
      },
      { onConflict: "key" }
    );
  } catch {
    // Nunca interrumpir operación principal si falla el log de auditoría
  }
}

export async function fetchAdminAuditLogs(): Promise<AdminAuditEntry[]> {
  try {
    const admin = createAdminClient();
    if (admin) {
      const { data } = await admin
        .from("settings")
        .select("value")
        .eq("key", AUDIT_SETTINGS_KEY)
        .maybeSingle();

      const entries = (data?.value as { entries?: AdminAuditEntry[] } | null)?.entries;
      if (Array.isArray(entries)) {
        return entries;
      }
    }
  } catch {
    // Fallback abajo
  }
  return getFallbackAudit();
}
