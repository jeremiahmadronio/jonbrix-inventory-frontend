import { API_BASE_URL, STORAGE_KEYS } from '../constants';
import { ApiClientError } from './client';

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
  trend_direction: 'up' | 'down' | 'flat' | string;
  series: ForecastSeriesPoint[];
  product_forecasts: ProductForecastItem[];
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
  method: 'GET' | 'POST' = 'GET'
): Promise<T> {
  const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
  const headers: Record<string, string> = {
    Accept: 'application/json',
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
      'Unable to connect to the backend. Make sure Spring Boot is running.'
    );
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiClientError(
      body?.message || body?.detail || `Request failed (${response.status})`,
      response.status
    );
  }

  // Support both direct proxied JSON and wrapped ApiResponse<T>
  if (body && typeof body === 'object' && 'data' in body && 'success' in body) {
    return body.data as T;
  }
  return body as T;
}

export const forecastingApi = {
  getSalesForecast: (days = 90, useCache = true) =>
    requestForecastJson<SalesForecastResponse>(
      `/forecasting/sales?days=${days}&use_cache=${useCache}`,
      'GET'
    ),

  retrainModels: () =>
    requestForecastJson<AnalyticsRetrainResponse>(
      '/forecasting/retrain',
      'POST'
    ),

  clearCache: () =>
    requestForecastJson<{ ok: boolean; message: string }>(
      '/forecasting/clear-cache',
      'POST'
    ),
};
