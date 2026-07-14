import { API_BASE_URL, STORAGE_KEYS } from "../constants";
import { ApiClientError } from "./client";

export interface AnalyticsModelStatus {
  model_key: string;
  status: string;
  engine: string;
  message: string;
  last_trained_at: string | null;
  next_scheduled_run: string | null;
  training_duration_ms: number | null;
}

export interface ForecastSeriesPoint {
  date: string;
  actual_sales: number | null;
  forecast_sales: number;
  lower_bound: number;
  upper_bound: number;
  trend_component: number | null;
  weekly_component: number | null;
  yearly_component: number | null;
  seasonal_component: number | null;
  holidays_component: number | null;
  smoothed_sales: number | null;
  event_icon: string | null;
}

export interface ProductForecastItem {
  product_id: number;
  sku: string;
  product_name: string;
  current_stock: number;
  predicted_demand_30d: number;
  reorder_by: string | null;
  confidence: number;
  days_to_stockout: number | null;
  reorder_level: number;
}

export interface SalesForecastResponse {
  next_period_forecast: number | null;
  forecast_accuracy: number | null;
  trend_direction: "up" | "down" | "flat" | string;
  series: ForecastSeriesPoint[];
  product_forecasts: ProductForecastItem[];
  model_status: AnalyticsModelStatus | null;
  served_from_cache: boolean;
  forecast_engine: string;
}

export interface StockRiskStats {
  high_risk: number;
  medium_risk: number;
  low_risk: number;
  avg_days_to_stockout: number | null;
}

export interface StockRiskAnalysisPoint {
  product_name: string;
  days_to_stockout: number | null;
  predicted_demand_30d: number;
  current_stock: number;
  confidence: number;
}

export interface StockHorizonPrediction {
  product_id: number;
  sku: string;
  product_name: string;
  supplier_id: number | null;
  supplier_name: string;
  current_stock: number;
  incoming_stock: number;
  stock_7d: number;
  stock_14d: number;
  stock_30d: number;
  recommended_order: number;
  urgency: "High" | "Medium" | "Low";
  unit_price: number;
  reorder_level: number;
}

export interface CriticalStockItem {
  product_id: number;
  product_name: string;
  days_to_stockout: number;
  recommended_order: number;
}

export interface StockPredictionResponse {
  risk_stats: StockRiskStats;
  risk_analysis: StockRiskAnalysisPoint[];
  horizon_predictions: StockHorizonPrediction[];
  critical_items: CriticalStockItem[];
  model_status: AnalyticsModelStatus | null;
  served_from_cache: boolean;
  forecast_engine: string;
}

export interface AnalyticsRetrainResponse {
  ok: boolean;
  message: string;
}

async function requestForecastJson<T>(
  endpoint: string,
  method: "GET" | "POST" = "GET",
): Promise<T> {
  const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers,
    });
  } catch {
    throw new Error(
      "Unable to connect to the backend. Make sure Spring Boot is running.",
    );
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiClientError(
      body?.message || body?.detail || `Request failed (${response.status})`,
      response.status,
    );
  }

  // Support both direct proxied JSON and wrapped ApiResponse<T>
  if (body && typeof body === "object" && "data" in body && "success" in body) {
    return body.data as T;
  }
  return body as T;
}

// Module-level response cache so navigating away and back shows the last data
// instantly while a background refresh runs. This app has no React Query/SWR,
// so we keep a lightweight in-memory store keyed by view range.
const salesForecastCache = new Map<number, SalesForecastResponse>();
let stockPredictionCache: StockPredictionResponse | null = null;

export function getCachedSalesForecast(
  days: number,
): SalesForecastResponse | null {
  return salesForecastCache.get(days) ?? null;
}

export function getCachedStockPrediction(): StockPredictionResponse | null {
  return stockPredictionCache;
}

/** Clears all in-memory forecast caches so the next user never sees stale data. */
export function clearForecastingCaches(): void {
  salesForecastCache.clear();
  stockPredictionCache = null;
}

export const forecastingApi = {
  getSalesForecast: async (days = 90, useCache = true) => {
    const res = await requestForecastJson<SalesForecastResponse>(
      `/forecasting/sales?days=${days}&use_cache=${useCache}`,
      "GET",
    );
    salesForecastCache.set(days, res);
    return res;
  },

  getStockPrediction: async (useCache = true) => {
    const res = await requestForecastJson<StockPredictionResponse>(
      `/forecasting/stock-prediction?use_cache=${useCache}`,
      "GET",
    );
    stockPredictionCache = res;
    return res;
  },

  retrainModels: () =>
    requestForecastJson<AnalyticsRetrainResponse>(
      "/forecasting/retrain",
      "POST",
    ),

  clearCache: () =>
    requestForecastJson<{ ok: boolean; message: string }>(
      "/forecasting/clear-cache",
      "POST",
    ),
};
