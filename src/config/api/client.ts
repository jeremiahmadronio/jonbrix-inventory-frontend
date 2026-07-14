import { API_BASE_URL, STORAGE_KEYS } from "../constants";
import type { ApiResponse, ErrorResponse } from "../../types";

/** Error thrown when a backend API request returns a non-OK HTTP status. */
export class ApiClientError extends Error {
  public readonly status: number;
  public readonly fieldErrors: Record<string, string>;

  constructor(
    message: string,
    status: number,
    fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type UnauthorizedHandler = () => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;

/** Registers the callback invoked when the API rejects a request with 401. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  unauthorizedHandler = handler;
}

/**
 * Fires the global session-cleanup handler on a 401 response. Only triggers
 * when an auth token was actually sent (so login attempts never loop) and the
 * failing endpoint is not the login call itself.
 */
function notifyUnauthorized(endpoint: string, hadToken: boolean) {
  if (!hadToken || endpoint === "/auth/login") return;
  unauthorizedHandler?.();
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
  const headers = new Headers(options.headers);

  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      "Unable to connect to the server. Make sure the backend is running.",
    );
  }

  if (response.status === 401) {
    notifyUnauthorized(endpoint, Boolean(token));
  }

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const err = body as ErrorResponse | null;
    const firstFieldError = err?.fieldErrors
      ? Object.values(err.fieldErrors)[0]
      : undefined;
    throw new ApiClientError(
      firstFieldError || err?.message || `Request failed (${response.status})`,
      response.status,
      err?.fieldErrors,
    );
  }

  return body as ApiResponse<T>;
}

async function requestBlob(endpoint: string): Promise<Blob> {
  const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
  const headers = new Headers({ Accept: "*/*" });

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "GET",
      headers,
    });
  } catch {
    throw new Error(
      "Unable to connect to the server. Make sure the backend is running.",
    );
  }

  if (response.status === 401) {
    notifyUnauthorized(endpoint, Boolean(token));
  }

  if (!response.ok) {
    const body = (await response
      .json()
      .catch(() => null)) as ErrorResponse | null;
    throw new ApiClientError(
      body?.message || `Request failed (${response.status})`,
      response.status,
      body?.fieldErrors,
    );
  }

  return response.blob();
}

/** Shared HTTP client that attaches Bearer tokens and normalizes API errors. */
export const apiClient = {
  get: <T>(endpoint: string) => request<T>(endpoint, { method: "GET" }),
  getBlob: (endpoint: string) => requestBlob(endpoint),

  post: <T>(endpoint: string, payload?: unknown, options: RequestInit = {}) =>
    request<T>(endpoint, {
      ...options,
      method: "POST",
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
    }),

  postFormData: <T>(endpoint: string, payload: FormData) =>
    request<T>(endpoint, {
      method: "POST",
      body: payload,
    }),

  put: <T>(endpoint: string, payload?: unknown) =>
    request<T>(endpoint, {
      method: "PUT",
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
    }),

  patch: <T>(endpoint: string, payload?: unknown) =>
    request<T>(endpoint, {
      method: "PATCH",
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
    }),

  delete: <T>(endpoint: string, payload?: unknown) =>
    request<T>(endpoint, {
      method: "DELETE",
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
    }),
};
