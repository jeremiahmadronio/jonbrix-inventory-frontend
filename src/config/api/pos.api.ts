import { apiClient } from './client';
import type { CashierShiftRow } from './sales.api';

export interface PosCatalogItem {
  productId: number;
  sku: string;
  productName: string;
  categoryId: number | null;
  categoryName: string;
  supplierId: number | null;
  supplierName: string;
  unitOfMeasurement: string;
  stockQuantity: number;
  posPrice: number;
  isService: boolean;
}

export interface PosMechanicOption {
  mechanicId: number;
  fullName: string;
}

export interface PosCheckoutPayload {
  customerName?: string;
  contactNumber?: string;
  paymentMethod: 'Cash' | 'GCash' | 'PayMaya';
  amountTendered: number;
  taxRate: number;
  items: {
    productId: number;
    quantity: number;
    customPrice?: number;
    mechanicId?: number | null;
  }[];
}

export interface PosCheckoutReceipt {
  invoiceId: number;
  invoiceCode: string;
  createdAt: string;
  customerName: string;
  cashierName: string;
  paymentMethod: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  amountTendered: number;
  changeAmount: number;
  items: {
    productName: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    mechanicName: string | null;
  }[];
}

const POS_ENDPOINT = '/pos';

export const posApi = {
  getCatalog: () => apiClient.get<PosCatalogItem[]>(`${POS_ENDPOINT}/catalog`),

  getMechanics: () =>
    apiClient.get<PosMechanicOption[]>(`${POS_ENDPOINT}/mechanics`),

  getActiveShift: () =>
    apiClient.get<CashierShiftRow | null>(`${POS_ENDPOINT}/shift/active`),

  startShift: (payload: { startingCash: number; shiftNotes?: string }) =>
    apiClient.post<CashierShiftRow>(`${POS_ENDPOINT}/shift/start`, payload),

  closeShift: (
    shiftId: number,
    payload: { actualCount: number; shiftNotes?: string }
  ) =>
    apiClient.put<CashierShiftRow>(
      `${POS_ENDPOINT}/shift/${shiftId}/close`,
      payload
    ),

  checkout: (payload: PosCheckoutPayload) =>
    apiClient.post<PosCheckoutReceipt>(`${POS_ENDPOINT}/checkout`, payload),
};
