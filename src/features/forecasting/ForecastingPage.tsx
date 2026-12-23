import { useCallback, useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import {
  AlertCircle,
  Banknote,
  Info,
  Package,
  Search,
  SlidersHorizontal,
  Target,
} from "lucide-react";
import { toast } from "sonner";
import RevenueForecastChart, {
  buildForecastChartData,
  formatPhp,
  type ForecastChartDatum,
  type ForecastChartMode,
} from "../../components/RevenueForecastChart";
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
  getCachedSalesForecast,
  type SalesForecastResponse,
} from "../../config/api/forecasting.api";
import { useTheme } from "../../hooks/useTheme";

type ViewDays = 30 | 90 | 180 | 365;
type ChartMode = ForecastChartMode;

const VIEW_DAY_OPTIONS: { value: ViewDays; label: string }[] = [
  { value: 30, label: "30D" },
  { value: 90, label: "90D" },
  { value: 180, label: "180D" },
  { value: 365, label: "1Y" },
];

const PRODUCT_SKELETON_COLUMNS: TableSkeletonColumn[] = [
  { header: "SKU", widthClass: "w-28" },
  { header: "Product", widthClass: "w-44" },
  { header: "Current Stock", align: "right", widthClass: "w-20" },
  { header: "30d Demand", align: "right", widthClass: "w-20" },
  { header: "Days Left", align: "right", widthClass: "w-20" },
  { header: "Confidence", align: "right", widthClass: "w-20" },
  { header: "Reorder By", align: "right", widthClass: "w-24" },
];

function formatShortDate(iso: string): string {
  try {
    return format(parseISO(iso), "MMM d");
  } catch {
    return iso;
  }
}

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "Not updated yet";
  try {
    return `Updated ${format(parseISO(iso), "MMM d, h:mm a")}`;
  } catch {
    return iso;
  }
}

export default function ForecastingPage() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [days, setDays] = useState<ViewDays>(90);
  const [chartMode, setChartMode] = useState<ChartMode>("combined");
  const [data, setData] = useState<SalesForecastResponse | null>(() =>
    getCachedSalesForecast(90),
  );
  const [loading, setLoading] = useState(
    () => getCachedSalesForecast(90) === null,
  );
  const [retraining, setRetraining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const fetchForecast = useCallback(async (viewDays: ViewDays) => {
    setLoading(true);
    setError(null);
    try {
      const res = await forecastingApi.getSalesForecast(viewDays, true);
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load sales forecast.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Show the last data immediately on return, then refresh in the background.
    const cached = getCachedSalesForecast(days);
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);
    (async () => {
      try {
        const res = await forecastingApi.getSalesForecast(days, true);
        if (!cancelled) setData(res);
      } catch (err) {
        if (!cancelled && !cached) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load sales forecast.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [days]);

  const handleRefresh = async () => {
    setRetraining(true);
    try {
      // Force a fresh compute: retrain rebuilds the server cache, then read it.
      const res = await forecastingApi.retrainModels();
      if (res.ok) {
        toast.success("Forecast updated with the latest sales data.");
        await fetchForecast(days);
      } else {
        toast.error(res.message || "Unable to refresh forecast.");
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to refresh forecast.",
      );
    } finally {
      setRetraining(false);
    }
  };

  const chartData = useMemo<ForecastChartDatum[]>(
    () => buildForecastChartData(data?.series, chartMode),
    [data, chartMode],
  );

  const firstFutureLabel = useMemo(() => {
    const firstFuture = chartData.find((pt) => pt.isFuture);
    return firstFuture?.label ?? null;
  }, [chartData]);

  const isProphet = data?.forecast_engine === "prophet";

  const reorderNeededCount = useMemo(() => {
    if (!data?.product_forecasts) return 0;
    return data.product_forecasts.filter((p) => Boolean(p.reorder_by)).length;
  }, [data]);

  const filteredProducts = useMemo(() => {
    const list = data?.product_forecasts ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.product_name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q),
    );
  }, [data, search]);

  const paginatedProducts = useMemo(() => {
    const totalPages = Math.max(
      1,
      Math.ceil(filteredProducts.length / itemsPerPage),
    );
    const safePage = Math.min(currentPage, totalPages);
    const startIdx = (safePage - 1) * itemsPerPage;
    return filteredProducts.slice(startIdx, startIdx + itemsPerPage);
  }, [filteredProducts, currentPage, itemsPerPage]);

  const trendSubtitle =
    data?.trend_direction === "up"
      ? "Upward trajectory"
      : data?.trend_direction === "down"
        ? "Downward trajectory"
        : "Stable trajectory";

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Sales Forecasting
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Projected 30-day revenue and product demand based on historical
            sales
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
            {VIEW_DAY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDays(opt.value)}
                className={`h-8 cursor-pointer rounded-md px-3 text-xs font-medium transition-colors ${
                  days === opt.value
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={retraining || loading}
            onClick={() => void handleRefresh()}
            className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            {retraining ? "Updating..." : "Refresh Forecast"}
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/80 p-4 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1">
            <p className="font-semibold">Unable to load forecast</p>
            <p className="mt-0.5 opacity-90">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void fetchForecast(days)}
            className="cursor-pointer rounded-md border border-red-300 px-2.5 py-1 font-semibold hover:bg-red-100 dark:border-red-800 dark:hover:bg-red-900/40"
          >
            Retry
          </button>
        </div>
      )}

      {/* Baseline Info Notice */}
      {!loading && data && !isProphet && (
        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <p>
            Using{" "}
            <span className="font-medium text-foreground">
              Baseline Average
            </span>{" "}
            while fewer than 30 days of sales are recorded.{" "}
            <span className="font-medium text-foreground">Prophet</span>{" "}
            activates automatically at 30+ days, and{" "}
            <span className="font-medium text-foreground">
              Forecast Accuracy
            </span>{" "}
            at 90+ days.
          </p>
        </div>
      )}

      {/* Native Jonbrix KPI Row */}
      {loading ? (
        <KpiRowSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Projected 30-Day Sales"
            value={formatPhp(data?.next_period_forecast)}
            subtitle={trendSubtitle}
            icon={<Banknote className="h-4 w-4" />}
          />
          <KpiCard
            label="Forecast Accuracy"
            value={
              data?.forecast_accuracy !== null &&
              data?.forecast_accuracy !== undefined
                ? `${data.forecast_accuracy.toFixed(1)}%`
                : "N/A"
            }
            subtitle={
              data?.forecast_accuracy !== null &&
              data?.forecast_accuracy !== undefined
                ? "Tested on last 30 days"
                : "Available at 90+ days"
            }
            icon={<Target className="h-4 w-4" />}
          />
          <KpiCard
            label="Forecasting Model"
            value={isProphet ? "Prophet" : "Baseline"}
            subtitle={formatTimestamp(data?.model_status?.last_trained_at)}
            icon={<SlidersHorizontal className="h-4 w-4" />}
          />
          <KpiCard
            label="Items to Reorder"
            value={reorderNeededCount}
            subtitle={`Of ${data?.product_forecasts?.length ?? 0} active products`}
            icon={<Package className="h-4 w-4" />}
            tone={reorderNeededCount > 0 ? "warning" : "default"}
          />
        </div>
      )}

      {/* Main Revenue Forecast Chart */}
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Revenue Forecast
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Completed daily revenue versus projected 30-day trajectory
            </p>
          </div>

          <div className="inline-flex self-start rounded-lg border border-border bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => setChartMode("combined")}
              className={`h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium transition-colors ${
                chartMode === "combined"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              History + 30d Forecast
            </button>
            <button
              type="button"
              onClick={() => setChartMode("future")}
              className={`h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium transition-colors ${
                chartMode === "future"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              30d Forecast Only
            </button>
          </div>
        </div>

        <div className="mt-5">
          {loading ? (
            <Skeleton className="h-[320px] w-full rounded-lg" />
          ) : chartData.length === 0 ? (
            <div className="flex h-[320px] items-center justify-center text-xs text-muted-foreground">
              No forecast data available yet.
            </div>
          ) : (
            <RevenueForecastChart
              data={chartData}
              isDark={isDark}
              chartMode={chartMode}
              firstFutureLabel={firstFutureLabel}
            />
          )}
        </div>
      </section>

      {/* Product Demand Forecast Table */}
      <section className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Product 30-Day Demand
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Active physical products ranked by projected 30-day unit demand
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search product or SKU..."
              className="h-9 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-xs text-foreground outline-none transition-colors focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-zinc-600"
            />
          </div>
        </div>

        {loading ? (
          <TableSkeleton columns={PRODUCT_SKELETON_COLUMNS} rows={5} />
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-border/70 md:hidden">
              {paginatedProducts.length === 0 ? (
                <p className="py-10 px-4 text-center text-xs text-muted-foreground">
                  No products with historical sales found yet.
                </p>
              ) : (
                paginatedProducts.map((item) => (
                  <div key={item.product_id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground leading-snug">
                          {item.product_name}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-muted-foreground tabular-nums">
                          {item.sku || "—"}
                        </p>
                      </div>
                      {item.reorder_by ? (
                        <span className="shrink-0 inline-flex items-center rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-400">
                          {formatShortDate(item.reorder_by)}
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs text-muted-foreground">
                          Sufficient
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-4 gap-2 rounded-lg bg-muted/30 p-2.5 text-center text-xs">
                      <div>
                        <p className="text-[10px] text-muted-foreground">Stock</p>
                        <p className="mt-0.5 font-medium tabular-nums text-foreground">
                          {item.current_stock}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">30d</p>
                        <p className="mt-0.5 font-semibold tabular-nums text-foreground">
                          {Math.round(item.predicted_demand_30d)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">Left</p>
                        <p
                          className={`mt-0.5 font-semibold tabular-nums ${
                            item.days_to_stockout !== null &&
                            item.days_to_stockout < 7
                              ? "text-red-600 dark:text-red-400"
                              : item.days_to_stockout !== null &&
                                  item.days_to_stockout < 14
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-foreground"
                          }`}
                        >
                          {item.days_to_stockout !== null
                            ? `${Math.round(item.days_to_stockout)}d`
                            : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">Conf.</p>
                        <p className="mt-0.5 tabular-nums text-muted-foreground">
                          {Math.round(item.confidence * 100)}%
                        </p>
                      </div>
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
                  <th className="px-5 py-3 text-right">Current Stock</th>
                  <th className="px-5 py-3 text-right">30d Demand</th>
                  <th className="px-5 py-3 text-right">Days Left</th>
                  <th className="px-5 py-3 text-right">Confidence</th>
                  <th className="px-5 py-3 text-right">Reorder By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {paginatedProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 text-center text-xs text-muted-foreground"
                    >
                      No products with historical sales found yet.
                    </td>
                  </tr>
                ) : (
                  paginatedProducts.map((item) => (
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
                      <td className="px-5 py-3.5 text-right text-sm text-foreground tabular-nums">
                        {item.current_stock}
                      </td>
                      <td className="px-5 py-3.5 text-right text-sm font-semibold text-foreground tabular-nums">
                        {Math.round(item.predicted_demand_30d)}
                      </td>
                      <td className="px-5 py-3.5 text-right text-sm tabular-nums">
                        {item.days_to_stockout !== null ? (
                          <span
                            className={
                              item.days_to_stockout < 7
                                ? "font-semibold text-red-600 dark:text-red-400"
                                : item.days_to_stockout < 14
                                  ? "font-semibold text-amber-600 dark:text-amber-400"
                                  : "text-foreground"
                            }
                          >
                            {Math.round(item.days_to_stockout)}d
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right text-sm text-muted-foreground tabular-nums">
                        {Math.round(item.confidence * 100)}%
                      </td>
                      <td className="px-5 py-3.5 text-right text-sm">
                        {item.reorder_by ? (
                          <span className="inline-flex items-center rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-400">
                            {formatShortDate(item.reorder_by)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            Sufficient
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          </>
        )}

        <TablePagination
          itemCount={filteredProducts.length}
          currentPage={currentPage}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={(size) => {
            setItemsPerPage(size);
            setCurrentPage(1);
          }}
        />
      </section>
    </div>
  );
}
