import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import WelcomeBanner from '../../components/WelcomeBanner';
import { KpiCard, KpiRowSkeleton, Skeleton } from '../../components/ui';
import {
  dashboardApi,
  type DashboardOverview,
} from '../../config/api/dashboard.api';
import {
  salesApi,
  type SalesPerformancePoint,
} from '../../config/api/sales.api';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { useTheme } from '../../hooks/useTheme';

type ForecastRange = '7d' | 'semiannual' | 'annual';

// Set to false when the sales performance API is ready.
const USE_MOCK_CHART_DATA = true;

const EMPTY_OVERVIEW: DashboardOverview = {
  todaySalesRevenue: 0,
  todayTransactions: 0,
  totalRevenue: 0,
  totalProducts: 0,
  lowStockCount: 0,
  outOfStockCount: 0,
  pendingOrdersCount: 0,
  activeMechanicsCount: 0,
  dateRangeLabel: '',
  last15DaysSales: [],
  stockAlerts: [],
  recentActivities: [],
  topSellingProducts: [],
};

function formatCurrency(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatCompactPeso(value: number): string {
  if (value === 0) return '₱0';
  if (value >= 1_000_000) {
    const millions = value / 1_000_000;
    return `₱${millions.toFixed(millions < 10 ? 1 : 0)}M`;
  }
  if (value >= 1_000) return `₱${(value / 1_000).toFixed(1)}k`;
  return `₱${value}`;
}

function formatRelativeTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return date.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
}

function buildMovingAverageSeries(
  points: { label: string; revenue: number }[],
  windowSize: number
): { label: string; actual: number; forecast: number }[] {
  if (points.length === 0) return [];

  return points.map((p, idx) => {
    const window = points.slice(Math.max(0, idx - windowSize + 1), idx + 1);
    const movingAverage =
      window.reduce((total, point) => total + point.revenue, 0) / window.length;

    return {
      label: p.label,
      actual: Number(p.revenue.toFixed(2)),
      forecast: Number(Math.max(0, movingAverage).toFixed(2)),
    };
  });
}

function buildMockDailySales(range: ForecastRange): {
  label: string;
  revenue: number;
}[] {
  const pointCount =
    range === '7d' ? 7 : range === 'semiannual' ? 180 : 365;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return Array.from({ length: pointCount }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (pointCount - index - 1));

    const longTrend = 1100 + index * 1.2;
    const seasonalMovement =
      Math.sin(index / 13) * 180 + Math.sin(index / 37) * 110;
    const noiseSeed = Math.sin(index * 127.1 + 311.7) * 43758.5453;
    const dailyMovement =
      Math.sin(index * 1.7) * 55 +
      Math.cos(index * 2.9) * 35 +
      (noiseSeed - Math.floor(noiseSeed) - 0.5) * 260;
    const revenue = Math.max(
      0,
      Math.round(longTrend + seasonalMovement + dailyMovement)
    );
    const label = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-');

    return {
      label,
      revenue,
    };
  });
}

function parseChartDate(label: string): Date | null {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(label)
    ? new Date(`${label}T12:00:00`)
    : new Date(label);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatChartLabel(label: string, range: ForecastRange): string {
  const date = parseChartDate(label);
  if (!date) return label;

  return date.toLocaleDateString(
    'en-PH',
    range === '7d'
      ? { month: 'short', day: 'numeric' }
      : { month: 'short', year: 'numeric' }
  );
}

function formatTooltipDateLabel(label: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(label)) return label;
  const date = parseChartDate(label);
  return date
    ? date.toLocaleDateString('en-PH', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : label;
}

function DashboardPage() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const { theme } = useTheme();
  const canViewSalesSummary = can('dashboard', 'sales-summary');
  const canViewSalesChart = can('dashboard', 'sales-chart');
  const canViewStockAlerts = can('dashboard', 'stock-alerts');
  const canViewRecentActivity = can('dashboard', 'recent-activity');
  const canPos = can('pos');
  const canInventory = can('inventory');
  const canOrders = can('orders');
  const canSales = can('sales');
  const canAuditLog = can('audit-log');
  const hasAnyQuickAccess = canPos || canInventory || canOrders || canSales;
  const hasRightColumn =
    hasAnyQuickAccess || canViewStockAlerts || canViewRecentActivity;
  const isDark = theme === 'dark';
  const actualSalesColor = '#3b82f6';
  const forecastColor = '#ef4444';

  const [overview, setOverview] = useState<DashboardOverview>(EMPTY_OVERVIEW);
  const [loading, setLoading] = useState(true);

  const [forecastRange, setForecastRange] =
    useState<ForecastRange>('semiannual');
  const [perfPoints, setPerfPoints] = useState<SalesPerformancePoint[]>([]);
  const [chartLoading, setChartLoading] = useState(true);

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
          toast.error('Failed to load dashboard overview.');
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
    if (!canViewSalesChart || USE_MOCK_CHART_DATA || forecastRange === '7d')
      return;
    let cancelled = false;
    const loadPerf = async () => {
      try {
        const res = await salesApi.getPerformance(
          forecastRange === 'annual' ? 'annual' : 'semiannual'
        );
        if (!cancelled && res.data) {
          setPerfPoints(res.data);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load sales & forecast data.');
        }
      } finally {
        if (!cancelled) {
          setChartLoading(false);
        }
      }
    };
    void loadPerf();
    return () => {
      cancelled = true;
    };
  }, [canViewSalesChart, forecastRange]);

  const chartPoints = useMemo(() => {
    if (USE_MOCK_CHART_DATA) return buildMockDailySales(forecastRange);
    if (forecastRange === '7d') {
      return overview.last15DaysSales.slice(-7);
    }
    return perfPoints;
  }, [forecastRange, overview.last15DaysSales, perfPoints]);
  const movingAverageWindow =
    USE_MOCK_CHART_DATA && forecastRange !== '7d' ? 7 : 3;
  const chartData = useMemo(
    () => buildMovingAverageSeries(chartPoints, movingAverageWindow),
    [chartPoints, movingAverageWindow]
  );
  const chartTicks = useMemo(() => {
    if (forecastRange === '7d') {
      return chartData
        .filter(
          (_, index) =>
            index === 0 || index === chartData.length - 1 || index % 2 === 0
        )
        .map((point) => point.label);
    }

    const monthStep = forecastRange === 'annual' ? 2 : 1;
    return chartData
      .filter((point, index) => {
        if (index === 0 || index === chartData.length - 1) return true;
        const date = parseChartDate(point.label);
        return date?.getDate() === 1 && date.getMonth() % monthStep === 0;
      })
      .map((point) => point.label);
  }, [chartData, forecastRange]);
  const chartYAxisDomain = useMemo(() => {
    if (chartData.length === 0) return [0, 1] as [number, number];

    const values = chartData.flatMap((point) => [
      point.actual,
      point.forecast,
    ]);
    const minValue = Math.min(...values);
    const maxValue = Math.max(...values);
    const padding = Math.max((maxValue - minValue) * 0.12, maxValue * 0.05, 100);

    return [
      Math.max(0, Math.floor((minValue - padding) / 100) * 100),
      Math.ceil((maxValue + padding) / 100) * 100,
    ] as [number, number];
  }, [chartData]);

  const displayName = user?.fullName || user?.username || 'Admin';
  const lowAndOutCount = overview.lowStockCount + overview.outOfStockCount;

  const handleRangeChange = (next: ForecastRange) => {
    if (next === forecastRange) return;
    if (next !== '7d' && !USE_MOCK_CHART_DATA) setChartLoading(true);
    setForecastRange(next);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT / MAIN COLUMN */}
        <div
          className={
            hasRightColumn ? 'xl:col-span-8 space-y-6' : 'xl:col-span-12 space-y-6'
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
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {/* Featured Monochrome Primary Card */}
                <Link
                  to="/sales"
                  className="rounded-xl border border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 px-5 py-4 text-left text-white dark:text-zinc-900 shadow-xs transition-opacity hover:opacity-95"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-zinc-300 dark:text-zinc-600 truncate">
                      Today&apos;s Sales
                    </span>
                    <Banknote className="h-4 w-4 text-zinc-400 dark:text-zinc-500 shrink-0" />
                  </div>
                  <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
                    {formatCurrency(overview.todaySalesRevenue)}
                  </p>
                  <p className="mt-1 text-xs text-zinc-300 dark:text-zinc-600 truncate">
                    {overview.todayTransactions} transaction
                    {overview.todayTransactions === 1 ? '' : 's'} today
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
                        ? 'danger'
                        : overview.lowStockCount > 0
                          ? 'warning'
                          : 'default'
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
                    tone={overview.pendingOrdersCount > 0 ? 'warning' : 'default'}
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
                  Actual sales performance with projected trend preview
                </p>
              </div>

              <div className="inline-flex items-center rounded-lg border border-border bg-zinc-100/80 dark:bg-zinc-900 p-0.5 self-start sm:self-auto">
                {(
                  [
                    { key: '7d', label: '7 DAYS' },
                    { key: 'semiannual', label: 'SEMIANNUAL' },
                    { key: 'annual', label: 'ANNUAL' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => handleRangeChange(opt.key)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      forecastRange === opt.key
                        ? 'bg-white dark:bg-zinc-800 text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {!USE_MOCK_CHART_DATA &&
            (chartLoading || (forecastRange === '7d' && loading)) ? (
              <Skeleton className="h-72 w-full rounded-lg" />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartData}
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="actual-sales-gradient"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={actualSalesColor}
                          stopOpacity={0.16}
                        />
                        <stop
                          offset="100%"
                          stopColor={actualSalesColor}
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="2 4"
                      vertical={false}
                      stroke={isDark ? '#27272a' : '#e4e4e7'}
                    />
                    <XAxis
                      dataKey="label"
                      ticks={chartTicks}
                      interval={0}
                      tickFormatter={(label) =>
                        formatChartLabel(String(label), forecastRange)
                      }
                      tick={{
                        fontSize: 11,
                        fill: isDark ? '#a1a1aa' : '#71717a',
                      }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={chartYAxisDomain}
                      tickCount={5}
                      tickFormatter={formatCompactPeso}
                      tick={{
                        fontSize: 11,
                        fill: isDark ? '#a1a1aa' : '#71717a',
                      }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                    />
                    <Tooltip
                      cursor={{
                        stroke: isDark ? '#52525b' : '#cbd5e1',
                        strokeDasharray: '4 4',
                      }}
                      contentStyle={{
                        backgroundColor: isDark ? '#18181b' : '#ffffff',
                        borderColor: isDark ? '#27272a' : '#e4e4e7',
                        borderRadius: '0.5rem',
                        fontSize: '12px',
                        color: isDark ? '#f4f4f5' : '#18181b',
                      }}
                      formatter={(value, name) => [
                        formatCurrency(Number(value)),
                        String(name),
                      ]}
                      labelFormatter={(label) =>
                        formatTooltipDateLabel(String(label))
                      }
                    />
                    <Area
                      type="linear"
                      dataKey="actual"
                      stroke="none"
                      fill="url(#actual-sales-gradient)"
                      tooltipType="none"
                    />
                    <Line
                      type="linear"
                      dataKey="actual"
                      name="Actual Sales"
                      stroke={actualSalesColor}
                      strokeWidth={1.5}
                      dot={false}
                      activeDot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="forecast"
                      name="Forecast"
                      stroke={forecastColor}
                      strokeWidth={2.5}
                      dot={false}
                      activeDot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="mt-4 flex items-center justify-center gap-6 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-0.5 w-5 rounded-full"
                  style={{ backgroundColor: actualSalesColor }}
                />
                Actual Sales
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-0.5 w-5 rounded-full"
                  style={{ backgroundColor: forecastColor }}
                />
                Forecast
              </span>
            </div>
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

            <div className="overflow-x-auto">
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
                              product.status === 'Out of Stock'
                                ? 'bg-red-50 dark:bg-red-950/50 border-red-200/80 dark:border-red-900/60 text-red-700 dark:text-red-400'
                                : product.status === 'Low Stock'
                                  ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-900/60 text-amber-700 dark:text-amber-400'
                                  : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-400'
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
          <div className="rounded-xl border border-border bg-card p-5 space-y-3.5">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Quick Access
            </h2>

            <div className="grid grid-cols-2 gap-3">
              {canPos && (
              <Link
                to="/pos"
                className="rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 p-4 text-white dark:text-zinc-900 transition-colors"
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
                className="rounded-xl border border-border bg-zinc-50/70 dark:bg-zinc-900/60 hover:border-zinc-400 dark:hover:border-zinc-600 p-4 transition-colors"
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
                className="rounded-xl border border-border bg-zinc-50/70 dark:bg-zinc-900/60 hover:border-zinc-400 dark:hover:border-zinc-600 p-4 transition-colors"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white dark:bg-zinc-800 text-foreground mb-3">
                  <ClipboardList className="h-4 w-4" />
                </div>
                <p className="text-sm font-semibold text-foreground">Orders</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Purchase &amp; returns
                </p>
              </Link>
              )}

              {canSales && (
              <Link
                to="/sales"
                className="rounded-xl border border-border bg-zinc-50/70 dark:bg-zinc-900/60 hover:border-zinc-400 dark:hover:border-zinc-600 p-4 transition-colors"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white dark:bg-zinc-800 text-foreground mb-3">
                  <ShoppingCart className="h-4 w-4" />
                </div>
                <p className="text-sm font-semibold text-foreground">Sales</p>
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
                            </span>{' '}
                            units left
                          </span>
                        </p>
                      </div>
                      <span
                        className={`shrink-0 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          isOut
                            ? 'bg-red-50 dark:bg-red-950/50 border-red-200/80 dark:border-red-900/60 text-red-700 dark:text-red-400'
                            : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-900/60 text-amber-700 dark:text-amber-400'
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
