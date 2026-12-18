"use client";

import { useMemo, useState } from "react";
import {
  Smartphone,
  Copy,
  Check,
  Download,
  Trash2,
  Search,
  CheckCircle2,
  Clock,
  Mail,
  AlertCircle,
  X,
} from "lucide-react";
import { BetaTesterRecord } from "@/types";
import {
  deleteBetaTesterAction,
  updateBetaTesterStatusAction,
} from "@/app/actions/beta-testers";

interface BetaTestersAdminViewProps {
  initialTesters: BetaTesterRecord[];
  errorMessage?: string;
}

export function BetaTestersAdminView({
  initialTesters,
  errorMessage,
}: BetaTestersAdminViewProps) {
  const [testers, setTesters] = useState<BetaTesterRecord[]>(initialTesters);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "todos" | "pendiente" | "invitado" | "activo"
  >("todos");
  const [copied, setCopied] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "error"; text: string } | null>(
    null
  );

  const showToast = (text: string, type: "ok" | "error" = "ok") => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const counts = useMemo(() => {
    return {
      total: testers.length,
      pendiente: testers.filter((t) => t.status === "pendiente").length,
      invitado: testers.filter((t) => t.status === "invitado").length,
      activo: testers.filter((t) => t.status === "activo").length,
    };
  }, [testers]);

  const filtered = useMemo(() => {
    return testers.filter((t) => {
      if (statusFilter !== "todos" && t.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          t.name.toLowerCase().includes(q) ||
          t.email.toLowerCase().includes(q) ||
          (t.phone || "").includes(q) ||
          (t.device_note || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [testers, statusFilter, search]);

  const handleCopyEmails = (onlyPending: boolean) => {
    const list = (
      onlyPending
        ? testers.filter((t) => t.status === "pendiente")
        : filtered
    )
      .map((t) => t.email.trim())
      .filter(Boolean);

    const unique = Array.from(new Set(list));
    if (unique.length === 0) {
      showToast("No hay correos para copiar en esta selección", "error");
      return;
    }

    navigator.clipboard.writeText(unique.join(", "));
    setCopied(true);
    showToast(
      `¡${unique.length} correos copiados listos para pegar en Google Play Console!`
    );
    setTimeout(() => setCopied(false), 3000);
  };

  const handleChangeStatus = async (
    tester: BetaTesterRecord,
    nextStatus: BetaTesterRecord["status"]
  ) => {
    setBusyId(tester.id);
    const res = await updateBetaTesterStatusAction(
      tester.id,
      nextStatus,
      tester.notes
    );
    setBusyId(null);

    if (res.success) {
      setTesters((prev) =>
        prev.map((t) =>
          t.id === tester.id ? { ...t, status: nextStatus } : t
        )
      );
      showToast(`Estado actualizado a ${nextStatus}`);
    } else {
      showToast(res.error || "Error actualizando estado", "error");
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    const res = await deleteBetaTesterAction(id);
    setBusyId(null);
    if (res.success) {
      setTesters((prev) => prev.filter((t) => t.id !== id));
      showToast("Registro eliminado");
    } else {
      showToast(res.error || "No se pudo eliminar", "error");
    }
  };

  const handleExportCSV = () => {
    const headers = [
      "Nombre",
      "Correo",
      "Celular",
      "Dispositivo/Nota",
      "Estado",
      "FechaRegistro",
    ];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = filtered.map((t) =>
      [
        esc(t.name),
        esc(t.email),
        esc(t.phone || ""),
        esc(t.device_note || ""),
        esc(t.status),
        esc(new Date(t.created_at).toLocaleDateString("es-CO")),
      ].join(",")
    );
    const csv = "\uFEFF" + [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `beta_testers_alyshop_${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-lg border text-xs sm:text-sm font-semibold flex items-center gap-2 ${
            toast.type === "ok"
              ? "bg-[#6D4BB8] text-white border-[#5837A3]"
              : "bg-rose-600 text-white border-rose-700"
          }`}
        >
          {toast.type === "ok" ? (
            <Check className="w-4 h-4 text-[#F472A8]" />
          ) : (
            <X className="w-4 h-4" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-[#F0E8F2]">
        <div>
          <h1 className="text-2xl font-black text-[#2E2A3B] tracking-tight flex items-center gap-2">
            <Smartphone className="w-6 h-6 text-[#6D4BB8]" />
            <span>Beta Testers App Play Store</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#7A7590]">
            Lista privada de inscritos desde el banner de tu tienda. Copia los correos en 1 clic para agregarlos en Google Play Console.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleCopyEmails(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#6D4BB8] hover:bg-[#5837A3] text-white text-xs font-extrabold cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#F472A8]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>Copiar Correos Pendientes ({counts.pendiente})</span>
          </button>

          <button
            type="button"
            onClick={() => handleCopyEmails(false)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EEEAFB] hover:bg-[#E1D8F7] text-[#6D4BB8] text-xs font-extrabold cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Copiar Todos</span>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#F0E8F2] text-[#2E2A3B] text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-[#F0E8F2] shadow-xs">
          <span className="text-[11px] font-bold uppercase text-[#7A7590] block">
            Total Inscritos
          </span>
          <strong className="text-2xl font-black text-[#2E2A3B]">
            {counts.total}
          </strong>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#F0E8F2] shadow-xs">
          <span className="text-[11px] font-bold uppercase text-amber-700 block">
            Pendientes Play Console
          </span>
          <strong className="text-2xl font-black text-amber-600">
            {counts.pendiente}
          </strong>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#F0E8F2] shadow-xs">
          <span className="text-[11px] font-bold uppercase text-[#6D4BB8] block">
            Invitados
          </span>
          <strong className="text-2xl font-black text-[#6D4BB8]">
            {counts.invitado}
          </strong>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#F0E8F2] shadow-xs">
          <span className="text-[11px] font-bold uppercase text-emerald-700 block">
            Activos Probando
          </span>
          <strong className="text-2xl font-black text-emerald-700">
            {counts.activo}
          </strong>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-[#F0E8F2] shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-[#7A7590] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, correo, celular..."
            className="w-full text-xs sm:text-sm pl-10 pr-4 py-2 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
          />
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          {(
            [
              { id: "todos", label: `Todos (${counts.total})` },
              { id: "pendiente", label: `Pendientes (${counts.pendiente})` },
              { id: "invitado", label: `Invitados (${counts.invitado})` },
              { id: "activo", label: `Activos (${counts.activo})` },
            ] as const
          ).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setStatusFilter(b.id)}
              className={`px-3 py-1.5 rounded-xl font-bold border cursor-pointer ${
                statusFilter === b.id
                  ? "bg-[#6D4BB8] text-white border-[#6D4BB8]"
                  : "bg-white text-[#7A7590] border-[#F0E8F2]"
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#FAF5FB] border-b border-[#F0E8F2] text-[11px] font-bold uppercase text-[#7A7590]">
                <th className="py-3 px-4">Tester</th>
                <th className="py-3 px-4">Correo Gmail</th>
                <th className="py-3 px-4">Celular / Nota</th>
                <th className="py-3 px-4">Registro</th>
                <th className="py-3 px-4 text-center">Estado</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F7F2F9]">
              {filtered.map((t) => (
                <tr key={t.id} className="hover:bg-[#FFFBF7]/60">
                  <td className="py-3 px-4 font-bold text-[#2E2A3B]">
                    {t.name}
                  </td>
                  <td className="py-3 px-4 font-semibold text-[#6D4BB8]">
                    {t.email}
                  </td>
                  <td className="py-3 px-4 text-[#7A7590]">
                    <div>{t.phone || "—"}</div>
                    {t.device_note && (
                      <div className="text-[11px] italic truncate max-w-[200px]">
                        {t.device_note}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-[#7A7590]">
                    {new Date(t.created_at).toLocaleDateString("es-CO")}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <select
                      disabled={busyId === t.id}
                      value={t.status}
                      onChange={(e) =>
                        handleChangeStatus(
                          t,
                          e.target.value as BetaTesterRecord["status"]
                        )
                      }
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold border cursor-pointer ${
                        t.status === "activo"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : t.status === "invitado"
                            ? "bg-[#EEEAFB] text-[#6D4BB8] border-[#D9CCF5]"
                            : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}
                    >
                      <option value="pendiente">Pendiente</option>
                      <option value="invitado">Invitado</option>
                      <option value="activo">Activo</option>
                    </select>
                  </td>
                  <td className="py-3 px-4 text-right space-x-1">
                    {t.status === "pendiente" && (
                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => handleChangeStatus(t, "invitado")}
                        className="px-2.5 py-1 rounded-lg bg-[#EEEAFB] text-[#6D4BB8] hover:bg-[#6D4BB8] hover:text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Marcar Invitado</span>
                      </button>
                    )}
                    {t.status === "invitado" && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-[#7A7590] mr-1">
                        <Clock className="w-3 h-3" />
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={busyId === t.id}
                      onClick={() => handleDelete(t.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                      title="Eliminar"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-xs text-[#7A7590]"
                  >
                    No hay beta testers registrados con este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
