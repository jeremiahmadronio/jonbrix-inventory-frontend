import { useCallback, useEffect, useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import {
  AlertCircle,
  Banknote,
  Info,
  Package,
  Search,
  SlidersHorizontal,
  Target,
} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import {
  KpiCard,
  KpiRowSkeleton,
  Skeleton,
  TablePagination,
  TableSkeleton,
  type TableSkeletonColumn,
} from '../../components/ui';
import {
  forecastingApi,
  type SalesForecastResponse,
} from '../../config/api/forecasting.api';
import { useTheme } from '../../hooks/useTheme';

type ViewDays = 30 | 90 | 180 | 365;
type ChartMode = 'combined' | 'future';

const VIEW_DAY_OPTIONS: { value: ViewDays; label: string }[] = [
  { value: 30, label: '30D' },
  { value: 90, label: '90D' },
  { value: 180, label: '180D' },
  { value: 365, label: '1Y' },
];

const PRODUCT_SKELETON_COLUMNS: TableSkeletonColumn[] = [
  { header: 'SKU', widthClass: 'w-28' },
  { header: 'Product', widthClass: 'w-44' },
  { header: 'Current Stock', align: 'right', widthClass: 'w-20' },
  { header: '30d Demand', align: 'right', widthClass: 'w-20' },
  { header: 'Days Left', align: 'right', widthClass: 'w-20' },
  { header: 'Confidence', align: 'right', widthClass: 'w-20' },
  { header: 'Reorder By', align: 'right', widthClass: 'w-24' },
];

function formatPhp(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '₱0.00';
  }
  return `₱${value.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatCompactPhp(value: number): string {
  if (value === 0) return '₱0';
  if (value >= 1_000_000) return `₱${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `₱${Math.round(value / 1_000)}k`;
  return `₱${Math.round(value)}`;
}

function formatShortDate(iso: string): string {
  try {
    return format(parseISO(iso), 'MMM d');
  } catch {
    return iso;
  }
}

function formatFullDate(iso: string): string {
  try {
    return format(parseISO(iso), 'MMM d, yyyy');
  } catch {
    return iso;
  }
}

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'Not updated yet';
  try {
    return `Updated ${format(parseISO(iso), 'MMM d, h:mm a')}`;
  } catch {
    return iso;
  }
}

interface ForecastChartDatum {
  date: string;
  label: string;
  actual: number | null;
  forecast: number;
  lower: number;
  upper: number;
  bandBase: number;
  bandSpan: number;
  isFuture: boolean;
}

function ForecastTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: ForecastChartDatum }>;
}) {
  if (!active || !payload?.length || !payload[0]?.payload) return null;
  const pt = payload[0].payload;

  return (
    <div className="min-w-[200px] rounded-xl border border-border bg-card p-3 text-xs shadow-lg">
      <div className="mb-2 flex items-center justify-between gap-3 border-b border-border pb-1.5">
        <span className="font-mono font-semibold text-foreground">
          {formatFullDate(pt.date)}
        </span>
        <span className="text-[11px] font-medium text-muted-foreground">
          {pt.isFuture ? 'Forecast' : 'Actual'}
        </span>
      </div>

      <div className="space-y-1">
        {pt.actual !== null && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-muted-foreground">Actual Sales</span>
            <span className="font-mono font-semibold text-foreground tabular-nums">
              {formatPhp(pt.actual)}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Predicted</span>
          <span className="font-mono font-semibold text-foreground tabular-nums">
            {formatPhp(pt.forecast)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Range</span>
          <span className="font-mono text-muted-foreground tabular-nums">
            {formatCompactPhp(pt.lower)} – {formatCompactPhp(pt.upper)}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function ForecastingPage() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [days, setDays] = useState<ViewDays>(90);
  const [chartMode, setChartMode] = useState<ChartMode>('combined');
  const [data, setData] = useState<SalesForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [retraining, setRetraining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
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
        err instanceof Error ? err.message : 'Failed to load sales forecast.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await forecastingApi.getSalesForecast(days, true);
        if (!cancelled) setData(res);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load sales forecast.'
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
      const res = await forecastingApi.retrainModels();
      if (res.ok) {
        toast.success('Forecast updated with the latest sales data.');
        await fetchForecast(days);
      } else {
        toast.error(res.message || 'Unable to refresh forecast.');
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to refresh forecast.'
      );
    } finally {
      setRetraining(false);
    }
  };

  const chartData = useMemo<ForecastChartDatum[]>(() => {
    if (!data?.series?.length) return [];
    const mapped = data.series.map((pt) => {
      const lower = Math.max(0, pt.lower_bound ?? 0);
      const upper = Math.max(lower, pt.upper_bound ?? 0);
      return {
        date: pt.date,
        label: formatShortDate(pt.date),
        actual: pt.actual_sales,
        forecast: Math.max(0, pt.forecast_sales ?? 0),
        lower,
        upper,
        bandBase: lower,
        bandSpan: Math.max(0, upper - lower),
        isFuture: pt.event_icon === 'ai_predicted',
      };
    });
    return chartMode === 'future'
      ? mapped.filter((pt) => pt.isFuture)
      : mapped;
  }, [data, chartMode]);

  const firstFutureLabel = useMemo(() => {
    const firstFuture = chartData.find((pt) => pt.isFuture);
    return firstFuture?.label ?? null;
  }, [chartData]);

  const isProphet = data?.forecast_engine === 'prophet';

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
        p.sku.toLowerCase().includes(q)
    );
  }, [data, search]);

  const paginatedProducts = useMemo(() => {
    const totalPages = Math.max(
      1,
      Math.ceil(filteredProducts.length / itemsPerPage)
    );
    const safePage = Math.min(currentPage, totalPages);
    const startIdx = (safePage - 1) * itemsPerPage;
    return filteredProducts.slice(startIdx, startIdx + itemsPerPage);
  }, [filteredProducts, currentPage, itemsPerPage]);

  const trendSubtitle =
    data?.trend_direction === 'up'
      ? 'Upward trajectory'
      : data?.trend_direction === 'down'
        ? 'Downward trajectory'
        : 'Stable trajectory';

  const primaryStroke = isDark ? '#fafafa' : '#18181b';
  const forecastStroke = isDark ? '#a1a1aa' : '#52525b';
  const gridStroke = isDark ? '#27272a' : '#e4e4e7';
  const axisTickColor = isDark ? '#a1a1aa' : '#71717a';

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
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'text-muted-foreground hover:text-foreground'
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
            {retraining ? 'Updating...' : 'Refresh Forecast'}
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
            Using <span className="font-medium text-foreground">Baseline Average</span>{' '}
            while fewer than 30 days of sales are recorded.{' '}
            <span className="font-medium text-foreground">Prophet</span>{' '}
            activates automatically at 30+ days, and{' '}
            <span className="font-medium text-foreground">Forecast Accuracy</span>{' '}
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
                : 'N/A'
            }
            subtitle={
              data?.forecast_accuracy !== null &&
              data?.forecast_accuracy !== undefined
                ? 'Tested on last 30 days'
                : 'Available at 90+ days'
            }
            icon={<Target className="h-4 w-4" />}
          />
          <KpiCard
            label="Forecasting Model"
            value={isProphet ? 'Prophet' : 'Baseline'}
            subtitle={formatTimestamp(data?.model_status?.last_trained_at)}
            icon={<SlidersHorizontal className="h-4 w-4" />}
          />
          <KpiCard
            label="Items to Reorder"
            value={reorderNeededCount}
            subtitle={`Of ${data?.product_forecasts?.length ?? 0} active products`}
            icon={<Package className="h-4 w-4" />}
            tone={reorderNeededCount > 0 ? 'warning' : 'default'}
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
              onClick={() => setChartMode('combined')}
              className={`h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium transition-colors ${
                chartMode === 'combined'
                  ? 'bg-card text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              History + 30d Forecast
            </button>
            <button
              type="button"
              onClick={() => setChartMode('future')}
              className={`h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium transition-colors ${
                chartMode === 'future'
                  ? 'bg-card text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              30d Forecast Only
            </button>
          </div>
        </div>

        <div className="mt-5 h-[320px] w-full">
          {loading ? (
            <Skeleton className="h-full w-full rounded-lg" />
          ) : chartData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
              No forecast data available yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartData}
                margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={gridStroke}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: axisTickColor }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={24}
                />
                <YAxis
                  tickFormatter={formatCompactPhp}
                  tick={{ fontSize: 11, fill: axisTickColor }}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                />
                <Tooltip content={<ForecastTooltip />} />

                <Area
                  type="monotone"
                  dataKey="bandBase"
                  stackId="confidence"
                  stroke="none"
                  fill="transparent"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="bandSpan"
                  stackId="confidence"
                  stroke="none"
                  fill={isDark ? '#a1a1aa' : '#71717a'}
                  fillOpacity={0.14}
                  isAnimationActive={false}
                />

                {chartMode === 'combined' && firstFutureLabel && (
                  <ReferenceLine
                    x={firstFutureLabel}
                    stroke={forecastStroke}
                    strokeDasharray="4 4"
                    label={{
                      value: 'Today',
                      position: 'insideTopRight',
                      fontSize: 11,
                      fill: axisTickColor,
                    }}
                  />
                )}

                {chartMode === 'combined' && (
                  <Line
                    type="monotone"
                    dataKey="actual"
                    stroke={primaryStroke}
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                  />
                )}

                <Line
                  type="monotone"
                  dataKey="forecast"
                  stroke={forecastStroke}
                  strokeWidth={2}
                  strokeDasharray={chartMode === 'combined' ? '5 4' : undefined}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-5 border-t border-border pt-3 text-xs text-muted-foreground">
          {chartMode === 'combined' && (
            <span className="inline-flex items-center gap-2">
              <span className="h-0.5 w-4 rounded-full bg-zinc-900 dark:bg-zinc-100" />
              <span>Actual Sales</span>
            </span>
          )}
          <span className="inline-flex items-center gap-2">
            <span className="h-0.5 w-4 rounded-full bg-zinc-500 dark:bg-zinc-400" />
            <span>Predicted Revenue</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-3 w-4 rounded-xs bg-zinc-500/15 dark:bg-zinc-400/20" />
            <span>Confidence Range</span>
          </span>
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
          <div className="overflow-x-auto">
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
                        {item.sku || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-sm font-medium text-foreground">
                        {item.product_name}
                      </td>
                      <td className="px-5 py-3.5 text-right text-sm text-foreground tabular-nums">
                        {item.current_stock}
                      </td>
                      <td className="px-5 py-3.5 text-right text-sm font-semibold text-foreground tabular-nums">
                        {item.predicted_demand_30d.toFixed(1)}
                      </td>
                      <td className="px-5 py-3.5 text-right text-sm tabular-nums">
                        {item.days_to_stockout !== null ? (
                          <span
                            className={
                              item.days_to_stockout < 7
                                ? 'font-semibold text-red-600 dark:text-red-400'
                                : item.days_to_stockout < 14
                                  ? 'font-semibold text-amber-600 dark:text-amber-400'
                                  : 'text-foreground'
                            }
                          >
                            {item.days_to_stockout.toFixed(1)}d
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
