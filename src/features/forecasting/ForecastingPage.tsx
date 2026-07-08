import { useCallback, useEffect, useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Cpu,
  Info,
  Loader2,
  Minus,
  PackageCheck,
  Search,
  Target,
  TrendingUp,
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
  forecastingApi,
  type SalesForecastResponse,
} from '../../config/api/forecasting.api';

type ViewDays = 30 | 90 | 180 | 365;
type ChartMode = 'combined' | 'future';

const VIEW_DAY_OPTIONS: { value: ViewDays; label: string }[] = [
  { value: 30, label: '30D' },
  { value: 90, label: '90D' },
  { value: 180, label: '180D' },
  { value: 365, label: '1Y' },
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
  if (value >= 1_000_000) return `₱${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `₱${(value / 1_000).toFixed(0)}k`;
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
  if (!iso) return 'Not trained yet';
  try {
    return format(parseISO(iso), 'MMM d, yyyy · h:mm a');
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
  trend: number | null;
  weekly: number | null;
  seasonal: number | null;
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
    <div className="min-w-[210px] rounded-xl border border-border bg-card/95 p-3.5 text-xs shadow-lg backdrop-blur-xs">
      <div className="mb-2 flex items-center justify-between gap-3 border-b border-border pb-2">
        <span className="font-mono font-semibold text-foreground">
          {formatFullDate(pt.date)}
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
            pt.isFuture
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          {pt.isFuture ? 'Forecast' : 'Historical'}
        </span>
      </div>

      <div className="space-y-1.5">
        {pt.actual !== null && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-muted-foreground">Actual Sales</span>
            <span className="font-mono font-semibold text-foreground tabular-nums">
              {formatPhp(pt.actual)}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-4">
          <span className="text-indigo-600 dark:text-indigo-400">
            Predicted
          </span>
          <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">
            {formatPhp(pt.forecast)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Upper Bound</span>
          <span className="font-mono text-foreground tabular-nums">
            {formatPhp(pt.upper)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Lower Bound</span>
          <span className="font-mono text-foreground tabular-nums">
            {formatPhp(pt.lower)}
          </span>
        </div>
      </div>
    </div>
  );
}

const PAGE_SIZE = 10;

export default function ForecastingPage() {
  const [days, setDays] = useState<ViewDays>(90);
  const [chartMode, setChartMode] = useState<ChartMode>('combined');
  const [data, setData] = useState<SalesForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [retraining, setRetraining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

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

  const handleRetrain = async () => {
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
        trend: pt.trend_component,
        weekly: pt.weekly_component,
        seasonal: pt.seasonal_component,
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

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = useMemo(() => {
    const startIdx = (safePage - 1) * PAGE_SIZE;
    return filteredProducts.slice(startIdx, startIdx + PAGE_SIZE);
  }, [filteredProducts, safePage]);

  const trendMeta = useMemo(() => {
    if (data?.trend_direction === 'up') {
      return {
        label: 'Upward trend',
        Icon: ArrowUpRight,
        cls: 'text-emerald-600 dark:text-emerald-400',
      };
    }
    if (data?.trend_direction === 'down') {
      return {
        label: 'Downward trend',
        Icon: ArrowDownRight,
        cls: 'text-red-600 dark:text-red-400',
      };
    }
    return {
      label: 'Stable trend',
      Icon: Minus,
      cls: 'text-muted-foreground',
    };
  }, [data]);

  const TrendIcon = trendMeta.Icon;

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Top Header & Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Sales Forecasting
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Projected 30-day revenue and product demand based on past sales
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
            {VIEW_DAY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDays(opt.value)}
                className={`h-8 cursor-pointer rounded-md px-3 text-xs font-semibold transition-colors ${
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
            onClick={() => void handleRetrain()}
            className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-zinc-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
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

      {/* Fallback Info Banner when < 30 days history */}
      {!loading && data && !isProphet && (
        <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-3.5 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
          <p>
            Currently using a{' '}
            <span className="font-semibold text-foreground">
              Baseline Average
            </span>{' '}
            because fewer than 30 days of sales are recorded.{' '}
            <span className="font-semibold text-foreground">Prophet</span>{' '}
            will turn on automatically once 30+ days of sales are recorded, and{' '}
            <span className="font-semibold text-foreground">
              Forecast Accuracy
            </span>{' '}
            will appear at 90+ days.
          </p>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Projected 30-Day Sales
            </span>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {loading ? '—' : formatPhp(data?.next_period_forecast)}
          </p>
          <p className={`mt-1 inline-flex items-center gap-1 text-xs font-medium ${trendMeta.cls}`}>
            <TrendIcon className="h-3.5 w-3.5" />
            <span>{loading ? 'Loading...' : trendMeta.label}</span>
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Forecast Accuracy
            </span>
            <Target className="h-4 w-4 text-muted-foreground" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {loading
              ? '—'
              : data?.forecast_accuracy !== null &&
                  data?.forecast_accuracy !== undefined
                ? `${data.forecast_accuracy.toFixed(1)}%`
                : 'N/A'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {data?.forecast_accuracy !== null &&
            data?.forecast_accuracy !== undefined
              ? 'Tested against last 30 days of sales'
              : 'Available after 90 days of sales'}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Forecasting Model
            </span>
            <Cpu className="h-4 w-4 text-muted-foreground" />
          </div>
          <p className="mt-2 text-lg font-bold tracking-tight text-foreground">
            {loading ? '—' : isProphet ? 'Prophet' : 'Baseline Average'}
          </p>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {data?.model_status?.last_trained_at
              ? `Updated ${formatTimestamp(data.model_status.last_trained_at)}`
              : 'Not updated yet'}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Items to Reorder Soon
            </span>
            <PackageCheck className="h-4 w-4 text-muted-foreground" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {loading ? '—' : reorderNeededCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Out of {data?.product_forecasts?.length ?? 0} active products
          </p>
        </div>
      </div>

      {/* Main Revenue Forecast Chart */}
      <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Revenue Forecast &amp; Confidence Band
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Daily completed revenue compared against predicted trajectory and
              95% interval
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 self-start">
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

        <div className="mt-5 h-[340px] w-full">
          {loading ? (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : chartData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
              No forecast series available yet.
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
                  stroke="currentColor"
                  className="text-border/70"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={24}
                  className="text-muted-foreground"
                />
                <YAxis
                  tickFormatter={formatCompactPhp}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  className="text-muted-foreground"
                />
                <Tooltip content={<ForecastTooltip />} />

                {/* Shaded confidence interval: transparent base + stacked span */}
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
                  fill="#6366f1"
                  fillOpacity={0.14}
                  isAnimationActive={false}
                />

                {chartMode === 'combined' && firstFutureLabel && (
                  <ReferenceLine
                    x={firstFutureLabel}
                    stroke="#6366f1"
                    strokeDasharray="4 4"
                    label={{
                      value: 'Today',
                      position: 'insideTopRight',
                      fontSize: 11,
                      fill: '#6366f1',
                    }}
                  />
                )}

                {chartMode === 'combined' && (
                  <Line
                    type="monotone"
                    dataKey="actual"
                    name="Actual Sales"
                    stroke="#18181b"
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                    className="dark:stroke-zinc-100"
                  />
                )}

                <Line
                  type="monotone"
                  dataKey="forecast"
                  name="Predicted Revenue"
                  stroke="#6366f1"
                  strokeWidth={2.25}
                  strokeDasharray={chartMode === 'combined' ? '5 4' : undefined}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Clean Chart Legend */}
        <div className="mt-3 flex flex-wrap items-center gap-5 border-t border-border pt-3 text-xs text-muted-foreground">
          {chartMode === 'combined' && (
            <span className="inline-flex items-center gap-2">
              <span className="h-0.5 w-4 rounded-full bg-zinc-900 dark:bg-zinc-100" />
              <span>Actual Completed Sales</span>
            </span>
          )}
          <span className="inline-flex items-center gap-2">
            <span className="h-0.5 w-4 rounded-full bg-indigo-500" />
            <span>Predicted Revenue</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-3 w-4 rounded-xs bg-indigo-500/20" />
            <span>Confidence Range (Lower – Upper)</span>
          </span>
        </div>
      </section>

      {/* Product Demand Forecast Table */}
      <section className="rounded-xl border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Product 30-Day Demand Forecast
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Top physical products ranked by projected 30-day unit demand
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search product or SKU..."
              className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-xs text-foreground outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
            />
          </div>
        </div>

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
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-xs text-muted-foreground"
                  >
                    Loading product demand forecasts...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-xs text-muted-foreground"
                  >
                    No products with historical sales found yet.
                  </td>
                </tr>
              ) : (
                paginatedProducts.map((item) => {
                  const needsReorder = Boolean(item.reorder_by);
                  return (
                    <tr
                      key={item.product_id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <td className="px-5 py-3 font-mono text-xs font-medium text-foreground tabular-nums">
                        {item.sku || '—'}
                      </td>
                      <td className="px-5 py-3 font-medium text-foreground">
                        {item.product_name}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs text-foreground tabular-nums">
                        {item.current_stock}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs font-semibold text-foreground tabular-nums">
                        {item.predicted_demand_30d.toFixed(1)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs tabular-nums">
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
                      <td className="px-5 py-3 text-right font-mono text-xs text-muted-foreground tabular-nums">
                        {Math.round(item.confidence * 100)}%
                      </td>
                      <td className="px-5 py-3 text-right text-xs">
                        {needsReorder && item.reorder_by ? (
                          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300">
                            {formatShortDate(item.reorder_by)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            Sufficient
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!loading && filteredProducts.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-border px-5 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span>
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filteredProducts.length)} of{' '}
              {filteredProducts.length} products
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 cursor-pointer rounded-lg border border-border px-3 font-medium text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="px-2 font-mono tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 cursor-pointer rounded-lg border border-border px-3 font-medium text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
