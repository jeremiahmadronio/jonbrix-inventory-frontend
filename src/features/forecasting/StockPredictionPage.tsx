import { useCallback, useEffect, useMemo, useState } from "react";
import { addDays, format } from "date-fns";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Package,
  Search,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import {
  KpiCard,
  KpiRowSkeleton,
  Skeleton,
  TablePagination,
  TableSkeleton,
  type TableSkeletonColumn,
} from "../../components/ui";
import {
  forecastingApi,
  getCachedStockPrediction,
  type StockHorizonPrediction,
  type StockPredictionResponse,
} from "../../config/api/forecasting.api";
import { supplierApi, type SupplierItem } from "../../config/api/supplier.api";
import { usePermissions } from "../../hooks/usePermissions";
import { useTheme } from "../../hooks/useTheme";
import {
  CreateOrderModal,
  type CreateOrderInitialDraft,
} from "../orders/components/CreateOrderModal";

type UrgencyFilter = "All" | "High" | "Medium" | "Low";

const HORIZON_SKELETON_COLUMNS: TableSkeletonColumn[] = [
  { header: "SKU", widthClass: "w-28" },
  { header: "Product", widthClass: "w-40" },
  { header: "Supplier", widthClass: "w-28" },
  { header: "Stock", align: "right", widthClass: "w-20" },
  { header: "Urgency", align: "center", widthClass: "w-20" },
  { header: "Suggested Order", align: "right", widthClass: "w-24" },
];

function urgencyBadgeClass(urgency: "High" | "Medium" | "Low"): string {
  if (urgency === "High") {
    return "border-red-200/80 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-400";
  }
  if (urgency === "Medium") {
    return "border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-400";
  }
  return "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-400";
}

interface RunwayBarDatum {
  name: string;
  fullName: string;
  days: number;
  stock: number;
  demand30d: number;
}

function RunwayTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: RunwayBarDatum }>;
}) {
  if (!active || !payload?.length || !payload[0]?.payload) return null;
  const pt = payload[0].payload;
  return (
    <div className="min-w-[185px] rounded-xl border border-border bg-card p-3 text-xs shadow-lg">
      <p className="mb-1.5 border-b border-border pb-1.5 font-semibold text-foreground">
        {pt.fullName}
      </p>
      <div className="space-y-1">
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Days Left</span>
          <span className="font-mono font-semibold text-foreground tabular-nums">
            {pt.days.toFixed(1)}d
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Current Stock</span>
          <span className="font-mono text-foreground tabular-nums">
            {pt.stock}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">30d Demand</span>
          <span className="font-mono text-foreground tabular-nums">
            {pt.demand30d.toFixed(1)}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function StockPredictionPage() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const { can } = usePermissions();
  const canCreateOrder = can("orders", "create");

  const [data, setData] = useState<StockPredictionResponse | null>(() =>
    getCachedStockPrediction(),
  );
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [loading, setLoading] = useState(
    () => getCachedStockPrediction() === null,
  );
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Native Orders CreateOrderModal draft state
  const [orderDraft, setOrderDraft] = useState<CreateOrderInitialDraft | null>(
    null,
  );

  const loadPrediction = useCallback(async (useCache = true) => {
    setLoading(true);
    setError(null);
    try {
      const res = await forecastingApi.getStockPrediction(useCache);
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load stock prediction.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Show the last data immediately on return, then refresh in the background.
    const cached = getCachedStockPrediction();
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);
    (async () => {
      try {
        const [res, supRes] = await Promise.all([
          forecastingApi.getStockPrediction(true),
          supplierApi.getOptions().catch(() => null),
        ]);
        if (!cancelled) {
          setData(res);
          if (supRes?.data) setSuppliers(supRes.data);
        }
      } catch (err) {
        if (!cancelled && !cached) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load stock prediction.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await forecastingApi.retrainModels();
      if (res.ok) {
        toast.success("Stock predictions updated with the latest data.");
        await loadPrediction(true);
      } else {
        toast.error(res.message || "Unable to refresh predictions.");
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to refresh predictions.",
      );
    } finally {
      setRefreshing(false);
    }
  };

  const openQuickOrder = async (item: StockHorizonPrediction) => {
    if (suppliers.length === 0) {
      try {
        const supRes = await supplierApi.getOptions();
        if (supRes.data) setSuppliers(supRes.data);
      } catch {
        // Fallback: modal opens and lets user see empty state
      }
    }
    setOrderDraft({
      supplierId: item.supplier_id,
      productId: item.product_id,
      quantity: Math.max(1, item.recommended_order || item.reorder_level),
      unitPrice: item.unit_price || 0,
      purchaseUnit: "PCS",
      conversionRate: 1,
      expectedDelivery: format(addDays(new Date(), 3), "yyyy-MM-dd"),
      notes: "Created from Stock Prediction recommendation",
    });
  };

  const stats = data?.risk_stats;

  const totalAtRiskCount = useMemo(
    () =>
      (data?.risk_analysis ?? []).filter((p) => p.days_to_stockout !== null)
        .length,
    [data],
  );

  const runwayChartData = useMemo<RunwayBarDatum[]>(() => {
    const list = data?.risk_analysis ?? [];
    return list
      .filter((p) => p.days_to_stockout !== null)
      .slice()
      .sort((a, b) => (a.days_to_stockout ?? 999) - (b.days_to_stockout ?? 999))
      .slice(0, 6)
      .map((p) => ({
        name:
          p.product_name.length > 18
            ? `${p.product_name.slice(0, 17)}…`
            : p.product_name,
        fullName: p.product_name,
        days: Number((p.days_to_stockout ?? 0).toFixed(1)),
        stock: p.current_stock,
        demand30d: p.predicted_demand_30d,
      }));
  }, [data]);

  const filteredItems = useMemo(() => {
    const list = data?.horizon_predictions ?? [];
    const q = search.trim().toLowerCase();
    const urgencyRank: Record<string, number> = { High: 0, Medium: 1, Low: 2 };

    return list
      .filter((item) => {
        if (urgencyFilter !== "All" && item.urgency !== urgencyFilter) {
          return false;
        }
        if (q) {
          const hay =
            `${item.product_name} ${item.sku} ${item.supplier_name}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const diff =
          (urgencyRank[a.urgency] ?? 9) - (urgencyRank[b.urgency] ?? 9);
        if (diff !== 0) return diff;
        return b.recommended_order - a.recommended_order;
      });
  }, [data, search, urgencyFilter]);

  const paginatedItems = useMemo(() => {
    const totalPages = Math.max(
      1,
      Math.ceil(filteredItems.length / itemsPerPage),
    );
    const safePage = Math.min(currentPage, totalPages);
    const startIdx = (safePage - 1) * itemsPerPage;
    return filteredItems.slice(startIdx, startIdx + itemsPerPage);
  }, [filteredItems, currentPage, itemsPerPage]);

  const criticalItems = useMemo(
    () => (data?.critical_items ?? []).slice(0, 6),
    [data],
  );

  const barFill = isDark ? "#3b82f6" : "#2563eb";
  const gridStroke = isDark ? "#27272a" : "#e4e4e7";
  const axisTickColor = isDark ? "#a1a1aa" : "#71717a";

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Stock Prediction
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Stockout risk analysis, projected inventory runway, and restock
            recommendations
          </p>
        </div>

        <button
          type="button"
          disabled={refreshing || loading}
          onClick={() => void handleRefresh()}
          className="inline-flex h-9 cursor-pointer items-center justify-center self-start rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 sm:self-auto"
        >
          {refreshing ? "Updating..." : "Refresh Prediction"}
        </button>
      </div>

      {/* Error State */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/80 p-4 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1">
            <p className="font-semibold">Unable to load stock prediction</p>
            <p className="mt-0.5 opacity-90">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadPrediction(true)}
            className="cursor-pointer rounded-md border border-red-300 px-2.5 py-1 font-semibold hover:bg-red-100 dark:border-red-800 dark:hover:bg-red-900/40"
          >
            Retry
          </button>
        </div>
      )}

      {/* Native Jonbrix Interactive KPI Row (click to filter table, monochrome icons) */}
      {loading ? (
        <KpiRowSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="High Risk"
            value={stats?.high_risk ?? 0}
            subtitle="Out of stock or under 7 days"
            icon={<AlertTriangle className="h-4 w-4" />}
            tone={(stats?.high_risk ?? 0) > 0 ? "danger" : "default"}
            active={urgencyFilter === "High"}
            onClick={() => {
              setUrgencyFilter((prev) => (prev === "High" ? "All" : "High"));
              setCurrentPage(1);
            }}
          />
          <KpiCard
            label="Medium Risk"
            value={stats?.medium_risk ?? 0}
            subtitle="Low stock or 7–14 days left"
            icon={<Package className="h-4 w-4" />}
            tone={(stats?.medium_risk ?? 0) > 0 ? "warning" : "default"}
            active={urgencyFilter === "Medium"}
            onClick={() => {
              setUrgencyFilter((prev) =>
                prev === "Medium" ? "All" : "Medium",
              );
              setCurrentPage(1);
            }}
          />
          <KpiCard
            label="Healthy Stock"
            value={stats?.low_risk ?? 0}
            subtitle="Covered for 14+ days"
            icon={<CheckCircle2 className="h-4 w-4" />}
            tone="success"
            active={urgencyFilter === "Low"}
            onClick={() => {
              setUrgencyFilter((prev) => (prev === "Low" ? "All" : "Low"));
              setCurrentPage(1);
            }}
          />
          <KpiCard
            label="Avg. Stock Runway"
            value={
              stats?.avg_days_to_stockout !== null &&
              stats?.avg_days_to_stockout !== undefined
                ? `${stats.avg_days_to_stockout.toFixed(1)}d`
                : "N/A"
            }
            subtitle="Weighted days on hand"
            icon={<Clock className="h-4 w-4" />}
          />
        </div>
      )}

      {/* 2-Column Visual Insights */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Lowest Stock Runway Bar Chart */}
        <section className="rounded-xl border border-border bg-card p-5 lg:col-span-7">
          <div className="flex items-start justify-between gap-2 border-b border-border pb-3.5">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Lowest Stock Runway (Top 6)
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Most urgent products projected to run out soonest (days
                remaining)
              </p>
            </div>
            {totalAtRiskCount > 6 && (
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                Showing 6 of {totalAtRiskCount}
              </span>
            )}
          </div>

          <div className="mt-4 h-[260px] w-full">
            {loading ? (
              <Skeleton className="h-full w-full rounded-lg" />
            ) : runwayChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                No active products with sales history yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={runwayChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 8, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke={gridStroke}
                  />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => `${v}d`}
                    tick={{ fontSize: 11, fill: axisTickColor }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    tick={{ fontSize: 11, fill: axisTickColor }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip content={<RunwayTooltip />} />
                  <Bar
                    dataKey="days"
                    fill={barFill}
                    radius={[0, 6, 6, 0]}
                    maxBarSize={20}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Right: Critical Restock Watchlist */}
        <section className="rounded-xl border border-border bg-card p-5 lg:col-span-5">
          <div className="border-b border-border pb-3.5">
            <h2 className="text-sm font-semibold text-foreground">
              Critical Restock Watchlist
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Priority products that need immediate replenishment
            </p>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-lg" />
              ))}
            </div>
          ) : criticalItems.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              No critical stockout risks detected.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-border/70">
              {criticalItems.map((item) => (
                <div
                  key={item.product_id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {item.product_name}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-red-600 dark:text-red-400 tabular-nums">
                      {item.days_to_stockout <= 0
                        ? "Out of stock"
                        : `${item.days_to_stockout.toFixed(1)} days remaining`}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
                    Order {item.recommended_order} pcs
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Restock Recommendations & Stock Horizon Table */}
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Restock Recommendations
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Current inventory levels, urgency status, and suggested restock
              quantities
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
              {(["All", "High", "Medium", "Low"] as UrgencyFilter[]).map(
                (level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => {
                      setUrgencyFilter(level);
                      setCurrentPage(1);
                    }}
                    className={`h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium transition-colors ${
                      urgencyFilter === level
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {level}
                  </button>
                ),
              )}
            </div>

            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search product, SKU, supplier..."
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-xs text-foreground outline-none transition-colors focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-zinc-600"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <TableSkeleton columns={HORIZON_SKELETON_COLUMNS} rows={5} />
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-border/70 md:hidden">
              {paginatedItems.length === 0 ? (
                <p className="py-10 px-4 text-center text-sm text-muted-foreground">
                  No matching products with sales history found.
                </p>
              ) : (
                paginatedItems.map((item) => (
                  <div key={item.product_id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground leading-snug">
                          {item.product_name}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground truncate">
                          <span className="font-mono tabular-nums">
                            {item.sku || "—"}
                          </span>
                          {item.supplier_name ? ` · ${item.supplier_name}` : ""}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${urgencyBadgeClass(
                          item.urgency,
                        )}`}
                      >
                        {item.urgency}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/60 text-xs">
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-muted-foreground">
                          Stock:{" "}
                          <strong className="font-medium text-foreground">
                            {item.current_stock}
                          </strong>
                        </span>
                        <span className="text-muted-foreground">
                          Order:{" "}
                          <strong className="font-semibold text-foreground">
                            {item.recommended_order > 0
                              ? `${item.recommended_order} pcs`
                              : "—"}
                          </strong>
                        </span>
                      </div>

                      {canCreateOrder && item.recommended_order > 0 && (
                        <button
                          type="button"
                          onClick={() => void openQuickOrder(item)}
                          title="Create Purchase Order"
                          aria-label={`Create Purchase Order for ${item.product_name}`}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3">SKU</th>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Supplier</th>
                  <th className="px-5 py-3 text-right">Stock</th>
                  <th className="px-5 py-3 text-center">Urgency</th>
                  <th className="px-5 py-3 text-right">Suggested Order</th>
                  {canCreateOrder && (
                    <th className="px-5 py-3 text-right">Action</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {paginatedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canCreateOrder ? 7 : 6}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      No matching products with sales history found.
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((item) => (
                    <tr
                      key={item.product_id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <td className="px-5 py-3.5 font-mono text-sm font-medium text-foreground tabular-nums">
                        {item.sku || "—"}
                      </td>
                      <td className="px-5 py-3.5 text-sm font-medium text-foreground">
                        {item.product_name}
                      </td>
                      <td className="px-5 py-3.5 text-sm text-muted-foreground">
                        {item.supplier_name}
                      </td>
                      <td className="px-5 py-3.5 text-right text-sm tabular-nums">
                        <span className="font-medium text-foreground">
                          {item.current_stock}
                        </span>
                        {item.incoming_stock > 0 && (
                          <span className="ml-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                            (+{item.incoming_stock})
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${urgencyBadgeClass(
                            item.urgency,
                          )}`}
                        >
                          {item.urgency}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right text-sm font-semibold text-foreground tabular-nums">
                        {item.recommended_order > 0
                          ? `${item.recommended_order} pcs`
                          : "—"}
                      </td>
                      {canCreateOrder && (
                        <td className="px-5 py-3.5 text-right">
                          {item.recommended_order > 0 ? (
                            <button
                              type="button"
                              onClick={() => void openQuickOrder(item)}
                              title="Create Purchase Order"
                              aria-label={`Create Purchase Order for ${item.product_name}`}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            >
                              <ArrowRight className="h-4 w-4" />
                            </button>
                          ) : (
                            <span className="text-sm text-muted-foreground">
                              —
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          </>
        )}

        <TablePagination
          itemCount={filteredItems.length}
          currentPage={currentPage}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={(size) => {
            setItemsPerPage(size);
            setCurrentPage(1);
          }}
        />
      </section>

      {/* Reuse the exact native CreateOrderModal from Orders */}
      {orderDraft && (
        <CreateOrderModal
          key={`${orderDraft.productId}-${orderDraft.supplierId ?? "none"}`}
          isOpen
          suppliers={suppliers}
          initialDraft={orderDraft}
          onClose={() => setOrderDraft(null)}
          onSuccess={() => {
            setOrderDraft(null);
            void loadPrediction(false);
          }}
        />
      )}
    </div>
  );
}
