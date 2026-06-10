/** Application display name. */
export const APP_NAME = 'Jonbrix Inventory';

/** Base URL for backend REST API requests. */
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api';

/** LocalStorage keys used for persisting auth session tokens and device identity. */
export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'jonbrix_access_token',
  REFRESH_TOKEN: 'jonbrix_refresh_token',
  AUTH_USER: 'jonbrix_auth_user',
  DEVICE_ID: 'jonbrix_device_id',
} as const;
