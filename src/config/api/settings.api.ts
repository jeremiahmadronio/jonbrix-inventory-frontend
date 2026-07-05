import { apiClient } from './client';

export interface SystemSettings {
  // Store & General
  storeName: string;
  storeAddress: string;
  storePhone: string;
  timezone: string;

  // POS & Checkout
  taxRate: number;
  receiptFooter: string;
  autoPrintReceipt: boolean;
  warnLowStockPos: boolean;

  // Notifications
  notifyLowStock: boolean;
  notifyOrders: boolean;
  notifyReturns: boolean;
  notifySecurity: boolean;

  // Security
  sessionTimeoutMinutes: number;
  singleSession: boolean;
  enforceStrongPassword: boolean;
}

export type UpdateSystemSettingsPayload = Partial<SystemSettings>;

const SETTINGS_ENDPOINT = '/settings/system';

export const settingsApi = {
  getSystemSettings: () => apiClient.get<SystemSettings>(SETTINGS_ENDPOINT),

  updateSystemSettings: (payload: UpdateSystemSettingsPayload) =>
    apiClient.put<SystemSettings>(SETTINGS_ENDPOINT, payload),
};
