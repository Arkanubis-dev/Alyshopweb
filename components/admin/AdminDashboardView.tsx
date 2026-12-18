"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  TrendingUp,
  TrendingDown,
  ShoppingBag,
  XCircle,
  Truck,
  Package,
  AlertTriangle,
  ExternalLink,
  ArrowRight,
  DollarSign,
  PieChart,
  Boxes,
  Scale,
  Sparkles,
  Download,
  Tag,
  ShoppingCart,
  Bell,
  Star,
  Clock,
  BarChart3,
  Snowflake,
  Flame,
  Calendar,
} from "lucide-react";
import {
  AbandonedCartRecord,
  Coupon,
  Order,
  Product,
  ProductReview,
} from "@/types";
import { PushDashboardData } from "@/app/actions/notifications";
import { formatCOP } from "@/lib/utils";

interface AdminDashboardViewProps {
  initialOrders: Order[];
  initialProducts: Product[];
  initialCoupons?: Coupon[];
  initialAbandonedCarts?: AbandonedCartRecord[];
  initialReviews?: ProductReview[];
  initialPushData?: PushDashboardData;
}

type PeriodOption = "todo" | "30d" | "7d" | "hoy" | "custom";
type TabOption =
  | "resumen"
  | "rentabilidad"
  | "pedidos"
  | "envios"
  | "inventario"
  | "crecimiento";

const CONFIRMED_STATUSES = new Set([
  "confirmado",
  "enviado",
  "entregado",
  "ajuste_anterior",
]);

function DeltaBadge({
  current,
  previous,
  show,
}: {
  current: number;
  previous: number;
  show: boolean;
}) {
  if (!show) return null;
  if (previous <= 0 && current <= 0) return null;
  if (previous <= 0 && current > 0) {
    return (
      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-700">
        <TrendingUp className="w-3 h-3" /> Nuevo
      </span>
    );
  }
  const pct = ((current - previous) / previous) * 100;
  const positive = pct >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
        positive
          ? "bg-emerald-100 text-emerald-700"
          : "bg-rose-100 text-rose-700"
      }`}
    >
      {positive ? (
        <TrendingUp className="w-3 h-3" />
      ) : (
        <TrendingDown className="w-3 h-3" />
      )}
      {positive ? "+" : ""}
      {pct.toFixed(0)}%
    </span>
  );
}

export function AdminDashboardView({
  initialOrders,
  initialProducts,
  initialCoupons = [],
  initialAbandonedCarts = [],
  initialReviews = [],
  initialPushData,
}: AdminDashboardViewProps) {
  const [period, setPeriod] = useState<PeriodOption>("30d");
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date(Date.now() - 30 * 86400000);
    return d.toISOString().split("T")[0];
  });
  const [customEnd, setCustomEnd] = useState<string>(() =>
    new Date().toISOString().split("T")[0]
  );
  const [activeTab, setActiveTab] = useState<TabOption>("resumen");
  const [profitSubTab, setProfitSubTab] = useState<
    "estrella" | "congelado" | "catalogo"
  >("estrella");
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  // Date window bounds
  const dateBounds = useMemo(() => {
    const now = new Date();
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);

    if (period === "todo") {
      return { start: null as Date | null, end: null as Date | null, prevStart: null as Date | null, prevEnd: null as Date | null };
    }

    if (period === "hoy") {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      const prevStart = new Date(start.getTime() - 86400000);
      const prevEnd = new Date(start.getTime() - 1);
      return { start, end: endOfToday, prevStart, prevEnd };
    }

    if (period === "7d" || period === "30d") {
      const days = period === "7d" ? 7 : 30;
      const start = new Date(now.getTime() - days * 86400000);
      start.setHours(0, 0, 0, 0);
      const prevStart = new Date(start.getTime() - days * 86400000);
      const prevEnd = new Date(start.getTime() - 1);
      return { start, end: endOfToday, prevStart, prevEnd };
    }

    // custom
    const start = customStart ? new Date(`${customStart}T00:00:00`) : null;
    const end = customEnd ? new Date(`${customEnd}T23:59:59.999`) : null;
    if (start && end && end >= start) {
      const spanMs = end.getTime() - start.getTime() + 1;
      const prevEnd = new Date(start.getTime() - 1);
      const prevStart = new Date(prevEnd.getTime() - spanMs + 1);
      return { start, end, prevStart, prevEnd };
    }
    return { start, end, prevStart: null, prevEnd: null };
  }, [period, customStart, customEnd]);

  const filteredOrders = useMemo(() => {
    const { start, end } = dateBounds;
    if (!start && !end) return initialOrders;
    return initialOrders.filter((o) => {
      const t = new Date(o.created_at).getTime();
      if (start && t < start.getTime()) return false;
      if (end && t > end.getTime()) return false;
      return true;
    });
  }, [initialOrders, dateBounds]);

  const previousPeriodOrders = useMemo(() => {
    const { prevStart, prevEnd } = dateBounds;
    if (!prevStart || !prevEnd) return [];
    return initialOrders.filter((o) => {
      const t = new Date(o.created_at).getTime();
      return t >= prevStart.getTime() && t <= prevEnd.getTime();
    });
  }, [initialOrders, dateBounds]);

  // Product maps
  const productMap = useMemo(
    () => new Map(initialProducts.map((p) => [p.id, p])),
    [initialProducts]
  );

  const productCostMap = useMemo(() => {
    return new Map(
      initialProducts.map((p) => [
        p.id,
        p.cost && p.cost > 0 ? p.cost : Math.round(p.price * 0.5),
      ])
    );
  }, [initialProducts]);

  const missingCostProducts = useMemo(
    () => initialProducts.filter((p) => !p.cost || p.cost <= 0),
    [initialProducts]
  );

  // Helper to compute COGS & Profit for an order list
  const summarizeOrders = useMemo(() => {
    return (ordersList: Order[]) => {
      const pending = ordersList.filter((o) => o.status === "pendiente");
      const confirmed = ordersList.filter((o) =>
        CONFIRMED_STATUSES.has(o.status)
      );
      const cancelled = ordersList.filter((o) => o.status === "cancelado");

      const rawSubtotal = confirmed.reduce((s, o) => s + o.subtotal, 0);
      const totalDiscounts = confirmed.reduce(
        (s, o) => s + Math.max(0, Number(o.discount_amount) || 0),
        0
      );
      const netProductSales = Math.max(0, rawSubtotal - totalDiscounts);
      const totalRevenueWithShipping = confirmed.reduce((s, o) => s + o.total, 0);
      const pendingAmount = pending.reduce((s, o) => s + o.total, 0);
      const cancelledAmount = cancelled.reduce((s, o) => s + o.total, 0);

      let cogs = 0;
      for (const order of confirmed) {
        if (order.order_items && order.order_items.length > 0) {
          for (const item of order.order_items) {
            const unitCost =
              item.product_id && productCostMap.has(item.product_id)
                ? productCostMap.get(item.product_id)!
                : Math.round(item.unit_price * 0.5);
            cogs += unitCost * item.quantity;
          }
        } else {
          cogs += Math.round(order.subtotal * 0.5);
        }
      }

      const netProfit = Math.max(0, netProductSales - cogs);
      const netMarginPct =
        netProductSales > 0 ? (netProfit / netProductSales) * 100 : 0;
      const roiPct = cogs > 0 ? (netProfit / cogs) * 100 : 0;
      const avgTicket =
        confirmed.length > 0 ? netProductSales / confirmed.length : 0;

      return {
        totalCount: ordersList.length,
        pending,
        confirmed,
        cancelled,
        rawSubtotal,
        totalDiscounts,
        netProductSales,
        totalRevenueWithShipping,
        pendingAmount,
        cancelledAmount,
        cogs,
        netProfit,
        netMarginPct,
        roiPct,
        avgTicket,
        confirmationRate:
          ordersList.length > 0
            ? (confirmed.length / ordersList.length) * 100
            : 0,
        cancellationRate:
          ordersList.length > 0
            ? (cancelled.length / ordersList.length) * 100
            : 0,
      };
    };
  }, [productCostMap]);

  const currentStats = useMemo(
    () => summarizeOrders(filteredOrders),
    [filteredOrders, summarizeOrders]
  );
  const prevStats = useMemo(
    () => summarizeOrders(previousPeriodOrders),
    [previousPeriodOrders, summarizeOrders]
  );
  const hasComparison = period !== "todo" && dateBounds.prevStart !== null;

  // Time-series Chart Data (Daily for <= 45 days or Monthly for longer/all)
  const chartSeries = useMemo(() => {
    const confirmed = currentStats.confirmed;
    if (confirmed.length === 0) return [];

    const useMonthly =
      period === "todo" ||
      (period === "custom" &&
        dateBounds.start &&
        dateBounds.end &&
        dateBounds.end.getTime() - dateBounds.start.getTime() >
          60 * 86400000);

    const buckets = new Map<
      string,
      { label: string; sales: number; profit: number; orders: number; sortKey: number }
    >();

    // Pre-fill empty days when 7d or 30d so chart looks continuous
    if (period === "7d" || period === "30d") {
      const days = period === "7d" ? 7 : 30;
      const now = new Date();
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 86400000);
        const key = d.toISOString().split("T")[0];
        const label = d.toLocaleDateString("es-CO", {
          day: "2-digit",
          month: "short",
        });
        buckets.set(key, {
          label,
          sales: 0,
          profit: 0,
          orders: 0,
          sortKey: d.getTime(),
        });
      }
    }

    for (const o of confirmed) {
      const d = new Date(o.created_at);
      const key = useMonthly
        ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
        : o.created_at.split("T")[0];

      const label = useMonthly
        ? d.toLocaleDateString("es-CO", { month: "short", year: "2-digit" })
        : d.toLocaleDateString("es-CO", { day: "2-digit", month: "short" });

      let orderCogs = 0;
      if (o.order_items && o.order_items.length > 0) {
        for (const it of o.order_items) {
          const uc =
            it.product_id && productCostMap.has(it.product_id)
              ? productCostMap.get(it.product_id)!
              : Math.round(it.unit_price * 0.5);
          orderCogs += uc * it.quantity;
        }
      } else {
        orderCogs = Math.round(o.subtotal * 0.5);
      }

      const orderNetSales = Math.max(
        0,
        o.subtotal - (Number(o.discount_amount) || 0)
      );
      const orderProfit = Math.max(0, orderNetSales - orderCogs);

      const existing = buckets.get(key) || {
        label,
        sales: 0,
        profit: 0,
        orders: 0,
        sortKey: d.getTime(),
      };
      existing.sales += orderNetSales;
      existing.profit += orderProfit;
      existing.orders += 1;
      buckets.set(key, existing);
    }

    return Array.from(buckets.values()).sort((a, b) => a.sortKey - b.sortKey);
  }, [currentStats.confirmed, period, dateBounds, productCostMap]);

  const maxChartSales = useMemo(
    () => Math.max(1, ...chartSeries.map((b) => b.sales)),
    [chartSeries]
  );

  // Top Selling Products (Star) & Frozen Stock (Congelado)
  const productSalesPerformance = useMemo(() => {
    const perfMap = new Map<
      string,
      {
        productId: string;
        name: string;
        category: string;
        unitsSold: number;
        revenue: number;
        costTotal: number;
        profit: number;
        currentStock: number;
      }
    >();

    for (const o of currentStats.confirmed) {
      for (const it of o.order_items || []) {
        const key = it.product_id || it.product_name;
        const catalogProd = it.product_id
          ? productMap.get(it.product_id)
          : undefined;
        const unitCost =
          it.product_id && productCostMap.has(it.product_id)
            ? productCostMap.get(it.product_id)!
            : Math.round(it.unit_price * 0.5);

        const existing = perfMap.get(key) || {
          productId: key,
          name: catalogProd?.name || it.product_name,
          category: catalogProd?.category_name || "General",
          unitsSold: 0,
          revenue: 0,
          costTotal: 0,
          profit: 0,
          currentStock: catalogProd?.stock ?? 0,
        };

        const itemRev = it.unit_price * it.quantity;
        const itemCost = unitCost * it.quantity;
        existing.unitsSold += it.quantity;
        existing.revenue += itemRev;
        existing.costTotal += itemCost;
        existing.profit += Math.max(0, itemRev - itemCost);
        perfMap.set(key, existing);
      }
    }

    const starProducts = Array.from(perfMap.values()).sort(
      (a, b) => b.unitsSold - a.unitsSold || b.profit - a.profit
    );

    const soldIds = new Set(perfMap.keys());
    const frozenProducts = initialProducts
      .filter((p) => p.stock > 0 && !soldIds.has(p.id) && !soldIds.has(p.name))
      .map((p) => {
        const unitCost =
          p.cost && p.cost > 0 ? p.cost : Math.round(p.price * 0.5);
        return {
          id: p.id,
          name: p.name,
          category: p.category_name || "General",
          stock: p.stock,
          unitCost,
          price: p.price,
          capitalFrozen: unitCost * p.stock,
          retailPotential: p.price * p.stock,
        };
      })
      .sort((a, b) => b.capitalFrozen - a.capitalFrozen);

    return { starProducts, frozenProducts };
  }, [currentStats.confirmed, initialProducts, productMap, productCostMap]);

  // Category Breakdown
  const categoryBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { category: string; units: number; revenue: number; profit: number }
    >();
    for (const item of productSalesPerformance.starProducts) {
      const cat = item.category || "Sin categoría";
      const cur = map.get(cat) || {
        category: cat,
        units: 0,
        revenue: 0,
        profit: 0,
      };
      cur.units += item.unitsSold;
      cur.revenue += item.revenue;
      cur.profit += item.profit;
      map.set(cat, cur);
    }
    const list = Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
    const maxRev = Math.max(1, ...list.map((c) => c.revenue));
    return { list, maxRev };
  }, [productSalesPerformance.starProducts]);

  // Peak Days & Hours
  const peakActivity = useMemo(() => {
    const dayLabels = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
    const dayCounts = [0, 0, 0, 0, 0, 0, 0];
    const hourSlots = [
      { label: "Madrugada (00-06h)", count: 0 },
      { label: "Mañana (06-12h)", count: 0 },
      { label: "Tarde (12-18h)", count: 0 },
      { label: "Noche (18-24h)", count: 0 },
    ];

    for (const o of filteredOrders) {
      const d = new Date(o.created_at);
      if (isNaN(d.getTime())) continue;
      dayCounts[d.getDay()] += 1;
      const h = d.getHours();
      if (h < 6) hourSlots[0].count += 1;
      else if (h < 12) hourSlots[1].count += 1;
      else if (h < 18) hourSlots[2].count += 1;
      else hourSlots[3].count += 1;
    }

    const maxDay = Math.max(1, ...dayCounts);
    const maxSlot = Math.max(1, ...hourSlots.map((s) => s.count));

    return {
      days: dayLabels.map((label, idx) => ({
        label,
        count: dayCounts[idx],
        pct: Math.round((dayCounts[idx] / maxDay) * 100),
      })),
      slots: hourSlots.map((s) => ({
        ...s,
        pct: Math.round((s.count / maxSlot) * 100),
      })),
    };
  }, [filteredOrders]);

  // Inventory Valuation
  const totalProducts = initialProducts.length;
  const totalStockUnits = initialProducts.reduce(
    (sum, p) => sum + Math.max(0, p.stock),
    0
  );
  const lowStockProducts = initialProducts.filter(
    (p) => p.stock > 0 && p.stock <= p.low_stock_threshold
  );
  const outOfStockProducts = initialProducts.filter((p) => p.stock <= 0);

  const inventoryInvestment = useMemo(
    () =>
      initialProducts.reduce((sum, p) => {
        const unitCost =
          p.cost && p.cost > 0 ? p.cost : Math.round(p.price * 0.5);
        return sum + unitCost * Math.max(0, p.stock);
      }, 0),
    [initialProducts]
  );

  const inventoryRetailValue = useMemo(
    () =>
      initialProducts.reduce(
        (sum, p) => sum + p.price * Math.max(0, p.stock),
        0
      ),
    [initialProducts]
  );

  const inventoryProjectedProfit = Math.max(
    0,
    inventoryRetailValue - inventoryInvestment
  );
  const inventoryProjectedMargin =
    inventoryRetailValue > 0
      ? (inventoryProjectedProfit / inventoryRetailValue) * 100
      : 0;

  // Shipping Statistics
  const totalShippingCharged = currentStats.confirmed.reduce(
    (sum, o) => sum + o.shipping_cost,
    0
  );
  const avgShippingCost =
    currentStats.confirmed.length > 0
      ? totalShippingCharged / currentStats.confirmed.length
      : 0;

  const deliveryMethodStats = useMemo(() => {
    let domicilio = 0;
    let recogida = 0;
    for (const o of currentStats.confirmed) {
      if (o.delivery_method === "recoger") recogida++;
      else domicilio++;
    }
    const total = currentStats.confirmed.length || 1;
    return {
      domicilio,
      recogida,
      domicilioPct: Math.round((domicilio / total) * 100),
      recogidaPct: Math.round((recogida / total) * 100),
    };
  }, [currentStats.confirmed]);

  const topCities = useMemo(() => {
    const map: Record<string, { count: number; revenue: number }> = {};
    for (const o of currentStats.confirmed) {
      const c = (o.city || "Sin especificar").trim();
      if (!map[c]) map[c] = { count: 0, revenue: 0 };
      map[c].count += 1;
      map[c].revenue += o.total;
    }
    const total = currentStats.confirmed.length || 1;
    return Object.entries(map)
      .map(([city, info]) => ({
        city,
        count: info.count,
        revenue: info.revenue,
        pct: Math.round((info.count / total) * 100),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [currentStats.confirmed]);

  // Growth & Channels Metrics
  const growthMetrics = useMemo(() => {
    const pendingCarts = initialAbandonedCarts.filter((c) => !c.recovered);
    const recoveredCarts = initialAbandonedCarts.filter((c) => c.recovered);
    const pendingCartsValue = pendingCarts.reduce((s, c) => s + c.subtotal, 0);
    const recoveredCartsValue = recoveredCarts.reduce(
      (s, c) => s + c.subtotal,
      0
    );

    const activeCoupons = initialCoupons.filter((c) => c.is_active).length;
    const totalCouponUses = initialCoupons.reduce(
      (s, c) => s + (Number(c.used_count) || 0),
      0
    );

    const approvedReviews = initialReviews.filter((r) => r.is_approved);
    const avgReviewRating =
      approvedReviews.length > 0
        ? approvedReviews.reduce((s, r) => s + r.rating, 0) /
          approvedReviews.length
        : 5.0;
    const photoReviewsCount = initialReviews.filter(
      (r) => r.photo_urls && r.photo_urls.length > 0
    ).length;

    return {
      pendingCartsCount: pendingCarts.length,
      recoveredCartsCount: recoveredCarts.length,
      pendingCartsValue,
      recoveredCartsValue,
      activeCoupons,
      totalCouponUses,
      avgReviewRating,
      totalReviews: initialReviews.length,
      photoReviewsCount,
    };
  }, [initialAbandonedCarts, initialCoupons, initialReviews]);

  // Export CSV Sales & Accounting Report
  const handleExportReportCSV = () => {
    const headers = [
      "Codigo",
      "Fecha",
      "Estado",
      "Cliente",
      "Ciudad",
      "MetodoEntrega",
      "SubtotalProductos",
      "Cupon",
      "DescuentoCupon",
      "Flete",
      "TotalFacturado",
      "CostoEstimadoCOGS",
      "GananciaNetaEstimada",
    ];
    const rows = filteredOrders.map((o) => {
      let cogs = 0;
      for (const it of o.order_items || []) {
        const uc =
          it.product_id && productCostMap.has(it.product_id)
            ? productCostMap.get(it.product_id)!
            : Math.round(it.unit_price * 0.5);
        cogs += uc * it.quantity;
      }
      const discount = Number(o.discount_amount) || 0;
      const netSales = Math.max(0, o.subtotal - discount);
      const netProfit = CONFIRMED_STATUSES.has(o.status)
        ? Math.max(0, netSales - cogs)
        : 0;
      const esc = (v: unknown) =>
        `"${String(v ?? "").replace(/"/g, '""')}"`;

      return [
        esc(o.code),
        esc(new Date(o.created_at).toLocaleDateString("es-CO")),
        esc(o.status),
        esc(o.customer_name),
        esc(o.city),
        esc(o.delivery_method),
        o.subtotal,
        esc(o.coupon_code || ""),
        discount,
        o.shipping_cost,
        o.total,
        cogs,
        netProfit,
      ].join(",");
    });

    const csv = "\uFEFF" + [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reporte_ventas_alyshop_${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 bg-white p-6 rounded-3xl border border-[#F0E8F2] shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[#6D4BB8] font-bold text-xs uppercase tracking-wider mb-1">
              <Sparkles className="w-3.5 h-3.5 text-[#F472A8]" />
              <span>Panel Ejecutivo Alyshop</span>
              <span>•</span>
              <span className="text-[#7A7590] font-normal">
                {new Date().toLocaleDateString("es-CO", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#2E2A3B] tracking-tight">
              Analíticas, Rentabilidad y Canales
            </h1>
            <p className="text-xs sm:text-sm text-[#7A7590] mt-0.5">
              Tendencias reales, productos estrella, descuentos, logística y salud financiera.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Period Selector */}
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#FAF5FB] rounded-2xl border border-[#F0E8F2]">
              {(
                [
                  { id: "todo", label: "Histórico" },
                  { id: "30d", label: "30 días" },
                  { id: "7d", label: "7 días" },
                  { id: "hoy", label: "Hoy" },
                  { id: "custom", label: "Fechas" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPeriod(item.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    period === item.id
                      ? "bg-[#6D4BB8] text-white shadow-xs"
                      : "text-[#7A7590] hover:text-[#2E2A3B] hover:bg-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportReportCSV}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EEEAFB] hover:bg-[#E1D8F7] text-[#6D4BB8] text-xs font-extrabold transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>

        {/* Custom Date Range Picker */}
        {period === "custom" && (
          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-[#F0E8F2] text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#6D4BB8]">
              <Calendar className="w-3.5 h-3.5" />
              Rango personalizado:
            </span>
            <label className="flex items-center gap-1.5 text-[#7A7590] font-semibold">
              Desde
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-[#E6DCEB] bg-[#FAF5FB] text-[#2E2A3B] font-semibold focus:outline-none focus:border-[#6D4BB8]"
              />
            </label>
            <label className="flex items-center gap-1.5 text-[#7A7590] font-semibold">
              Hasta
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-[#E6DCEB] bg-[#FAF5FB] text-[#2E2A3B] font-semibold focus:outline-none focus:border-[#6D4BB8]"
              />
            </label>
          </div>
        )}
      </div>

      {/* Missing real cost warning banner */}
      {missingCostProducts.length > 0 && (
        <div className="bg-amber-50/90 border border-amber-200 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Tienes <strong>{missingCostProducts.length} productos</strong> sin costo de compra real (se estima el 50% por defecto). Complétalos para ver tu ganancia exacta.
            </span>
          </div>
          <Link
            href="/admin/inventario?filter=sin_costo"
            className="font-extrabold text-amber-800 hover:underline inline-flex items-center gap-1 shrink-0"
          >
            <span>Completar costos ahora</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Main KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Ganancia Neta Real */}
        <div className="bg-gradient-to-br from-[#6D4BB8] to-[#5837A3] text-white p-5 rounded-3xl shadow-md space-y-2">
          <div className="flex items-center justify-between text-white/80">
            <span className="text-xs font-extrabold uppercase tracking-wider">
              Ganancia Neta Real
            </span>
            <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center">
              <DollarSign className="w-4 h-4 text-[#F472A8]" />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-2xl sm:text-3xl font-black truncate">
              {formatCOP(currentStats.netProfit)}
            </div>
            <DeltaBadge
              current={currentStats.netProfit}
              previous={prevStats.netProfit}
              show={hasComparison}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-white/90 pt-1 border-t border-white/10 font-medium">
            <span>Margen neto real:</span>
            <strong className="text-[#F472A8] font-bold">
              {currentStats.netMarginPct.toFixed(1)}%
            </strong>
          </div>
        </div>

        {/* Ventas Netas */}
        <div className="bg-white p-5 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-2">
          <div className="flex items-center justify-between text-[#7A7590]">
            <span className="text-xs font-bold uppercase tracking-wider">
              Ventas Productos
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-xl sm:text-2xl font-black text-[#2E2A3B] truncate">
              {formatCOP(currentStats.netProductSales)}
            </div>
            <DeltaBadge
              current={currentStats.netProductSales}
              previous={prevStats.netProductSales}
              show={hasComparison}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#7A7590]">
            <span>{currentStats.confirmed.length} compras efectivas</span>
            <span className="font-bold text-emerald-600">
              {currentStats.confirmationRate.toFixed(0)}% éxito
            </span>
          </div>
        </div>

        {/* Inversión COGS */}
        <div className="bg-white p-5 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-2">
          <div className="flex items-center justify-between text-[#7A7590]">
            <span className="text-xs font-bold uppercase tracking-wider">
              Inversión Mercancía
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-black text-[#2E2A3B] truncate">
            {formatCOP(currentStats.cogs)}
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#7A7590]">
            <span>Retorno (ROI):</span>
            <strong className="font-bold text-[#6D4BB8]">
              {currentStats.roiPct.toFixed(0)}% ROI
            </strong>
          </div>
        </div>

        {/* Cancelaciones & Ticket */}
        <div className="bg-white p-5 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-2">
          <div className="flex items-center justify-between text-[#7A7590]">
            <span className="text-xs font-bold uppercase tracking-wider">
              Cancelaciones
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <XCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-black text-rose-600">
            {currentStats.cancelled.length}{" "}
            <span className="text-xs font-semibold text-[#7A7590]">
              ({currentStats.cancellationRate.toFixed(1)}%)
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#7A7590]">
            <span>Monto no concretado:</span>
            <span className="font-bold text-rose-500">
              {formatCOP(currentStats.cancelledAmount)}
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-[#F0E8F2] pb-3 overflow-x-auto text-xs font-bold">
        {[
          { id: "resumen", label: "Resumen y Tendencias", icon: BarChart3 },
          { id: "rentabilidad", label: "Estrella vs Congelado", icon: Flame },
          { id: "crecimiento", label: "Crecimiento y Canales", icon: Sparkles },
          { id: "pedidos", label: "Pedidos y Cancelaciones", icon: ShoppingBag },
          { id: "envios", label: "Logística y Envíos", icon: Truck },
          { id: "inventario", label: "Salud del Inventario", icon: Boxes },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as TabOption)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl whitespace-nowrap transition-all cursor-pointer ${
                activeTab === tab.id
                  ? "bg-[#6D4BB8] text-white shadow-xs"
                  : "bg-white text-[#7A7590] hover:text-[#2E2A3B] hover:bg-[#FAF5FB] border border-[#F0E8F2]"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: RESUMEN GENERAL + GRÁFICAS */}
      {activeTab === "resumen" && (
        <div className="space-y-6">
          {/* Interactive Bar Chart: Sales vs Profit Over Time */}
          <div className="bg-white p-6 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-extrabold text-base text-[#2E2A3B]">
                  Evolución de Ventas y Ganancia Neta
                </h3>
                <p className="text-xs text-[#7A7590]">
                  Pasa el cursor sobre cada barra para ver el detalle exacto del día o mes.
                </p>
              </div>
              <div className="flex items-center gap-4 text-[11px] font-bold text-[#7A7590]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#DDD2F7]" />
                  Ventas Netas
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#6D4BB8]" />
                  Ganancia Neta
                </span>
              </div>
            </div>

            {chartSeries.length > 0 ? (
              <div className="relative pt-8">
                {hoveredBarIdx !== null && chartSeries[hoveredBarIdx] && (
                  <div className="mb-3 px-3.5 py-2 rounded-2xl bg-[#2E2A3B] text-white text-xs flex flex-wrap items-center justify-between gap-3">
                    <span className="font-extrabold text-[#F472A8]">
                      {chartSeries[hoveredBarIdx].label}
                    </span>
                    <span>
                      Ventas:{" "}
                      <strong>{formatCOP(chartSeries[hoveredBarIdx].sales)}</strong>
                    </span>
                    <span>
                      Ganancia:{" "}
                      <strong>{formatCOP(chartSeries[hoveredBarIdx].profit)}</strong>
                    </span>
                    <span>
                      Pedidos:{" "}
                      <strong>{chartSeries[hoveredBarIdx].orders}</strong>
                    </span>
                  </div>
                )}

                <div className="flex items-end gap-1 sm:gap-2 h-48 border-b border-[#F0E8F2] pb-2 overflow-x-auto">
                  {chartSeries.map((bucket, idx) => {
                    const salesH = Math.max(
                      bucket.sales > 0 ? 6 : 2,
                      Math.round((bucket.sales / maxChartSales) * 100)
                    );
                    const profitH = Math.max(
                      bucket.profit > 0 ? 4 : 0,
                      Math.round((bucket.profit / maxChartSales) * 100)
                    );
                    return (
                      <div
                        key={`${bucket.label}-${idx}`}
                        onMouseEnter={() => setHoveredBarIdx(idx)}
                        onMouseLeave={() => setHoveredBarIdx(null)}
                        className="flex-1 min-w-[20px] h-full flex flex-col items-center justify-end gap-1 group cursor-pointer"
                      >
                        <div className="w-full max-w-[34px] h-full flex items-end justify-center relative">
                          <div
                            style={{ height: `${salesH}%` }}
                            className="w-full rounded-t-lg bg-[#DDD2F7] group-hover:bg-[#C9B6F4] transition-all relative overflow-hidden flex items-end"
                          >
                            <div
                              style={{
                                height: `${
                                  salesH > 0
                                    ? Math.min(100, Math.round((profitH / salesH) * 100))
                                    : 0
                                }%`,
                              }}
                              className="w-full bg-[#6D4BB8] group-hover:bg-[#5837A3] transition-all rounded-t-md"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between text-[10px] text-[#7A7590] font-semibold pt-2">
                  <span>{chartSeries[0]?.label}</span>
                  {chartSeries.length > 2 && (
                    <span>
                      {chartSeries[Math.floor(chartSeries.length / 2)]?.label}
                    </span>
                  )}
                  <span>{chartSeries[chartSeries.length - 1]?.label}</span>
                </div>
              </div>
            ) : (
              <div className="py-10 text-center text-xs text-[#7A7590]">
                Aún no hay pedidos confirmados en el período seleccionado para graficar.
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Financial Breakdown */}
            <div className="bg-white p-6 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-5 lg:col-span-2">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-base text-[#2E2A3B]">
                    Desglose Financiero: Inversión vs Cupones vs Ganancia
                  </h3>
                  <p className="text-xs text-[#7A7590]">
                    Incluye costo de mercancía vendida y descuentos aplicados por cupones.
                  </p>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#EEEAFB] text-[#6D4BB8]">
                  Margen {currentStats.netMarginPct.toFixed(1)}%
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold text-[#7A7590]">
                  <span>Inversión COGS: {formatCOP(currentStats.cogs)}</span>
                  <span className="text-[#6D4BB8]">
                    Ganancia Neta: {formatCOP(currentStats.netProfit)}
                  </span>
                </div>
                <div className="h-4 w-full bg-[#FAF5FB] rounded-full overflow-hidden flex border border-[#F0E8F2]">
                  <div
                    style={{
                      width: `${
                        currentStats.netProductSales > 0
                          ? (currentStats.cogs / currentStats.netProductSales) * 100
                          : 50
                      }%`,
                    }}
                    className="bg-amber-400 h-full transition-all duration-500"
                  />
                  <div
                    style={{
                      width: `${
                        currentStats.netProductSales > 0
                          ? (currentStats.netProfit / currentStats.netProductSales) * 100
                          : 50
                      }%`,
                    }}
                    className="bg-[#6D4BB8] h-full transition-all duration-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#F0E8F2]">
                <div className="p-3 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2] space-y-1">
                  <span className="text-[11px] text-[#7A7590] font-semibold">
                    Total Facturado
                  </span>
                  <p className="font-extrabold text-sm text-[#2E2A3B]">
                    {formatCOP(currentStats.totalRevenueWithShipping)}
                  </p>
                  <span className="text-[10px] text-[#7A7590] block">
                    Incluye fletes
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2] space-y-1">
                  <span className="text-[11px] text-[#7A7590] font-semibold">
                    Ticket Promedio
                  </span>
                  <p className="font-extrabold text-sm text-[#2E2A3B]">
                    {formatCOP(currentStats.avgTicket)}
                  </p>
                  <span className="text-[10px] text-[#7A7590] block">
                    Por pedido efectivo
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2] space-y-1">
                  <span className="text-[11px] text-[#7A7590] font-semibold">
                    Cupones Aplicados
                  </span>
                  <p className="font-extrabold text-sm text-rose-600">
                    -{formatCOP(currentStats.totalDiscounts)}
                  </p>
                  <span className="text-[10px] text-[#7A7590] block">
                    Descuentos otorgados
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2] space-y-1">
                  <span className="text-[11px] text-[#7A7590] font-semibold">
                    Por Confirmar
                  </span>
                  <p className="font-extrabold text-sm text-amber-600">
                    {formatCOP(currentStats.pendingAmount)}
                  </p>
                  <span className="text-[10px] text-amber-700 block">
                    {currentStats.pending.length} pedidos
                  </span>
                </div>
              </div>
            </div>

            {/* Inventory Valuation */}
            <div className="bg-white p-6 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-base text-[#2E2A3B]">
                  Valor de tu Inventario
                </h3>
                <Boxes className="w-5 h-5 text-[#6D4BB8]" />
              </div>

              <div className="space-y-3 pt-1">
                <div className="p-3 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2] flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-[#7A7590] font-semibold block">
                      Inversión en Bodega
                    </span>
                    <span className="text-xs text-[#7A7590]">(Costo total stock)</span>
                  </div>
                  <span className="text-base font-extrabold text-[#2E2A3B]">
                    {formatCOP(inventoryInvestment)}
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2] flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-[#7A7590] font-semibold block">
                      Valor Venta Total
                    </span>
                    <span className="text-xs text-[#7A7590]">(Si vendes todo)</span>
                  </div>
                  <span className="text-base font-extrabold text-emerald-700">
                    {formatCOP(inventoryRetailValue)}
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#EEEAFB] border border-[#E0D4F0] flex items-center justify-between text-[#6D4BB8]">
                  <div>
                    <span className="text-xs font-bold block">
                      Ganancia Proyectada
                    </span>
                    <span className="text-[11px] opacity-80">Margen potencial</span>
                  </div>
                  <div className="text-right">
                    <span className="text-base font-black block">
                      {formatCOP(inventoryProjectedProfit)}
                    </span>
                    <span className="text-[11px] font-bold text-[#F472A8]">
                      +{inventoryProjectedMargin.toFixed(0)}% margen
                    </span>
                  </div>
                </div>
              </div>

              <Link
                href="/admin/inventario"
                className="w-full py-2.5 rounded-xl border border-[#F0E8F2] hover:bg-[#FAF5FB] text-xs font-bold text-[#6D4BB8] flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Ver Kárdex Inteligente</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Category Performance + Peak Hours/Days */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-base text-[#2E2A3B] flex items-center gap-2">
                  <PieChart className="w-4 h-4 text-[#6D4BB8]" />
                  <span>Rendimiento por Categoría</span>
                </h3>
                <span className="text-[11px] text-[#7A7590] font-semibold">
                  Pedidos confirmados
                </span>
              </div>

              {categoryBreakdown.list.length > 0 ? (
                <div className="space-y-3">
                  {categoryBreakdown.list.slice(0, 6).map((cat) => {
                    const widthPct = Math.round(
                      (cat.revenue / categoryBreakdown.maxRev) * 100
                    );
                    const margin =
                      cat.revenue > 0 ? (cat.profit / cat.revenue) * 100 : 0;
                    return (
                      <div key={cat.category} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#2E2A3B]">
                            {cat.category}{" "}
                            <span className="text-[#7A7590] font-normal">
                              ({cat.units} un.)
                            </span>
                          </span>
                          <span className="font-extrabold text-[#6D4BB8]">
                            {formatCOP(cat.revenue)}{" "}
                            <span className="text-[10px] text-emerald-600">
                              • {margin.toFixed(0)}% margen
                            </span>
                          </span>
                        </div>
                        <div className="h-2.5 w-full bg-[#FAF5FB] rounded-full overflow-hidden border border-[#F0E8F2]">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className="h-full bg-gradient-to-r from-[#6D4BB8] to-[#F472A8] rounded-full"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#7A7590] py-6 text-center">
                  Sin datos de ventas por categoría en este rango.
                </p>
              )}
            </div>

            <div className="bg-white p-6 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-base text-[#2E2A3B] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#F472A8]" />
                  <span>Días y Franjas Pico de Compra</span>
                </h3>
                <span className="text-[11px] text-[#7A7590] font-semibold">
                  Ideal para pauta / push
                </span>
              </div>

              <div className="grid grid-cols-7 gap-2 items-end h-24 pt-2">
                {peakActivity.days.map((d) => (
                  <div
                    key={d.label}
                    className="flex flex-col items-center justify-end gap-1 h-full"
                  >
                    <span className="text-[10px] font-bold text-[#6D4BB8]">
                      {d.count}
                    </span>
                    <div className="w-full bg-[#FAF5FB] rounded-lg h-14 flex items-end overflow-hidden border border-[#F0E8F2]">
                      <div
                        style={{ height: `${Math.max(8, d.pct)}%` }}
                        className="w-full bg-[#6D4BB8] rounded-t-md"
                      />
                    </div>
                    <span className="text-[10px] font-bold text-[#7A7590]">
                      {d.label}
                    </span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F0E8F2]">
                {peakActivity.slots.map((slot) => (
                  <div
                    key={slot.label}
                    className="p-2.5 rounded-xl bg-[#FAF5FB] border border-[#F0E8F2] text-[11px]"
                  >
                    <div className="flex justify-between font-bold text-[#2E2A3B]">
                      <span>{slot.label}</span>
                      <span className="text-[#6D4BB8]">{slot.count}</span>
                    </div>
                    <div className="h-1.5 bg-white rounded-full mt-1.5 overflow-hidden">
                      <div
                        style={{ width: `${slot.pct}%` }}
                        className="h-full bg-[#F472A8] rounded-full"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTOS ESTRELLA VS CAPITAL CONGELADO */}
      {activeTab === "rentabilidad" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A7590]">
                1. Costo Mercancía (COGS)
              </span>
              <div className="text-xl font-black text-[#2E2A3B]">
                {formatCOP(currentStats.cogs)}
              </div>
            </div>
            <div className="bg-white p-5 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A7590]">
                2. Ventas Productos Brutas
              </span>
              <div className="text-xl font-black text-emerald-700">
                {formatCOP(currentStats.rawSubtotal)}
              </div>
            </div>
            <div className="bg-white p-5 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
                3. Descuentos Cupones
              </span>
              <div className="text-xl font-black text-rose-600">
                -{formatCOP(currentStats.totalDiscounts)}
              </div>
            </div>
            <div className="bg-[#FAF5FB] p-5 rounded-3xl border border-[#E0D4F0] shadow-xs space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6D4BB8]">
                4. Ganancia Neta Real
              </span>
              <div className="text-xl font-black text-[#6D4BB8]">
                {formatCOP(currentStats.netProfit)}
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setProfitSubTab("estrella")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                    profitSubTab === "estrella"
                      ? "bg-[#6D4BB8] text-white"
                      : "bg-[#FAF5FB] text-[#7A7590] hover:text-[#2E2A3B]"
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>
                    Top Estrella ({productSalesPerformance.starProducts.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setProfitSubTab("congelado")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                    profitSubTab === "congelado"
                      ? "bg-amber-600 text-white"
                      : "bg-[#FAF5FB] text-[#7A7590] hover:text-[#2E2A3B]"
                  }`}
                >
                  <Snowflake className="w-3.5 h-3.5" />
                  <span>
                    Capital Congelado ({productSalesPerformance.frozenProducts.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setProfitSubTab("catalogo")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                    profitSubTab === "catalogo"
                      ? "bg-[#2E2A3B] text-white"
                      : "bg-[#FAF5FB] text-[#7A7590] hover:text-[#2E2A3B]"
                  }`}
                >
                  <Boxes className="w-3.5 h-3.5" />
                  <span>Catálogo y Márgenes</span>
                </button>
              </div>
              <Link
                href="/admin/cupones"
                className="text-xs font-bold text-[#6D4BB8] hover:underline flex items-center gap-1"
              >
                <span>Crear Flash Deal o Cupón</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {profitSubTab === "estrella" && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#F0E8F2] text-[11px] font-bold uppercase text-[#7A7590]">
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Producto</th>
                      <th className="py-2.5 px-3">Categoría</th>
                      <th className="py-2.5 px-3 text-center">Vendidos</th>
                      <th className="py-2.5 px-3">Ingresos</th>
                      <th className="py-2.5 px-3">Ganancia Neta</th>
                      <th className="py-2.5 px-3 text-right">Stock Actual</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F7F2F9]">
                    {productSalesPerformance.starProducts
                      .slice(0, 15)
                      .map((p, idx) => (
                        <tr
                          key={p.productId}
                          className="hover:bg-[#FFFBF7]/80 transition-colors"
                        >
                          <td className="py-2.5 px-3 font-black text-[#6D4BB8]">
                            #{idx + 1}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-[#2E2A3B]">
                            {p.name}
                          </td>
                          <td className="py-2.5 px-3 text-[#7A7590]">
                            {p.category}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#EEEAFB] text-[#6D4BB8] font-extrabold">
                              {p.unitsSold} un.
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-[#2E2A3B]">
                            {formatCOP(p.revenue)}
                          </td>
                          <td className="py-2.5 px-3 font-extrabold text-emerald-700">
                            +{formatCOP(p.profit)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold">
                            <span
                              className={
                                p.currentStock <= 3
                                  ? "text-rose-600"
                                  : "text-[#2E2A3B]"
                              }
                            >
                              {p.currentStock} un.
                            </span>
                          </td>
                        </tr>
                      ))}
                    {productSalesPerformance.starProducts.length === 0 && (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-8 text-center text-[#7A7590]"
                        >
                          No hubo ventas confirmadas en este período.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {profitSubTab === "congelado" && (
              <div className="overflow-x-auto">
                <p className="text-xs text-[#7A7590] mb-3">
                  Productos con stock físico que llevan <strong>0 unidades vendidas</strong> en el período seleccionado. Considera activarlos en Flash Deals o liquidarlos con cupón.
                </p>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#F0E8F2] text-[11px] font-bold uppercase text-[#7A7590]">
                      <th className="py-2.5 px-3">Producto</th>
                      <th className="py-2.5 px-3">Categoría</th>
                      <th className="py-2.5 px-3 text-center">Stock Parado</th>
                      <th className="py-2.5 px-3">Capital Congelado (Costo)</th>
                      <th className="py-2.5 px-3 text-right">Potencial Venta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F7F2F9]">
                    {productSalesPerformance.frozenProducts
                      .slice(0, 20)
                      .map((p) => (
                        <tr
                          key={p.id}
                          className="hover:bg-amber-50/40 transition-colors"
                        >
                          <td className="py-2.5 px-3 font-bold text-[#2E2A3B]">
                            {p.name}
                          </td>
                          <td className="py-2.5 px-3 text-[#7A7590]">
                            {p.category}
                          </td>
                          <td className="py-2.5 px-3 text-center font-extrabold text-amber-700">
                            {p.stock} un.
                          </td>
                          <td className="py-2.5 px-3 font-extrabold text-rose-600">
                            {formatCOP(p.capitalFrozen)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-[#2E2A3B]">
                            {formatCOP(p.retailPotential)}
                          </td>
                        </tr>
                      ))}
                    {productSalesPerformance.frozenProducts.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-8 text-center text-emerald-700 font-bold"
                        >
                          ¡Excelente! Todo tu inventario con stock tuvo rotación en este período.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {profitSubTab === "catalogo" && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#F0E8F2] text-[11px] font-bold uppercase text-[#7A7590]">
                      <th className="py-2.5 px-3">Producto</th>
                      <th className="py-2.5 px-3">Costo Unitario</th>
                      <th className="py-2.5 px-3">Precio Venta</th>
                      <th className="py-2.5 px-3">Ganancia / Un.</th>
                      <th className="py-2.5 px-3 text-center">Margen</th>
                      <th className="py-2.5 px-3 text-right">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F7F2F9]">
                    {initialProducts.slice(0, 20).map((prod) => {
                      const hasRealCost = Boolean(prod.cost && prod.cost > 0);
                      const cost = hasRealCost
                        ? prod.cost!
                        : Math.round(prod.price * 0.5);
                      const unitProfit = Math.max(0, prod.price - cost);
                      const margin =
                        prod.price > 0 ? (unitProfit / prod.price) * 100 : 0;

                      return (
                        <tr
                          key={prod.id}
                          className="hover:bg-[#FFFBF7]/80 transition-colors"
                        >
                          <td className="py-2.5 px-3 font-bold text-[#2E2A3B]">
                            {prod.name}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={
                                hasRealCost
                                  ? "text-[#7A7590]"
                                  : "text-amber-700 font-bold"
                              }
                            >
                              {formatCOP(cost)}
                              {!hasRealCost && " (est.)"}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-[#2E2A3B]">
                            {formatCOP(prod.price)}
                          </td>
                          <td className="py-2.5 px-3 font-extrabold text-[#6D4BB8]">
                            +{formatCOP(unitProfit)}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EEEAFB] text-[#6D4BB8]">
                              {margin.toFixed(0)}%
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-[#2E2A3B]">
                            {prod.stock} un.
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CRECIMIENTO Y CANALES */}
      {activeTab === "crecimiento" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Cupones */}
          <div className="bg-white p-6 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#EEEAFB] text-[#6D4BB8] flex items-center justify-center">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-[#2E2A3B]">
                    Cupones Promocionales
                  </h3>
                  <p className="text-xs text-[#7A7590]">
                    {growthMetrics.activeCoupons} activos •{" "}
                    {growthMetrics.totalCouponUses} usos totales
                  </p>
                </div>
              </div>
              <Link
                href="/admin/cupones"
                className="text-xs font-bold text-[#6D4BB8] hover:underline"
              >
                Gestionar →
              </Link>
            </div>
            <div className="space-y-2">
              {initialCoupons.slice(0, 4).map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2] flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-black text-[#6D4BB8]">{c.code}</span>
                    <span className="text-[#7A7590] ml-2">
                      {c.discount_type === "percent"
                        ? `${c.discount_value}%`
                        : formatCOP(c.discount_value)}
                    </span>
                  </div>
                  <span className="font-bold text-[#2E2A3B]">
                    {c.used_count} usos
                  </span>
                </div>
              ))}
              {initialCoupons.length === 0 && (
                <p className="text-xs text-[#7A7590]">
                  Aún no hay cupones creados.
                </p>
              )}
            </div>
          </div>

          {/* Carritos Abandonados */}
          <div className="bg-white p-6 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <ShoppingCart className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-[#2E2A3B]">
                    Carritos Abandonados
                  </h3>
                  <p className="text-xs text-[#7A7590]">
                    Recuperación automática y manual
                  </p>
                </div>
              </div>
              <Link
                href="/admin/carritos"
                className="text-xs font-bold text-[#6D4BB8] hover:underline"
              >
                Abrir →
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200">
                <span className="text-[#7A7590] block">Por recuperar</span>
                <strong className="text-lg font-black text-amber-700 block">
                  {growthMetrics.pendingCartsCount} carritos
                </strong>
                <span className="font-bold text-amber-900">
                  {formatCOP(growthMetrics.pendingCartsValue)}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                <span className="text-[#7A7590] block">Recuperados</span>
                <strong className="text-lg font-black text-emerald-700 block">
                  {growthMetrics.recoveredCartsCount} carritos
                </strong>
                <span className="font-bold text-emerald-900">
                  {formatCOP(growthMetrics.recoveredCartsValue)}
                </span>
              </div>
            </div>
          </div>

          {/* Notificaciones Push */}
          <div className="bg-white p-6 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-pink-50 text-[#F472A8] flex items-center justify-center">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-[#2E2A3B]">
                    App Móvil y Notificaciones Push
                  </h3>
                  <p className="text-xs text-[#7A7590]">
                    Firebase FCM activo:{" "}
                    {initialPushData?.configured ? "Sí" : "No"}
                  </p>
                </div>
              </div>
              <Link
                href="/admin/notificaciones"
                className="text-xs font-bold text-[#6D4BB8] hover:underline"
              >
                Enviar Push →
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2]">
                <span className="text-[#7A7590] block">Dispositivos activos</span>
                <strong className="text-xl font-black text-[#6D4BB8]">
                  {initialPushData?.activeDevicesCount ?? 0}
                </strong>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2]">
                <span className="text-[#7A7590] block">Campañas enviadas</span>
                <strong className="text-xl font-black text-[#2E2A3B]">
                  {initialPushData?.campaigns.length ?? 0}
                </strong>
              </div>
            </div>
          </div>

          {/* Reseñas Verificadas */}
          <div className="bg-white p-6 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center">
                  <Star className="w-5 h-5 fill-amber-400" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-[#2E2A3B]">
                    Reseñas y Fotos Verificadas
                  </h3>
                  <p className="text-xs text-[#7A7590]">
                    Promedio general: {growthMetrics.avgReviewRating.toFixed(1)}{" "}
                    ★
                  </p>
                </div>
              </div>
              <Link
                href="/admin/resenas"
                className="text-xs font-bold text-[#6D4BB8] hover:underline"
              >
                Moderar →
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2]">
                <span className="text-[#7A7590] block">Total reseñas</span>
                <strong className="text-xl font-black text-[#2E2A3B]">
                  {growthMetrics.totalReviews}
                </strong>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2]">
                <span className="text-[#7A7590] block">Con fotos reales</span>
                <strong className="text-xl font-black text-[#6D4BB8]">
                  {growthMetrics.photoReviewsCount}
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PEDIDOS Y CANCELACIONES */}
      {activeTab === "pedidos" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A7590]">
                Total Registrados
              </span>
              <p className="text-2xl font-black text-[#2E2A3B]">
                {currentStats.totalCount}
              </p>
            </div>
            <div className="bg-white p-5 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                Compras Confirmadas
              </span>
              <p className="text-2xl font-black text-emerald-700">
                {currentStats.confirmed.length}
              </p>
            </div>
            <div className="bg-white p-5 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
                Pendientes
              </span>
              <p className="text-2xl font-black text-amber-600">
                {currentStats.pending.length}
              </p>
            </div>
            <div className="bg-white p-5 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
                Cancelados
              </span>
              <p className="text-2xl font-black text-rose-600">
                {currentStats.cancelled.length}
              </p>
            </div>
          </div>

          <div className="bg-rose-50/50 border border-rose-100 p-6 rounded-3xl space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-base text-rose-950">
                  Análisis de Cancelaciones ({currentStats.cancellationRate.toFixed(1)}%)
                </h3>
                <p className="text-xs text-rose-800">
                  {currentStats.cancelled.length} pedidos cancelados equivalentes a{" "}
                  {formatCOP(currentStats.cancelledAmount)} no concretados.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: LOGÍSTICA Y ENVÍOS */}
      {activeTab === "envios" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-4">
            <h3 className="font-extrabold text-base text-[#2E2A3B]">
              Modalidad de Despacho
            </h3>

            <div className="space-y-4 pt-2">
              <div className="p-4 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#2E2A3B] flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-[#6D4BB8]" />
                    Envío a Domicilio
                  </span>
                  <span className="font-extrabold text-[#6D4BB8]">
                    {deliveryMethodStats.domicilio} ({deliveryMethodStats.domicilioPct}%)
                  </span>
                </div>
                <div className="w-full bg-white h-2.5 rounded-full overflow-hidden border border-[#F0E8F2]">
                  <div
                    style={{ width: `${deliveryMethodStats.domicilioPct}%` }}
                    className="h-full bg-[#6D4BB8] rounded-full"
                  />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#2E2A3B] flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-[#F472A8]" />
                    Recoger en Punto
                  </span>
                  <span className="font-extrabold text-[#F472A8]">
                    {deliveryMethodStats.recogida} ({deliveryMethodStats.recogidaPct}%)
                  </span>
                </div>
                <div className="w-full bg-white h-2.5 rounded-full overflow-hidden border border-[#F0E8F2]">
                  <div
                    style={{ width: `${deliveryMethodStats.recogidaPct}%` }}
                    className="h-full bg-[#F472A8] rounded-full"
                  />
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#EEEAFB] text-xs text-[#6D4BB8] space-y-1">
              <span className="font-bold block">Total Recaudado en Fletes:</span>
              <p className="text-lg font-black">
                {formatCOP(totalShippingCharged)}
              </p>
              <span className="text-[11px] opacity-80">
                Promedio de flete: {formatCOP(avgShippingCost)} por pedido
              </span>
            </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-4 lg:col-span-2">
            <h3 className="font-extrabold text-base text-[#2E2A3B]">
              Ciudades Principales de Destino
            </h3>

            <div className="space-y-3 pt-2">
              {topCities.length > 0 ? (
                topCities.map((item, idx) => (
                  <div
                    key={item.city}
                    className="p-3.5 rounded-2xl bg-[#FAF5FB] border border-[#F0E8F2] flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#6D4BB8] text-white font-black text-xs flex items-center justify-center">
                        #{idx + 1}
                      </span>
                      <span className="font-extrabold text-[#2E2A3B]">
                        {item.city}
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-bold text-[#2E2A3B]">
                        {formatCOP(item.revenue)}
                      </span>
                      <span className="text-[#7A7590]">{item.count} ped.</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#EEEAFB] text-[#6D4BB8] font-bold">
                        {item.pct}%
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-[#7A7590] text-xs">
                  No hay pedidos con ciudad registrada en este período.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: SALUD DEL INVENTARIO */}
      {activeTab === "inventario" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white p-5 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A7590]">
                Referencias
              </span>
              <p className="text-2xl font-black text-[#2E2A3B]">{totalProducts}</p>
            </div>
            <div className="bg-white p-5 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6D4BB8]">
                Unidades Físicas
              </span>
              <p className="text-2xl font-black text-[#6D4BB8]">
                {totalStockUnits}
              </p>
            </div>
            <div className="bg-white p-5 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
                Stock Bajo
              </span>
              <p className="text-2xl font-black text-amber-600">
                {lowStockProducts.length}
              </p>
            </div>
            <div className="bg-white p-5 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
                Agotados
              </span>
              <p className="text-2xl font-black text-rose-600">
                {outOfStockProducts.length}
              </p>
            </div>
            <div className="bg-white p-5 rounded-3xl border border-[#F0E8F2] shadow-xs space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                Sin Costo Real
              </span>
              <p className="text-2xl font-black text-amber-700">
                {missingCostProducts.length}
              </p>
            </div>
          </div>

          <div className="p-6 bg-white rounded-3xl border border-[#F0E8F2] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-extrabold text-base text-[#2E2A3B]">
                Kárdex Inteligente, Conteo Físico y Proveedores
              </h3>
              <p className="text-xs text-[#7A7590]">
                Calcula días restantes de stock, separa unidades comprometidas y registra reposiciones.
              </p>
            </div>
            <Link
              href="/admin/inventario"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6D4BB8] hover:bg-[#5837A3] text-white text-xs font-bold transition-all shadow-xs self-start sm:self-auto"
            >
              <Boxes className="w-4 h-4" />
              <span>Abrir Módulo de Inventario</span>
            </Link>
          </div>
        </div>
      )}

      {/* Recent Orders Section */}
      <div className="bg-white rounded-3xl border border-[#F0E8F2] shadow-xs overflow-hidden">
        <div className="p-5 border-b border-[#F0E8F2] flex items-center justify-between">
          <div>
            <h2 className="font-black text-base text-[#2E2A3B]">
              Últimos Pedidos en el Período
            </h2>
            <p className="text-xs text-[#7A7590]">
              Mostrando los más recientes ({filteredOrders.length} en total)
            </p>
          </div>
          <Link
            href="/admin/pedidos"
            className="text-xs font-bold text-[#6D4BB8] hover:underline flex items-center gap-1"
          >
            <span>Ver todos</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="divide-y divide-[#F7F2F9]">
          {filteredOrders.slice(0, 5).map((order) => {
            const statusStyles: Record<string, string> = {
              pendiente: "bg-amber-50 text-amber-800 border-amber-200",
              confirmado: "bg-blue-50 text-blue-800 border-blue-200",
              enviado: "bg-purple-50 text-purple-800 border-purple-200",
              entregado: "bg-emerald-50 text-emerald-800 border-emerald-200",
              cancelado: "bg-rose-50 text-rose-800 border-rose-200",
              ajuste_anterior: "bg-slate-50 text-slate-700 border-slate-200",
            };

            return (
              <div
                key={order.id}
                className="p-4 hover:bg-[#FFFBF7]/60 transition-colors flex items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-[#6D4BB8] bg-[#EEEAFB] px-2.5 py-0.5 rounded-lg">
                      {order.code}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border capitalize ${
                        statusStyles[order.status] || "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>
                  <p className="font-bold text-[#2E2A3B] truncate">
                    {order.customer_name}{" "}
                    <span className="text-[#7A7590] font-normal">
                      • {order.city}
                    </span>
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <p className="font-black text-sm text-[#2E2A3B]">
                    {formatCOP(order.total)}
                  </p>
                  <Link
                    href={`/pedido/${order.code}?token=${order.public_token}`}
                    target="_blank"
                    className="text-[11px] text-[#F472A8] font-bold hover:underline inline-flex items-center gap-1"
                  >
                    <span>Factura</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            );
          })}

          {filteredOrders.length === 0 && (
            <div className="p-8 text-center text-[#7A7590] text-xs">
              No hay pedidos en el período seleccionado.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
