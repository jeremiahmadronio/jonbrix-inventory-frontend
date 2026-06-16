import { apiClient } from './client';

export interface SalesSummary {
  totalRevenue: number;
  totalTransactions: number;
  totalProfit: number;
  completedSales: number;
  refundedSales: number;
}

export type SalesPerformanceRange = 'month' | 'semiannual' | 'annual';

export interface SalesPerformancePoint {
  label: string;
  revenue: number;
  transactions: number;
}

export interface SaleRow {
  invoiceId: number;
  invoiceCode: string;
  invoiceDate: string;
  createdAt: string;
  cashierName: string;
  customerName: string;
  totalItems: number;
  paymentMethod: string;
  totalAmount: number;
  status: string;
}

export interface SaleDetails {
  invoiceId: number;
  invoiceCode: string;
  invoiceDate: string;
  createdAt: string;
  status: string;
  cashierName: string;
  customerName: string;
  terminalName: string;
  subtotal: number;
  taxAmount: number;
  serviceCharge: number;
  totalAmount: number;
  voidReason: string | null;
  voidedAt: string | null;
  items: {
    soldItemId: number;
    productId: number | null;
    sku: string;
    productName: string;
    isService: boolean;
    mechanicName: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  payments: {
    paymentId: number;
    paymentMethod: string;
    paymentStatus: string;
    amountPaid: number;
    cashReceived: number | null;
    paidAt: string | null;
  }[];
}

export interface CashierShiftSummary {
  totalStartingCash: number;
  totalCashSales: number;
  totalExpectedCash: number;
}

export interface CashierShiftRow {
  shiftId: number;
  cashierName: string;
  startingCash: number;
  cashSales: number;
  totalExpected: number;
  actualCount: number | null;
  shiftNotes: string | null;
  status: string;
  openedAt: string;
  closedAt: string | null;
}

export interface PagedSalesResult<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface SalesQueryParams {
  page?: number;
  size?: number;
  status?: string;
  fromDate?: string;
  toDate?: string;
  search?: string;
}

function buildQuery(params: SalesQueryParams): string {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.size) query.set('size', String(params.size));
  if (params.status && params.status !== 'ALL') {
    query.set('status', params.status);
  }
  if (params.fromDate) query.set('fromDate', params.fromDate);
  if (params.toDate) query.set('toDate', params.toDate);
  if (params.search && params.search.trim()) {
    query.set('search', params.search.trim());
  }
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

const SALES_ENDPOINT = '/sales';

export const salesApi = {
  getSummary: () => apiClient.get<SalesSummary>(`${SALES_ENDPOINT}/summary`),

  getPerformance: (range: SalesPerformanceRange) =>
    apiClient.get<SalesPerformancePoint[]>(
      `${SALES_ENDPOINT}/performance?range=${range}`
    ),

  listSales: (params: SalesQueryParams = {}) =>
    apiClient.get<PagedSalesResult<SaleRow>>(
      `${SALES_ENDPOINT}${buildQuery(params)}`
    ),

  getSaleDetails: (invoiceId: number) =>
    apiClient.get<SaleDetails>(`${SALES_ENDPOINT}/${invoiceId}`),

  getShiftSummary: () =>
    apiClient.get<CashierShiftSummary>(`${SALES_ENDPOINT}/shifts/summary`),

  listShifts: (params: SalesQueryParams = {}) =>
    apiClient.get<PagedSalesResult<CashierShiftRow>>(
      `${SALES_ENDPOINT}/shifts${buildQuery(params)}`
    ),
};
