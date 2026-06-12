import { apiClient } from './client';

export interface OrdersKpiSummary {
  totalOrders: number;
  pendingOrders: number;
  receivedOrders: number;
  supplierReturns: number;
  customerReturns: number;
}

export interface PurchaseOrderRow {
  orderId: number;
  orderCode: string;
  supplierId: number;
  supplierName: string;
  createdAt: string;
  expectedDelivery: string | null;
  totalItems: number;
  totalAmount: number;
  status: string;
}

export interface SupplierReturnRow {
  returnId: number;
  returnCode: string;
  supplierId: number;
  supplierName: string;
  totalItems: number;
  reason: string;
  status: string;
  createdAt: string;
}

export interface CustomerReturnRow {
  returnId: number;
  rmaNumber: string;
  invoiceNumber: string;
  returnDate: string;
  returnType: string;
  totalItems: number;
  refundAmount: number;
  status: string;
  createdAt: string;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface OrderListQueryParams {
  page?: number;
  size?: number;
  status?: string;
  supplierId?: number | null;
  fromDate?: string;
  toDate?: string;
  search?: string;
}

function buildQuery(params: OrderListQueryParams): string {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.size) query.set('size', String(params.size));
  if (params.status && params.status !== 'ALL') {
    query.set('status', params.status);
  }
  if (params.supplierId) query.set('supplierId', String(params.supplierId));
  if (params.fromDate) query.set('fromDate', params.fromDate);
  if (params.toDate) query.set('toDate', params.toDate);
  if (params.search && params.search.trim()) {
    query.set('search', params.search.trim());
  }
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

const ORDERS_ENDPOINT = '/orders';

export const orderApi = {
  getSummary: () => apiClient.get<OrdersKpiSummary>(`${ORDERS_ENDPOINT}/summary`),

  getOrders: (params: OrderListQueryParams = {}) =>
    apiClient.get<PagedResult<PurchaseOrderRow>>(
      `${ORDERS_ENDPOINT}${buildQuery(params)}`
    ),

  getSupplierReturns: (params: OrderListQueryParams = {}) =>
    apiClient.get<PagedResult<SupplierReturnRow>>(
      `${ORDERS_ENDPOINT}/supplier-returns${buildQuery(params)}`
    ),

  getCustomerReturns: (params: OrderListQueryParams = {}) =>
    apiClient.get<PagedResult<CustomerReturnRow>>(
      `${ORDERS_ENDPOINT}/customer-returns${buildQuery(params)}`
    ),
};
