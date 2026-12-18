"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import { AdminPagination, PageSizeOption } from "./AdminPagination";
import {
  Boxes,
  Minus,
  Plus,
  History,
  Search,
  Check,
  X,
  Loader2,
  Calendar,
  ArrowUpDown,
  Download,
  ClipboardCheck,
  Building2,
  ShieldAlert,
  DollarSign,
  PackagePlus,
  Trash2,
  Clock,
} from "lucide-react";
import {
  AdminAuditEntry,
  InventoryMovement,
  Order,
  Product,
  SupplierRecord,
} from "@/types";
import {
  batchUpdateProductStockAction,
  deleteSupplierAction,
  registerPurchaseRestockAction,
  saveSupplierAction,
  updateProductCostQuickAction,
  updateProductStockAction,
} from "@/app/actions/inventory";
import { formatCOP } from "@/lib/utils";

interface InventoryViewProps {
  initialProducts: Product[];
  initialMovements: InventoryMovement[];
  initialOrders?: Order[];
  initialSuppliers?: SupplierRecord[];
  initialAuditLogs?: AdminAuditEntry[];
  initialFilter?: string;
}

type InventoryFilter =
  | "todos"
  | "bajas"
  | "agotadas"
  | "criticos_7d"
  | "sin_costo";

export function InventoryView({
  initialProducts,
  initialMovements,
  initialOrders = [],
  initialSuppliers = [],
  initialAuditLogs = [],
  initialFilter,
}: InventoryViewProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [movements, setMovements] =
    useState<InventoryMovement[]>(initialMovements);
  const [suppliers, setSuppliers] =
    useState<SupplierRecord[]>(initialSuppliers);
  const [auditLogs] = useState<AdminAuditEntry[]>(initialAuditLogs);

  const [activeTab, setActiveTab] = useState<
    "stock" | "movimientos" | "proveedores" | "auditoria"
  >("stock");

  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<InventoryFilter>(() =>
    initialFilter === "sin_costo" ||
    initialFilter === "bajas" ||
    initialFilter === "agotadas" ||
    initialFilter === "criticos_7d"
      ? initialFilter
      : "todos"
  );

  // Batch physical inventory count mode
  const [batchMode, setBatchMode] = useState(false);
  const [batchDraft, setBatchDraft] = useState<Record<string, number>>({});
  const [savingBatch, setSavingBatch] = useState(false);

  // Inline cost draft
  const [costDrafts, setCostDrafts] = useState<Record<string, string>>({});
  const [savingCostId, setSavingCostId] = useState<string | null>(null);

  // Quick movement modal
  const [movementModalProduct, setMovementModalProduct] =
    useState<Product | null>(null);
  const [movementType, setMovementType] = useState<
    "entrada" | "salida" | "ajuste" | "devolucion"
  >("entrada");
  const [movementQty, setMovementQty] = useState<number>(5);
  const [movementReason, setMovementReason] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  // Purchase Restock Modal
  const [restockProduct, setRestockProduct] = useState<Product | null>(null);
  const [restockQty, setRestockQty] = useState<number>(10);
  const [restockCost, setRestockCost] = useState<string>("");
  const [restockSupplier, setRestockSupplier] = useState<string>("");
  const [restockNotes, setRestockNotes] = useState<string>("");
  const [savingRestock, setSavingRestock] = useState(false);

  // Supplier form
  const [supName, setSupName] = useState("");
  const [supContact, setSupContact] = useState("");
  const [supPhone, setSupPhone] = useState("");
  const [supCity, setSupCity] = useState("");
  const [supNotes, setSupNotes] = useState("");
  const [savingSup, setSavingSup] = useState(false);

  // Kardex filters
  const [kardexSearch, setKardexSearch] = useState("");
  const [kardexType, setKardexType] = useState<
    "todos" | "entrada" | "salida" | "ajuste" | "devolucion"
  >("todos");
  const [kardexFrom, setKardexFrom] = useState("");
  const [kardexTo, setKardexTo] = useState("");

  // Audit filter
  const [auditEntityFilter, setAuditEntityFilter] = useState<string>("todos");

  const [notification, setNotification] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 3200);
  };

  const [nowMs] = useState<number>(() => Date.now());

  // Compute committed stock (pendiente orders) and 30d sales velocity per product
  const inventoryIntel = useMemo(() => {
    const committedMap = new Map<string, number>();
    const sold30dMap = new Map<string, number>();
    const cutoff30d = nowMs - 30 * 86400000;
    const confirmedSet = new Set([
      "confirmado",
      "enviado",
      "entregado",
      "ajuste_anterior",
    ]);

    for (const ord of initialOrders) {
      if (ord.status === "pendiente") {
        for (const it of ord.order_items || []) {
          if (it.product_id) {
            committedMap.set(
              it.product_id,
              (committedMap.get(it.product_id) || 0) + it.quantity
            );
          }
        }
      } else if (
        confirmedSet.has(ord.status) &&
        new Date(ord.created_at).getTime() >= cutoff30d
      ) {
        for (const it of ord.order_items || []) {
          if (it.product_id) {
            sold30dMap.set(
              it.product_id,
              (sold30dMap.get(it.product_id) || 0) + it.quantity
            );
          }
        }
      }
    }

    const perProduct = new Map<
      string,
      {
        committed: number;
        available: number;
        dailyVelocity: number;
        daysLeft: number | null;
        suggestedReorder: number;
      }
    >();

    for (const p of products) {
      const committed = committedMap.get(p.id) || 0;
      const available = Math.max(0, p.stock - committed);
      const sold30d = sold30dMap.get(p.id) || 0;
      const dailyVelocity = sold30d / 30;
      const daysLeft =
        dailyVelocity > 0 ? Math.round(available / dailyVelocity) : null;
      const target30d = Math.ceil(dailyVelocity * 30);
      const suggestedReorder = Math.max(0, target30d - available);
      perProduct.set(p.id, {
        committed,
        available,
        dailyVelocity,
        daysLeft,
        suggestedReorder,
      });
    }

    return perProduct;
  }, [products, initialOrders, nowMs]);

  const summaryKpis = useMemo(() => {
    let totalCommitted = 0;
    let critical7d = 0;
    let missingCost = 0;
    let lowOrOut = 0;

    for (const p of products) {
      const intel = inventoryIntel.get(p.id);
      totalCommitted += intel?.committed || 0;
      if (intel?.daysLeft !== null && intel !== undefined && intel.daysLeft <= 7) {
        critical7d++;
      }
      if (!p.cost || p.cost <= 0) missingCost++;
      if (p.stock <= p.low_stock_threshold) lowOrOut++;
    }

    return { totalCommitted, critical7d, missingCost, lowOrOut };
  }, [products, inventoryIntel]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const intel = inventoryIntel.get(p.id);
      if (
        filterType === "bajas" &&
        (p.stock <= 0 || p.stock > p.low_stock_threshold)
      )
        return false;
      if (filterType === "agotadas" && p.stock > 0) return false;
      if (filterType === "sin_costo" && p.cost && p.cost > 0) return false;
      if (
        filterType === "criticos_7d" &&
        (intel?.daysLeft === null ||
          intel === undefined ||
          intel.daysLeft > 7)
      )
        return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          (p.sku && p.sku.toLowerCase().includes(q)) ||
          (p.category_name && p.category_name.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [products, filterType, search, inventoryIntel]);

  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      if (kardexType !== "todos" && m.type !== kardexType) return false;
      if (kardexSearch.trim()) {
        const q = kardexSearch.toLowerCase();
        const matchName = (m.product_name || "").toLowerCase().includes(q);
        const matchReason = (m.reason || "").toLowerCase().includes(q);
        if (!matchName && !matchReason) return false;
      }
      if (kardexFrom) {
        const t = new Date(m.created_at).getTime();
        if (t < new Date(`${kardexFrom}T00:00:00`).getTime()) return false;
      }
      if (kardexTo) {
        const t = new Date(m.created_at).getTime();
        if (t > new Date(`${kardexTo}T23:59:59.999`).getTime()) return false;
      }
      return true;
    });
  }, [movements, kardexType, kardexSearch, kardexFrom, kardexTo]);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [currentMovementsPage, setCurrentMovementsPage] = useState(1);
  const [movementsPageSize, setMovementsPageSize] =
    useState<PageSizeOption>(20);

  const safeProductPage = useMemo(() => {
    if (pageSize === "all") return 1;
    const maxP = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
    return Math.min(currentPage, maxP);
  }, [currentPage, filteredProducts.length, pageSize]);

  const safeMovementsPage = useMemo(() => {
    if (movementsPageSize === "all") return 1;
    const maxP = Math.max(1, Math.ceil(filteredMovements.length / movementsPageSize));
    return Math.min(currentMovementsPage, maxP);
  }, [currentMovementsPage, filteredMovements.length, movementsPageSize]);

  const paginatedProducts = useMemo(() => {
    if (pageSize === "all") return filteredProducts;
    const start = (safeProductPage - 1) * (pageSize as number);
    return filteredProducts.slice(start, start + (pageSize as number));
  }, [filteredProducts, safeProductPage, pageSize]);

  const paginatedMovements = useMemo(() => {
    if (movementsPageSize === "all") return filteredMovements;
    const start = (safeMovementsPage - 1) * (movementsPageSize as number);
    return filteredMovements.slice(start, start + (movementsPageSize as number));
  }, [filteredMovements, safeMovementsPage, movementsPageSize]);

  // Quick stock adjustment
  const handleQuickAdjust = async (product: Product, delta: number) => {
    const nextStock = Math.max(0, product.stock + delta);
    if (nextStock === product.stock) return;

    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, stock: nextStock } : p))
    );

    const type = delta > 0 ? "entrada" : "salida";
    const reason = `Ajuste rápido en línea (${delta > 0 ? `+${delta}` : delta})`;
    const res = await updateProductStockAction(
      product.id,
      nextStock,
      reason,
      type
    );

    if (res.success) {
      showToast(`Stock de "${product.name}" actualizado a ${nextStock}`);
    } else {
      showToast(res.error || "Error al actualizar", "error");
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id ? { ...p, stock: product.stock } : p
        )
      );
    }
  };

  const handleDirectStockChange = async (
    product: Product,
    newStockValue: number
  ) => {
    if (isNaN(newStockValue) || newStockValue < 0) return;
    if (newStockValue === product.stock) return;

    const delta = newStockValue - product.stock;
    const type = delta > 0 ? "entrada" : delta < 0 ? "salida" : "ajuste";

    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id ? { ...p, stock: newStockValue } : p
      )
    );

    const res = await updateProductStockAction(
      product.id,
      newStockValue,
      `Modificación directa a ${newStockValue}`,
      type
    );

    if (res.success) {
      showToast(`Stock actualizado a ${newStockValue}`);
    } else {
      showToast(res.error || "Error", "error");
    }
  };

  // Batch physical count
  const handleStartBatch = () => {
    const initial: Record<string, number> = {};
    for (const p of products) initial[p.id] = p.stock;
    setBatchDraft(initial);
    setBatchMode(true);
  };

  const batchChangedCount = useMemo(() => {
    let count = 0;
    for (const p of products) {
      if (batchDraft[p.id] !== undefined && batchDraft[p.id] !== p.stock) {
        count++;
      }
    }
    return count;
  }, [products, batchDraft]);

  const handleSaveBatch = async () => {
    const updates = products
      .filter(
        (p) => batchDraft[p.id] !== undefined && batchDraft[p.id] !== p.stock
      )
      .map((p) => ({
        productId: p.id,
        newStock: Math.max(0, batchDraft[p.id]),
        reason: `Conteo físico (${p.stock} → ${batchDraft[p.id]})`,
      }));

    if (updates.length === 0) {
      setBatchMode(false);
      return;
    }

    setSavingBatch(true);
    const res = await batchUpdateProductStockAction(updates);
    setSavingBatch(false);

    if (res.success) {
      setProducts((prev) =>
        prev.map((p) =>
          batchDraft[p.id] !== undefined ? { ...p, stock: batchDraft[p.id] } : p
        )
      );
      setBatchMode(false);
      showToast(`Conteo físico guardado (${res.updatedCount} productos actualizados)`);
    } else {
      showToast(res.error || "No se pudo guardar el conteo", "error");
    }
  };

  // Inline unit cost save
  const handleSaveInlineCost = async (product: Product) => {
    const raw = costDrafts[product.id];
    const parsed = Math.max(0, Math.round(Number(raw) || 0));
    setSavingCostId(product.id);
    const res = await updateProductCostQuickAction(product.id, parsed);
    setSavingCostId(null);

    if (res.success) {
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, cost: parsed } : p))
      );
      showToast(`Costo real de "${product.name}" guardado`);
    } else {
      showToast(res.error || "Error guardando costo", "error");
    }
  };

  const handleSaveMovementModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movementModalProduct) return;

    try {
      setIsProcessing(true);
      let nextStock = movementModalProduct.stock;
      if (movementType === "entrada" || movementType === "devolucion") {
        nextStock += movementQty;
      } else if (movementType === "salida") {
        nextStock = Math.max(0, nextStock - movementQty);
      } else if (movementType === "ajuste") {
        nextStock = movementQty;
      }

      const res = await updateProductStockAction(
        movementModalProduct.id,
        nextStock,
        movementReason || `Movimiento de ${movementType}`,
        movementType
      );

      if (res.success) {
        showToast("Movimiento registrado en kárdex");
        setProducts((prev) =>
          prev.map((p) =>
            p.id === movementModalProduct.id ? { ...p, stock: nextStock } : p
          )
        );
        setMovements((prev) => [
          {
            id: `mov-${Date.now()}`,
            product_id: movementModalProduct.id,
            product_name: movementModalProduct.name,
            type: movementType,
            quantity: movementQty,
            reason: movementReason || `Movimiento de ${movementType}`,
            created_at: new Date().toISOString(),
          },
          ...prev,
        ]);
        setMovementModalProduct(null);
      } else {
        showToast(res.error || "Error al registrar", "error");
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockProduct) return;
    setSavingRestock(true);
    const res = await registerPurchaseRestockAction({
      productId: restockProduct.id,
      quantity: restockQty,
      unitCost: restockCost ? Number(restockCost) : undefined,
      supplierName: restockSupplier || undefined,
      notes: restockNotes || undefined,
    });
    setSavingRestock(false);

    if (res.success && res.newStock !== undefined) {
      const nextCost = restockCost ? Number(restockCost) : restockProduct.cost;
      setProducts((prev) =>
        prev.map((p) =>
          p.id === restockProduct.id
            ? { ...p, stock: res.newStock!, cost: nextCost }
            : p
        )
      );
      setMovements((prev) => [
        {
          id: `mov-${Date.now()}`,
          product_id: restockProduct.id,
          product_name: restockProduct.name,
          type: "entrada",
          quantity: restockQty,
          reason: `Reposición +${restockQty} un.${restockSupplier ? ` • ${restockSupplier}` : ""}`,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      setRestockProduct(null);
      showToast(`Reposición registrada (+${restockQty} un.)`);
    } else {
      showToast(res.error || "Error en reposición", "error");
    }
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSup(true);
    const res = await saveSupplierAction({
      name: supName,
      contact_name: supContact,
      phone: supPhone,
      city: supCity,
      notes: supNotes,
    });
    setSavingSup(false);

    if (res.success && res.supplier) {
      setSuppliers((prev) => [res.supplier!, ...prev]);
      setSupName("");
      setSupContact("");
      setSupPhone("");
      setSupCity("");
      setSupNotes("");
      showToast("Proveedor guardado");
    } else {
      showToast(res.error || "Error al guardar proveedor", "error");
    }
  };

  const handleRemoveSupplier = async (id: string) => {
    const res = await deleteSupplierAction(id);
    if (res.success) {
      setSuppliers((prev) => prev.filter((s) => s.id !== id));
      showToast("Proveedor eliminado");
    }
  };

  const handleExportKardexCSV = () => {
    const headers = ["Fecha", "Producto", "Tipo", "Cantidad", "Motivo"];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = filteredMovements.map((m) =>
      [
        esc(new Date(m.created_at).toLocaleString("es-CO")),
        esc(m.product_name || m.product_id),
        esc(m.type),
        m.quantity,
        esc(m.reason),
      ].join(",")
    );
    const csv = "\uFEFF" + [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kardex_alyshop_${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const filteredAuditLogs = useMemo(() => {
    if (auditEntityFilter === "todos") return auditLogs;
    return auditLogs.filter((l) => l.entity_type === auditEntityFilter);
  }, [auditLogs, auditEntityFilter]);

  return (
    <div className="space-y-6">
      {notification && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-lg border text-xs sm:text-sm font-semibold flex items-center gap-2 animate-in slide-in-from-bottom ${
            notification.type === "success"
              ? "bg-[#6D4BB8] text-white border-[#5837A3]"
              : "bg-rose-600 text-white border-rose-700"
          }`}
        >
          {notification.type === "success" ? (
            <Check className="w-4 h-4 text-[#F472A8]" />
          ) : (
            <X className="w-4 h-4" />
          )}
          <span>{notification.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-[#F0E8F2]">
        <div>
          <h1 className="text-2xl font-extrabold text-[#2E2A3B] tracking-tight">
            Inventario Inteligente y Kárdex
          </h1>
          <p className="text-xs sm:text-sm text-[#7A7590]">
            Predicción de agotamiento, stock comprometido, conteo físico masivo, proveedores y auditoría.
          </p>
        </div>

        <div className="flex flex-wrap bg-white p-1 rounded-xl border border-[#F0E8F2] shadow-2xs gap-1">
          {[
            { id: "stock", label: "Existencias y Predicción", icon: Boxes },
            {
              id: "movimientos",
              label: `Kárdex (${movements.length})`,
              icon: History,
            },
            {
              id: "proveedores",
              label: `Proveedores (${suppliers.length})`,
              icon: Building2,
            },
            {
              id: "auditoria",
              label: `Auditoría (${auditLogs.length})`,
              icon: ShieldAlert,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setActiveTab(
                    tab.id as
                      | "stock"
                      | "movimientos"
                      | "proveedores"
                      | "auditoria"
                  )
                }
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-[#6D4BB8] text-white shadow-xs"
                    : "text-[#7A7590] hover:text-[#2E2A3B]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Top Intel Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-[#F0E8F2] shadow-xs">
          <span className="text-[11px] font-bold uppercase text-[#7A7590] block">
            Comprometido en Pendientes
          </span>
          <strong className="text-xl font-black text-[#6D4BB8]">
            {summaryKpis.totalCommitted} un.
          </strong>
          <span className="text-[11px] text-[#7A7590] block">
            Apartadas sin despachar
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#F0E8F2] shadow-xs">
          <span className="text-[11px] font-bold uppercase text-rose-600 block">
            Riesgo Agotamiento (≤7d)
          </span>
          <strong className="text-xl font-black text-rose-600">
            {summaryKpis.critical7d} prod.
          </strong>
          <span className="text-[11px] text-[#7A7590] block">
            Según ritmo últimos 30 días
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#F0E8F2] shadow-xs">
          <span className="text-[11px] font-bold uppercase text-amber-700 block">
            Alertas Stock Bajo / 0
          </span>
          <strong className="text-xl font-black text-amber-600">
            {summaryKpis.lowOrOut} prod.
          </strong>
          <span className="text-[11px] text-[#7A7590] block">
            Bajo umbral configurado
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#F0E8F2] shadow-xs">
          <span className="text-[11px] font-bold uppercase text-amber-700 block">
            Sin Costo Real
          </span>
          <strong className="text-xl font-black text-[#2E2A3B]">
            {summaryKpis.missingCost} prod.
          </strong>
          <span className="text-[11px] text-[#7A7590] block">
            Edita el costo aquí mismo
          </span>
        </div>
      </div>

      {/* TAB 1: STOCK */}
      {activeTab === "stock" && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-[#F0E8F2] shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-[#7A7590] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar producto o SKU..."
                className="w-full text-xs sm:text-sm pl-10 pr-4 py-2 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] focus:outline-none focus:border-[#F472A8]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "todos", label: `Todos (${products.length})` },
                  { id: "criticos_7d", label: "Críticos ≤7d" },
                  { id: "bajas", label: "Stock bajo" },
                  { id: "agotadas", label: "Agotados" },
                  {
                    id: "sin_costo",
                    label: `Sin costo (${summaryKpis.missingCost})`,
                  },
                ] as const
              ).map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setFilterType(btn.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    filterType === btn.id
                      ? "bg-[#6D4BB8] text-white border-[#6D4BB8]"
                      : "bg-white text-[#7A7590] border-[#F0E8F2] hover:bg-gray-50"
                  }`}
                >
                  {btn.label}
                </button>
              ))}

              {!batchMode ? (
                <button
                  type="button"
                  onClick={handleStartBatch}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#EEEAFB] hover:bg-[#E1D8F7] text-[#6D4BB8] text-xs font-extrabold cursor-pointer"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  <span>Conteo Físico Rápido</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={savingBatch}
                    onClick={handleSaveBatch}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    {savingBatch ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    <span>Guardar lote ({batchChangedCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBatchMode(false)}
                    className="px-3 py-1.5 rounded-xl bg-gray-100 text-xs font-bold text-gray-700 cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#FAF5FB] border-b border-[#F0E8F2] text-[11px] font-bold uppercase tracking-wider text-[#7A7590]">
                    <th className="py-3 px-4">Producto</th>
                    <th className="py-3 px-3 text-center">Disp. / Compr.</th>
                    <th className="py-3 px-3 text-center">Predicción 30d</th>
                    <th className="py-3 px-3 text-center">Costo Unitario</th>
                    <th className="py-3 px-3 text-center">
                      {batchMode ? "Conteo Físico" : "Stock Bodega"}
                    </th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F7F2F9]">
                  {paginatedProducts.map((p) => {
                    const intel = inventoryIntel.get(p.id);
                    const draftCost =
                      costDrafts[p.id] ?? (p.cost ? String(p.cost) : "");

                    return (
                      <tr
                        key={p.id}
                        className="hover:bg-[#FFFBF7]/60 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="relative w-10 h-10 rounded-xl overflow-hidden bg-[#FAF5FB] border border-[#F0E8F2] shrink-0">
                              <Image
                                src={p.images[0]?.url || "/placeholder.png"}
                                alt={p.name}
                                fill
                                className="object-cover"
                              />
                            </div>
                            <div className="min-w-0 max-w-[200px]">
                              <p className="font-bold text-[#2E2A3B] truncate">
                                {p.name}
                              </p>
                              <p className="text-[11px] text-[#7A7590]">
                                {p.category_name || "General"} • SKU:{" "}
                                {p.sku || "N/A"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3 text-center text-xs">
                          <span className="font-extrabold text-[#2E2A3B] block">
                            {intel?.available ?? p.stock} disp.
                          </span>
                          {(intel?.committed || 0) > 0 && (
                            <span className="text-[10px] font-bold text-[#6D4BB8]">
                              {intel!.committed} en pendientes
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-center text-xs">
                          {intel?.daysLeft !== null && intel !== undefined ? (
                            <div className="space-y-0.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1 ${
                                  intel.daysLeft <= 5
                                    ? "bg-rose-100 text-rose-700"
                                    : intel.daysLeft <= 12
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-emerald-50 text-emerald-700"
                                }`}
                              >
                                <Clock className="w-3 h-3" />
                                ~{intel.daysLeft}d
                              </span>
                              {intel.suggestedReorder > 0 && (
                                <span className="block text-[10px] text-[#7A7590]">
                                  Pedir +{intel.suggestedReorder} un.
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#7A7590]">
                              Sin rotación 30d
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-center">
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              placeholder="Est. 50%"
                              value={draftCost}
                              onChange={(e) =>
                                setCostDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.value,
                                }))
                              }
                              className={`w-20 px-2 py-1 rounded-lg border text-xs font-bold text-right ${
                                !p.cost || p.cost <= 0
                                  ? "border-amber-300 bg-amber-50/70 text-amber-900"
                                  : "border-[#F0E8F2] bg-[#FAF5FB] text-[#2E2A3B]"
                              }`}
                            />
                            {costDrafts[p.id] !== undefined &&
                              Number(costDrafts[p.id]) !== (p.cost || 0) && (
                                <button
                                  type="button"
                                  disabled={savingCostId === p.id}
                                  onClick={() => handleSaveInlineCost(p)}
                                  title="Guardar costo"
                                  className="p-1.5 rounded-lg bg-[#6D4BB8] text-white hover:bg-[#5837A3] cursor-pointer"
                                >
                                  {savingCostId === p.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <DollarSign className="w-3 h-3" />
                                  )}
                                </button>
                              )}
                          </div>
                        </td>

                        <td className="py-3 px-3 text-center">
                          {batchMode ? (
                            <input
                              type="number"
                              min={0}
                              value={batchDraft[p.id] ?? p.stock}
                              onChange={(e) =>
                                setBatchDraft((prev) => ({
                                  ...prev,
                                  [p.id]: Math.max(
                                    0,
                                    parseInt(e.target.value, 10) || 0
                                  ),
                                }))
                              }
                              className={`w-20 text-center font-black text-sm py-1.5 rounded-xl border ${
                                batchDraft[p.id] !== p.stock
                                  ? "border-[#6D4BB8] bg-[#EEEAFB] text-[#6D4BB8]"
                                  : "border-[#F0E8F2] bg-[#FAF5FB] text-[#2E2A3B]"
                              }`}
                            />
                          ) : (
                            <div className="inline-flex items-center gap-1 bg-[#FAF5FB] border border-[#F0E8F2] p-1 rounded-xl">
                              <button
                                type="button"
                                onClick={() => handleQuickAdjust(p, -1)}
                                disabled={p.stock <= 0}
                                className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white disabled:opacity-30 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="number"
                                min={0}
                                value={p.stock}
                                onChange={(e) =>
                                  handleDirectStockChange(
                                    p,
                                    parseInt(e.target.value, 10) || 0
                                  )
                                }
                                className="w-12 text-center font-extrabold text-sm bg-transparent focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleQuickAdjust(p, 1)}
                                className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setRestockProduct(p);
                              setRestockQty(
                                Math.max(5, intel?.suggestedReorder || 10)
                              );
                              setRestockCost(p.cost ? String(p.cost) : "");
                              setRestockSupplier(suppliers[0]?.name || "");
                              setRestockNotes("");
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <PackagePlus className="w-3.5 h-3.5" />
                            <span>Reponer</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMovementModalProduct(p);
                              setMovementType("entrada");
                              setMovementQty(5);
                              setMovementReason("");
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-[#FAF5FB] text-[#6D4BB8] hover:bg-[#6D4BB8] hover:text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <ArrowUpDown className="w-3.5 h-3.5" />
                            <span>Kárdex</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {filteredProducts.length === 0 && (
                <div className="p-10 text-center text-[#7A7590] text-sm">
                  No se encontraron productos con estos filtros.
                </div>
              )}
            </div>

            <AdminPagination
              currentPage={safeProductPage}
              totalItems={filteredProducts.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={(newSize) => {
                setPageSize(newSize);
                setCurrentPage(1);
              }}
              itemLabel="productos"
            />
          </div>
        </div>
      )}

      {/* TAB 2: KARDEX FILTRABLE */}
      {activeTab === "movimientos" && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-[#F0E8F2] shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <Search className="w-4 h-4 text-[#7A7590] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={kardexSearch}
                  onChange={(e) => setKardexSearch(e.target.value)}
                  placeholder="Filtrar por producto o motivo..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
                />
              </div>
              <select
                value={kardexType}
                onChange={(e) =>
                  setKardexType(
                    e.target.value as
                      | "todos"
                      | "entrada"
                      | "salida"
                      | "ajuste"
                      | "devolucion"
                  )
                }
                className="px-3 py-2 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] font-bold"
              >
                <option value="todos">Todos los tipos</option>
                <option value="entrada">Entradas</option>
                <option value="salida">Salidas</option>
                <option value="ajuste">Ajustes</option>
                <option value="devolucion">Devoluciones</option>
              </select>
              <input
                type="date"
                value={kardexFrom}
                onChange={(e) => setKardexFrom(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
              />
              <input
                type="date"
                value={kardexTo}
                onChange={(e) => setKardexTo(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
              />
            </div>

            <button
              type="button"
              onClick={handleExportKardexCSV}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EEEAFB] hover:bg-[#E1D8F7] text-[#6D4BB8] font-extrabold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar Kárdex CSV</span>
            </button>
          </div>

          <div className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#FAF5FB] border-b border-[#F0E8F2] text-[11px] font-bold uppercase tracking-wider text-[#7A7590]">
                    <th className="py-3 px-4">Fecha</th>
                    <th className="py-3 px-4">Producto</th>
                    <th className="py-3 px-4 text-center">Tipo</th>
                    <th className="py-3 px-4 text-center">Cant.</th>
                    <th className="py-3 px-4">Motivo / Referencia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F7F2F9]">
                  {paginatedMovements.map((m) => (
                    <tr key={m.id} className="hover:bg-[#FFFBF7]/50">
                      <td className="py-3 px-4 text-xs text-[#7A7590]">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {new Date(m.created_at).toLocaleDateString("es-CO", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-[#2E2A3B]">
                        {m.product_name || m.product_id}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                            m.type === "entrada"
                              ? "bg-emerald-50 text-emerald-700"
                              : m.type === "salida"
                                ? "bg-rose-50 text-rose-700"
                                : m.type === "devolucion"
                                  ? "bg-blue-50 text-blue-700"
                                  : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {m.type}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center font-extrabold">
                        {m.type === "salida" ? `-${m.quantity}` : `+${m.quantity}`}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#7A7590]">
                        {m.reason}
                      </td>
                    </tr>
                  ))}
                  {filteredMovements.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="p-8 text-center text-[#7A7590] text-xs"
                      >
                        No hay movimientos que coincidan con el filtro.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <AdminPagination
              currentPage={safeMovementsPage}
              totalItems={filteredMovements.length}
              pageSize={movementsPageSize}
              onPageChange={setCurrentMovementsPage}
              onPageSizeChange={(newSize) => {
                setMovementsPageSize(newSize);
                setCurrentMovementsPage(1);
              }}
              itemLabel="movimientos"
            />
          </div>
        </div>
      )}

      {/* TAB 3: PROVEEDORES */}
      {activeTab === "proveedores" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleAddSupplier}
            className="bg-white p-6 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-3 h-fit"
          >
            <h3 className="font-extrabold text-base text-[#2E2A3B]">
              Nuevo Proveedor
            </h3>
            <input
              type="text"
              required
              placeholder="Nombre / Distribuidora *"
              value={supName}
              onChange={(e) => setSupName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] text-xs"
            />
            <input
              type="text"
              placeholder="Persona de contacto"
              value={supContact}
              onChange={(e) => setSupContact(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] text-xs"
            />
            <input
              type="text"
              placeholder="WhatsApp / Teléfono"
              value={supPhone}
              onChange={(e) => setSupPhone(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] text-xs"
            />
            <input
              type="text"
              placeholder="Ciudad (ej. Bogotá, Medellín)"
              value={supCity}
              onChange={(e) => setSupCity(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] text-xs"
            />
            <textarea
              rows={2}
              placeholder="Notas (tiempos de entrega, mínimo de pedido...)"
              value={supNotes}
              onChange={(e) => setSupNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] text-xs"
            />
            <button
              type="submit"
              disabled={savingSup}
              className="w-full py-2.5 rounded-xl bg-[#6D4BB8] hover:bg-[#5837A3] text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
            >
              {savingSup ? "Guardando..." : "Guardar Proveedor"}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-4">
            <h3 className="font-extrabold text-base text-[#2E2A3B]">
              Directorio de Proveedores ({suppliers.length})
            </h3>
            {suppliers.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {suppliers.map((sup) => (
                  <div
                    key={sup.id}
                    className="p-4 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2] space-y-1.5 text-xs relative"
                  >
                    <button
                      type="button"
                      onClick={() => handleRemoveSupplier(sup.id)}
                      className="absolute top-3 right-3 text-rose-500 hover:text-rose-700 cursor-pointer"
                      title="Eliminar proveedor"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <p className="font-extrabold text-sm text-[#2E2A3B] pr-6">
                      {sup.name}
                    </p>
                    {sup.contact_name && (
                      <p className="text-[#7A7590]">
                        Contacto: <strong>{sup.contact_name}</strong>
                      </p>
                    )}
                    {sup.phone && (
                      <p className="text-[#6D4BB8] font-bold">{sup.phone}</p>
                    )}
                    {sup.city && (
                      <p className="text-[#7A7590]">Ciudad: {sup.city}</p>
                    )}
                    {sup.notes && (
                      <p className="text-[11px] text-[#7A7590] italic pt-1">
                        {sup.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#7A7590] py-8 text-center">
                Registra tus proveedores para asociarlos cada vez que uses el botón &quot;Reponer&quot;.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: AUDITORIA */}
      {activeTab === "auditoria" && (
        <div className="bg-white p-6 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-base text-[#2E2A3B]">
                Bitácora de Auditoría del Panel
              </h3>
              <p className="text-xs text-[#7A7590]">
                Registro cronológico de cambios críticos en pedidos, inventario, costos, reseñas y beta testers.
              </p>
            </div>
            <select
              value={auditEntityFilter}
              onChange={(e) => setAuditEntityFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] text-xs font-bold"
            >
              <option value="todos">Todas las áreas</option>
              <option value="pedido">Pedidos</option>
              <option value="inventario">Inventario</option>
              <option value="producto">Productos / Costos</option>
              <option value="resena">Reseñas</option>
              <option value="beta_tester">Beta Testers</option>
            </select>
          </div>

          <div className="divide-y divide-[#F7F2F9]">
            {filteredAuditLogs.map((log) => (
              <div
                key={log.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-[#EEEAFB] text-[#6D4BB8] font-extrabold uppercase text-[10px]">
                      {log.entity_type}
                    </span>
                    <strong className="text-[#2E2A3B]">{log.action}</strong>
                  </div>
                  <p className="text-[#7A7590]">{log.details}</p>
                </div>
                <span className="text-[11px] text-[#7A7590] shrink-0">
                  {new Date(log.created_at).toLocaleString("es-CO")}
                </span>
              </div>
            ))}
            {filteredAuditLogs.length === 0 && (
              <p className="py-8 text-center text-xs text-[#7A7590]">
                Aún no hay eventos registrados en la bitácora.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Modal: Kardex manual movement */}
      {movementModalProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#F0E8F2] pb-3">
              <div>
                <h2 className="font-extrabold text-base text-[#2E2A3B]">
                  Movimiento Manual de Stock
                </h2>
                <p className="text-xs text-[#7A7590] truncate max-w-[260px]">
                  {movementModalProduct.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMovementModalProduct(null)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMovementModal} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "entrada", label: "+ Entrada" },
                    { id: "salida", label: "- Salida" },
                    { id: "devolucion", label: "Devolución" },
                    { id: "ajuste", label: "Fijar Stock" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setMovementType(t.id)}
                    className={`py-2 px-3 rounded-xl font-bold border cursor-pointer ${
                      movementType === t.id
                        ? "bg-[#6D4BB8] text-white border-[#6D4BB8]"
                        : "bg-white text-[#7A7590] border-[#F0E8F2]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <input
                type="number"
                required
                min={0}
                value={movementQty}
                onChange={(e) => setMovementQty(parseInt(e.target.value, 10) || 0)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] font-bold"
              />
              <input
                type="text"
                required
                placeholder="Motivo o referencia..."
                value={movementReason}
                onChange={(e) => setMovementReason(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setMovementModalProduct(null)}
                  className="flex-1 py-2.5 rounded-xl bg-gray-100 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="flex-1 py-2.5 rounded-xl bg-[#6D4BB8] text-white font-bold"
                >
                  {isProcessing ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Purchase Restock */}
      {restockProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#F0E8F2] pb-3">
              <div>
                <h2 className="font-extrabold text-base text-[#2E2A3B]">
                  Registrar Reposición / Compra
                </h2>
                <p className="text-xs text-[#7A7590] truncate max-w-[260px]">
                  {restockProduct.name} (actual: {restockProduct.stock} un.)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRestockProduct(null)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRestock} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-[#7A7590] block mb-1">
                  Unidades recibidas
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={restockQty}
                  onChange={(e) =>
                    setRestockQty(Math.max(1, parseInt(e.target.value, 10) || 1))
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] font-extrabold"
                />
              </div>
              <div>
                <label className="font-bold text-[#7A7590] block mb-1">
                  Costo unitario de compra (opcional, actualiza margen)
                </label>
                <input
                  type="number"
                  min={0}
                  placeholder={
                    restockProduct.cost
                      ? String(restockProduct.cost)
                      : "Ej. 15000"
                  }
                  value={restockCost}
                  onChange={(e) => setRestockCost(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
                />
              </div>
              <div>
                <label className="font-bold text-[#7A7590] block mb-1">
                  Proveedor
                </label>
                <input
                  type="text"
                  list="alyshop-suppliers-list"
                  placeholder="Nombre proveedor"
                  value={restockSupplier}
                  onChange={(e) => setRestockSupplier(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
                />
                <datalist id="alyshop-suppliers-list">
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.name} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="font-bold text-[#7A7590] block mb-1">
                  Factura / Notas (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej. Remisión #452"
                  value={restockNotes}
                  onChange={(e) => setRestockNotes(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2]"
                />
              </div>
              <div className="p-3 rounded-xl bg-[#EEEAFB] text-[#6D4BB8] font-bold flex justify-between">
                <span>Nuevo stock proyectado:</span>
                <span>{restockProduct.stock + restockQty} unidades</span>
              </div>
              {restockCost && Number(restockCost) > 0 && (
                <div className="text-[11px] text-[#7A7590] flex justify-between px-1">
                  <span>Inversión total del lote:</span>
                  <strong>{formatCOP(Number(restockCost) * restockQty)}</strong>
                </div>
              )}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRestockProduct(null)}
                  className="flex-1 py-2.5 rounded-xl bg-gray-100 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingRestock}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold"
                >
                  {savingRestock ? "Guardando..." : "Confirmar Reposición"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
