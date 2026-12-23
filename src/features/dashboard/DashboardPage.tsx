import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  ChevronRight,
  ClipboardList,
  Monitor,
  Package,
  ShoppingCart,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import RevenueForecastChart, {
  buildForecastChartData,
  type ForecastChartDatum,
} from "../../components/RevenueForecastChart";
import WelcomeBanner from "../../components/WelcomeBanner";
import { KpiCard, KpiRowSkeleton, Skeleton } from "../../components/ui";
import {
  dashboardApi,
  type DashboardOverview,
} from "../../config/api/dashboard.api";
import {
  forecastingApi,
  getCachedSalesForecast,
  type SalesForecastResponse,
} from "../../config/api/forecasting.api";
import { useAuth } from "../../hooks/useAuth";
import { usePermissions } from "../../hooks/usePermissions";
import { useTheme } from "../../hooks/useTheme";

type ForecastRange = "7d" | "semiannual" | "annual";

// Tab -> forecast range (days). Served from the same cache as the Forecasting page.
const RANGE_DAYS: Record<ForecastRange, number> = {
  "7d": 7,
  semiannual: 180,
  annual: 365,
};

// Number of future (predicted) points to keep per tab. The backend always
// returns 30 future points; the 7 DAYS tab trims them to the next 7 days.
const FUTURE_POINT_LIMIT: Record<ForecastRange, number> = {
  "7d": 7,
  semiannual: 30,
  annual: 30,
};

const EMPTY_OVERVIEW: DashboardOverview = {
  todaySalesRevenue: 0,
  todayTransactions: 0,
  totalRevenue: 0,
  totalProducts: 0,
  lowStockCount: 0,
  outOfStockCount: 0,
  pendingOrdersCount: 0,
  activeMechanicsCount: 0,
  dateRangeLabel: "",
  last15DaysSales: [],
  stockAlerts: [],
  recentActivities: [],
  topSellingProducts: [],
};

function formatCurrency(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatRelativeTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return date.toLocaleDateString("en-PH", { month: "short", day: "numeric" });
}

/**
 * Keep all historical points but cap the number of future (predicted) points.
 * Used by the 7 DAYS tab to show the next 7 forecast days only.
 */
function trimFuturePoints(
  points: ForecastChartDatum[],
  futureLimit: number,
): ForecastChartDatum[] {
  let futureSeen = 0;
  return points.filter((point) => {
    if (!point.isFuture) return true;
    futureSeen += 1;
    return futureSeen <= futureLimit;
  });
}

function DashboardPage() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const { theme } = useTheme();
  const canViewSalesSummary = can("dashboard", "sales-summary");
  const canViewSalesChart = can("dashboard", "sales-chart");
  const canViewStockAlerts = can("dashboard", "stock-alerts");
  const canViewRecentActivity = can("dashboard", "recent-activity");
  const canPos = can("pos");
  const canInventory = can("inventory");
  const canOrders = can("orders");
  const canSales = can("sales");
  const canAuditLog = can("audit-log");
  const hasAnyQuickAccess = canPos || canInventory || canOrders || canSales;
  const hasRightColumn =
    hasAnyQuickAccess || canViewStockAlerts || canViewRecentActivity;
  const isDark = theme === "dark";

  const [overview, setOverview] = useState<DashboardOverview>(EMPTY_OVERVIEW);
  const [loading, setLoading] = useState(true);

  const [forecastRange, setForecastRange] =
    useState<ForecastRange>("semiannual");
  const [forecastData, setForecastData] =
    useState<SalesForecastResponse | null>(() =>
      getCachedSalesForecast(RANGE_DAYS.semiannual),
    );
  const [chartLoading, setChartLoading] = useState(
    () => getCachedSalesForecast(RANGE_DAYS.semiannual) === null,
  );

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await dashboardApi.getOverview();
        if (!cancelled && res.data) {
          setOverview(res.data);
        }
      } catch {
        if (!cancelled) {
          toast.error("Failed to load dashboard overview.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!canViewSalesChart) return;
    const rangeDays = RANGE_DAYS[forecastRange];
    let cancelled = false;
    // Hydrate instantly from the shared cache, then revalidate in the background.
    const cached = getCachedSalesForecast(rangeDays);
    if (cached) {
      setForecastData(cached);
      setChartLoading(false);
    } else {
      setChartLoading(true);
    }
    (async () => {
      try {
        const res = await forecastingApi.getSalesForecast(rangeDays, true);
        if (!cancelled) setForecastData(res);
      } catch {
        if (!cancelled && !cached) {
          toast.error("Failed to load sales & forecast data.");
        }
      } finally {
        if (!cancelled) setChartLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [canViewSalesChart, forecastRange]);

  const chartData = useMemo<ForecastChartDatum[]>(() => {
    const built = buildForecastChartData(forecastData?.series, "combined");
    return trimFuturePoints(built, FUTURE_POINT_LIMIT[forecastRange]);
  }, [forecastData, forecastRange]);

  const firstFutureLabel = useMemo(() => {
    const firstFuture = chartData.find((point) => point.isFuture);
    return firstFuture?.label ?? null;
  }, [chartData]);

  const displayName = user?.fullName || user?.username || "Admin";
  const lowAndOutCount = overview.lowStockCount + overview.outOfStockCount;

  const handleRangeChange = (next: ForecastRange) => {
    if (next === forecastRange) return;
    setForecastRange(next);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT / MAIN COLUMN */}
        <div
          className={
            hasRightColumn
              ? "xl:col-span-8 space-y-6"
              : "xl:col-span-12 space-y-6"
          }
        >
          {/* Welcome Banner */}
          <WelcomeBanner name={displayName} />

          {/* Store Overview KPIs */}
          {canViewSalesSummary && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold tracking-tight text-foreground">
                  Store Overview
                </h2>
                {canSales && (
                  <Link
                    to="/sales"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:text-muted-foreground transition-colors"
                  >
                    <span>Full report</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>

              {loading ? (
                <KpiRowSkeleton count={4} />
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                  {/* Featured Monochrome Primary Card */}
                  <Link
                    to="/sales"
                    className="rounded-xl border border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 px-3.5 py-3.5 sm:px-5 sm:py-4 text-left text-white dark:text-zinc-900 shadow-xs transition-opacity hover:opacity-95"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-zinc-300 dark:text-zinc-600 truncate">
                        Today&apos;s Sales
                      </span>
                      <Banknote className="h-4 w-4 text-zinc-400 dark:text-zinc-500 shrink-0" />
                    </div>
                    <p className="mt-2 text-lg sm:text-2xl font-bold tracking-tight tabular-nums truncate">
                      {formatCurrency(overview.todaySalesRevenue)}
                    </p>
                    <p className="mt-1 text-xs text-zinc-300 dark:text-zinc-600 truncate">
                      {overview.todayTransactions} transaction
                      {overview.todayTransactions === 1 ? "" : "s"} today
                    </p>
                  </Link>

                  <Link to="/inventory">
                    <KpiCard
                      label="Tracked Products"
                      value={overview.totalProducts}
                      subtitle="Active physical stock"
                      icon={<Package className="h-4 w-4" />}
                      className="h-full"
                    />
                  </Link>

                  <Link to="/inventory">
                    <KpiCard
                      label="Stock Alerts"
                      value={lowAndOutCount}
                      subtitle={`${overview.outOfStockCount} out · ${overview.lowStockCount} low`}
                      icon={<AlertTriangle className="h-4 w-4" />}
                      tone={
                        overview.outOfStockCount > 0
                          ? "danger"
                          : overview.lowStockCount > 0
                            ? "warning"
                            : "default"
                      }
                      className="h-full"
                    />
                  </Link>

                  <Link to="/orders">
                    <KpiCard
                      label="Pending Orders"
                      value={overview.pendingOrdersCount}
                      subtitle="Awaiting delivery"
                      icon={<Truck className="h-4 w-4" />}
                      tone={
                        overview.pendingOrdersCount > 0 ? "warning" : "default"
                      }
                      className="h-full"
                    />
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Sales & Forecasting Chart */}
          {canViewSalesChart && (
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-base font-bold uppercase tracking-wide text-foreground">
                    Sales &amp; Forecasting
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Actual completed sales with projected revenue trend
                  </p>
                </div>

                <div className="inline-flex flex-wrap items-center rounded-lg border border-border bg-zinc-100/80 dark:bg-zinc-900 p-0.5 self-start sm:self-auto">
                  {(
                    [
                      { key: "7d", label: "7 DAYS" },
                      { key: "semiannual", label: "SEMIANNUAL" },
                      { key: "annual", label: "ANNUAL" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handleRangeChange(opt.key)}
                      className={`px-2.5 sm:px-3 py-1.5 rounded-md text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                        forecastRange === opt.key
                          ? "bg-white dark:bg-zinc-800 text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {chartLoading ? (
                <Skeleton className="h-72 w-full rounded-lg" />
              ) : chartData.length === 0 ? (
                <div className="flex h-72 items-center justify-center text-xs text-muted-foreground">
                  No sales data available yet.
                </div>
              ) : (
                <RevenueForecastChart
                  data={chartData}
                  isDark={isDark}
                  chartMode="combined"
                  firstFutureLabel={firstFutureLabel}
                  height={288}
                />
              )}
            </div>
          )}

          {/* Top Selling Products */}
          {(canViewSalesSummary || canViewSalesChart) && (
            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="flex flex-col gap-1 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-base font-semibold tracking-tight text-foreground">
                  Top Selling Products
                </h2>
                <Link
                  to="/products"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:text-muted-foreground transition-colors"
                >
                  <span>View products</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {/* Mobile Card List */}
              <div className="divide-y divide-border sm:hidden">
                {loading ? (
                  Array.from({ length: 4 }).map((_, idx) => (
                    <div key={idx} className="p-4">
                      <Skeleton className="h-12 w-full rounded-md" />
                    </div>
                  ))
                ) : overview.topSellingProducts.length === 0 ? (
                  <p className="px-4 py-10 text-center text-xs text-muted-foreground">
                    No product sales recorded yet.
                  </p>
                ) : (
                  overview.topSellingProducts.map((product) => (
                    <div key={product.productId} className="space-y-2 px-4 py-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 flex-1 text-sm font-medium leading-snug text-foreground line-clamp-2">
                          {product.productName}
                        </p>
                        <span
                          className={`shrink-0 inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            product.status === "Out of Stock"
                              ? "bg-red-50 dark:bg-red-950/50 border-red-200/80 dark:border-red-900/60 text-red-700 dark:text-red-400"
                              : product.status === "Low Stock"
                                ? "bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-900/60 text-amber-700 dark:text-amber-400"
                                : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-400"
                          }`}
                        >
                          {product.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="font-semibold tabular-nums text-foreground">
                          {formatCurrency(product.revenue)}
                        </span>
                        <span className="tabular-nums">
                          {product.unitsSold} sold · {product.currentStock} in stock
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Table */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[680px] text-left">
                  <thead className="border-b border-border bg-muted/40">
                    <tr className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <th className="px-5 py-3">Product Name</th>
                      <th className="px-5 py-3">Revenue</th>
                      <th className="px-5 py-3">Units Sold</th>
                      <th className="px-5 py-3">Current Stock</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {loading ? (
                      Array.from({ length: 4 }).map((_, idx) => (
                        <tr key={idx}>
                          <td colSpan={5} className="px-5 py-3">
                            <Skeleton className="h-6 w-full rounded-md" />
                          </td>
                        </tr>
                      ))
                    ) : overview.topSellingProducts.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-5 py-10 text-center text-xs text-muted-foreground"
                        >
                          No product sales recorded yet.
                        </td>
                      </tr>
                    ) : (
                      overview.topSellingProducts.map((product) => (
                        <tr key={product.productId} className="text-sm">
                          <td className="px-5 py-4 font-medium text-foreground">
                            <p
                              className="max-w-[260px] line-clamp-2 break-words"
                              title={product.productName}
                            >
                              {product.productName}
                            </p>
                          </td>
                          <td className="px-5 py-4 tabular-nums text-foreground">
                            {formatCurrency(product.revenue)}
                          </td>
                          <td className="px-5 py-4 tabular-nums text-muted-foreground">
                            {product.unitsSold}
                          </td>
                          <td className="px-5 py-4 tabular-nums text-muted-foreground">
                            {product.currentStock}
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                product.status === "Out of Stock"
                                  ? "bg-red-50 dark:bg-red-950/50 border-red-200/80 dark:border-red-900/60 text-red-700 dark:text-red-400"
                                  : product.status === "Low Stock"
                                    ? "bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-900/60 text-amber-700 dark:text-amber-400"
                                    : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-400"
                              }`}
                            >
                              {product.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR COLUMN */}
        {hasRightColumn && (
          <div className="xl:col-span-4 space-y-6">
            {/* Quick Access 2x2 Grid */}
            {hasAnyQuickAccess && (
              <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-3.5">
                <h2 className="text-base font-semibold tracking-tight text-foreground">
                  Quick Access
                </h2>

                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  {canPos && (
                    <Link
                      to="/pos"
                      className="rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 p-3.5 sm:p-4 text-white dark:text-zinc-900 transition-colors"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 dark:bg-zinc-900/10 mb-3">
                        <Monitor className="h-4 w-4" />
                      </div>
                      <p className="text-sm font-semibold">POS Terminal</p>
                      <p className="text-xs text-zinc-300 dark:text-zinc-600 mt-0.5">
                        Start new sale
                      </p>
                    </Link>
                  )}

                  {canInventory && (
                    <Link
                      to="/inventory"
                      className="rounded-xl border border-border bg-zinc-50/70 dark:bg-zinc-900/60 hover:border-zinc-400 dark:hover:border-zinc-600 p-3.5 sm:p-4 transition-colors"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white dark:bg-zinc-800 text-foreground mb-3">
                        <Package className="h-4 w-4" />
                      </div>
                      <p className="text-sm font-semibold text-foreground">
                        Inventory
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Manage stock
                      </p>
                    </Link>
                  )}

                  {canOrders && (
                    <Link
                      to="/orders"
                      className="rounded-xl border border-border bg-zinc-50/70 dark:bg-zinc-900/60 hover:border-zinc-400 dark:hover:border-zinc-600 p-3.5 sm:p-4 transition-colors"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white dark:bg-zinc-800 text-foreground mb-3">
                        <ClipboardList className="h-4 w-4" />
                      </div>
                      <p className="text-sm font-semibold text-foreground">
                        Orders
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Purchase &amp; returns
                      </p>
                    </Link>
                  )}

                  {canSales && (
                    <Link
                      to="/sales"
                      className="rounded-xl border border-border bg-zinc-50/70 dark:bg-zinc-900/60 hover:border-zinc-400 dark:hover:border-zinc-600 p-3.5 sm:p-4 transition-colors"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white dark:bg-zinc-800 text-foreground mb-3">
                        <ShoppingCart className="h-4 w-4" />
                      </div>
                      <p className="text-sm font-semibold text-foreground">
                        Sales
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Invoices &amp; shifts
                      </p>
                    </Link>
                  )}
                </div>
              </div>
            )}

            {/* Stock Alerts */}
            {canViewStockAlerts && (
              <div className="rounded-xl border border-border bg-card p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold tracking-tight text-foreground">
                    Stock Alerts
                  </h2>
                  {canInventory && (
                    <Link
                      to="/inventory"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
                      aria-label="View inventory"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  )}
                </div>

                {loading ? (
                  <div className="space-y-2.5">
                    <Skeleton className="h-11 w-full rounded-lg" />
                    <Skeleton className="h-11 w-full rounded-lg" />
                    <Skeleton className="h-11 w-full rounded-lg" />
                  </div>
                ) : overview.stockAlerts.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    All tracked products are well stocked.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {overview.stockAlerts.map((item) => {
                      const isOut = item.quantity <= 0;
                      return (
                        <div
                          key={item.inventoryId}
                          className="flex items-center justify-between gap-3 rounded-lg bg-muted/30 px-3 py-2.5 transition-colors hover:bg-muted/50"
                        >
                          <div className="min-w-0 space-y-1">
                            <p className="text-sm font-medium leading-5 text-foreground truncate">
                              {item.productName}
                            </p>
                            <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                              <span className="truncate">{item.sku}</span>
                              <span aria-hidden="true">·</span>
                              <span className="shrink-0">
                                <span className="font-medium tabular-nums text-foreground">
                                  {item.quantity}
                                </span>{" "}
                                units left
                              </span>
                            </p>
                          </div>
                          <span
                            className={`shrink-0 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                              isOut
                                ? "bg-red-50 dark:bg-red-950/50 border-red-200/80 dark:border-red-900/60 text-red-700 dark:text-red-400"
                                : "bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-900/60 text-amber-700 dark:text-amber-400"
                            }`}
                          >
                            {isOut && (
                              <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-red-500" />
                            )}
                            {item.status}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Recent Activity */}
            {canViewRecentActivity && (
              <div className="rounded-xl border border-border bg-card p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold tracking-tight text-foreground">
                    Recent Activity
                  </h2>
                  {canAuditLog && (
                    <Link
                      to="/audit-log"
                      className="text-xs font-semibold text-foreground hover:text-muted-foreground transition-colors"
                    >
                      View all
                    </Link>
                  )}
                </div>

                {loading ? (
                  <div className="space-y-2.5">
                    <Skeleton className="h-10 w-full rounded-lg" />
                    <Skeleton className="h-10 w-full rounded-lg" />
                    <Skeleton className="h-10 w-full rounded-lg" />
                  </div>
                ) : overview.recentActivities.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    No recent activity recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {overview.recentActivities.map((act) => (
                      <div
                        key={act.logId}
                        className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p
                            className="text-sm font-medium leading-5 text-foreground line-clamp-2 break-words"
                            title={act.details}
                          >
                            {act.details}
                          </p>
                          <p
                            className="text-xs text-muted-foreground mt-0.5 truncate"
                            title={act.actorName}
                          >
                            {act.actorName}
                          </p>
                        </div>
                        <span className="text-xs text-muted-foreground shrink-0 whitespace-nowrap tabular-nums">
                          {formatRelativeTime(act.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default DashboardPage;
