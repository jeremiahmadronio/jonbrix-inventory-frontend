import { format, parseISO } from "date-fns";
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
} from "recharts";
import type { ForecastSeriesPoint } from "../config/api/forecasting.api";

export type ForecastChartMode = "combined" | "future";

export interface ForecastChartDatum {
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

export function formatPhp(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "₱0.00";
  }
  return `₱${value.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatCompactPhp(value: number): string {
  if (value === 0) return "₱0";
  if (value >= 1_000_000) return `₱${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `₱${Math.round(value / 1_000)}k`;
  return `₱${Math.round(value)}`;
}

function formatShortDate(iso: string): string {
  try {
    return format(parseISO(iso), "MMM d");
  } catch {
    return iso;
  }
}

function formatFullDate(iso: string): string {
  try {
    return format(parseISO(iso), "MMM d, yyyy");
  } catch {
    return iso;
  }
}

/**
 * Map the forecast series into chart points.
 * Shared by the Forecasting page and the Dashboard so both render identically.
 */
export function buildForecastChartData(
  series: ForecastSeriesPoint[] | null | undefined,
  mode: ForecastChartMode,
): ForecastChartDatum[] {
  if (!series?.length) return [];
  const mapped = series.map((pt) => {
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
      isFuture: pt.event_icon === "ai_predicted",
    };
  });
  return mode === "future" ? mapped.filter((pt) => pt.isFuture) : mapped;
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
          {pt.isFuture ? "Forecast" : "Actual"}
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

interface RevenueForecastChartProps {
  data: ForecastChartDatum[];
  isDark: boolean;
  chartMode: ForecastChartMode;
  firstFutureLabel: string | null;
  /** Height (px) of the plot area; the legend renders below it. */
  height?: number;
}

export default function RevenueForecastChart({
  data,
  isDark,
  chartMode,
  firstFutureLabel,
  height = 320,
}: RevenueForecastChartProps) {
  const primaryStroke = isDark ? "#fafafa" : "#18181b";
  const forecastStroke = isDark ? "#a1a1aa" : "#52525b";
  const gridStroke = isDark ? "#27272a" : "#e4e4e7";
  const axisTickColor = isDark ? "#a1a1aa" : "#71717a";

  return (
    <>
      <div className="w-full" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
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
              fill={isDark ? "#a1a1aa" : "#71717a"}
              fillOpacity={0.14}
              isAnimationActive={false}
            />

            {chartMode === "combined" && firstFutureLabel && (
              <ReferenceLine
                x={firstFutureLabel}
                stroke={forecastStroke}
                strokeDasharray="4 4"
                label={{
                  value: "Today",
                  position: "insideTopRight",
                  fontSize: 11,
                  fill: axisTickColor,
                }}
              />
            )}

            {chartMode === "combined" && (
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
              strokeDasharray={chartMode === "combined" ? "5 4" : undefined}
              dot={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-5 border-t border-border pt-3 text-xs text-muted-foreground">
        {chartMode === "combined" && (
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
    </>
  );
}
