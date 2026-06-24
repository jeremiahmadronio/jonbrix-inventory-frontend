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

export interface PurchaseOrderItemDetail {
  itemId: number;
  productId: number;
  sku: string;
  productName: string;
  unitOfMeasurement: string;
  quantity: number;
  purchaseUnit: string;
  conversionRate: number;
  totalBaseUnits: number;
  unitPrice: number;
  lineTotal: number;
}

export interface PurchaseOrderDetails {
  orderId: number;
  orderCode: string;
  supplierId: number;
  supplierName: string;
  status: string;
  expectedDelivery: string | null;
  notes: string | null;
  createdByName: string;
  createdAt: string;
  voidedByName: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  totalItems: number;
  totalBaseUnits: number;
  totalAmount: number;
  items: PurchaseOrderItemDetail[];
}

export interface CreatePurchaseOrderItemPayload {
  productId: number;
  quantity: number;
  purchaseUnit: string;
  conversionRate: number;
  unitPrice: number;
}

export interface CreatePurchaseOrderPayload {
  supplierId: number;
  expectedDelivery: string;
  notes?: string | null;
  items: CreatePurchaseOrderItemPayload[];
}

export interface SupplierReturnDetails {
  returnId: number;
  returnCode: string;
  supplierId: number;
  supplierName: string;
  status: string;
  reason: string;
  bypassInventory: boolean;
  approvedByName: string | null;
  createdAt: string;
  resolvedAt: string | null;
  totalItems: number;
  items: {
    itemId: number;
    productId: number;
    sku: string;
    productName: string;
    unitOfMeasurement: string;
    quantity: number;
  }[];
}

export interface CreateSupplierReturnPayload {
  supplierId: number;
  reason: string;
  bypassInventory?: boolean;
  items: { productId: number; quantity: number }[];
}

export interface ReturnableInvoiceOption {
  invoiceId: number;
  invoiceNumber: string;
  invoiceDate: string;
  items: {
    productId: number;
    sku: string;
    productName: string;
    unitOfMeasurement: string;
    quantity: number;
    unitPrice: number;
  }[];
}

export interface CustomerReturnDetails {
  returnId: number;
  rmaNumber: string;
  invoiceId: number | null;
  invoiceNumber: string;
  returnDate: string;
  returnType: string;
  status: string;
  reason: string | null;
  refundAmount: number;
  createdAt: string;
  totalItems: number;
  items: {
    itemId: number;
    productId: number;
    sku: string;
    productName: string;
    unitOfMeasurement: string;
    quantity: number;
    isDefective: boolean;
    isDamaged: boolean;
  }[];
}

export interface CreateCustomerReturnPayload {
  invoiceId: number;
  returnType: 'Refund' | 'Exchange';
  reason: string;
  refundAmount: number;
  autoApprove?: boolean;
  items: {
    productId: number;
    quantity: number;
    isDefective: boolean;
    isDamaged: boolean;
  }[];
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

  getOrderById: (orderId: number) =>
    apiClient.get<PurchaseOrderDetails>(`${ORDERS_ENDPOINT}/${orderId}`),

  createOrder: (payload: CreatePurchaseOrderPayload) =>
    apiClient.post<PurchaseOrderDetails>(ORDERS_ENDPOINT, payload),

  receiveOrder: (orderId: number) =>
    apiClient.put<PurchaseOrderDetails>(`${ORDERS_ENDPOINT}/${orderId}/receive`),

  voidOrder: (orderId: number, reason: string) =>
    apiClient.put<PurchaseOrderDetails>(`${ORDERS_ENDPOINT}/${orderId}/void`, {
      reason,
    }),

  archiveOrder: (orderId: number) =>
    apiClient.put<void>(`${ORDERS_ENDPOINT}/${orderId}/archive`),

  moveOrderToTrash: (orderId: number) =>
    apiClient.put<void>(`${ORDERS_ENDPOINT}/${orderId}/trash`),

  // Supplier Returns
  getSupplierReturnById: (returnId: number) =>
    apiClient.get<SupplierReturnDetails>(
      `${ORDERS_ENDPOINT}/supplier-returns/${returnId}`
    ),

  createSupplierReturn: (payload: CreateSupplierReturnPayload) =>
    apiClient.post<SupplierReturnDetails>(
      `${ORDERS_ENDPOINT}/supplier-returns`,
      payload
    ),

  approveSupplierReturn: (returnId: number) =>
    apiClient.put<SupplierReturnDetails>(
      `${ORDERS_ENDPOINT}/supplier-returns/${returnId}/approve`
    ),

  rejectSupplierReturn: (returnId: number) =>
    apiClient.put<SupplierReturnDetails>(
      `${ORDERS_ENDPOINT}/supplier-returns/${returnId}/reject`
    ),

  archiveSupplierReturn: (returnId: number) =>
    apiClient.put<void>(
      `${ORDERS_ENDPOINT}/supplier-returns/${returnId}/archive`
    ),

  moveSupplierReturnToTrash: (returnId: number) =>
    apiClient.put<void>(
      `${ORDERS_ENDPOINT}/supplier-returns/${returnId}/trash`
    ),

  // Customer Returns
  getReturnableInvoices: () =>
    apiClient.get<ReturnableInvoiceOption[]>(
      `${ORDERS_ENDPOINT}/customer-returns/invoices`
    ),

  getCustomerReturnById: (returnId: number) =>
    apiClient.get<CustomerReturnDetails>(
      `${ORDERS_ENDPOINT}/customer-returns/${returnId}`
    ),

  createCustomerReturn: (payload: CreateCustomerReturnPayload) =>
    apiClient.post<CustomerReturnDetails>(
      `${ORDERS_ENDPOINT}/customer-returns`,
      payload
    ),

  approveCustomerReturn: (returnId: number) =>
    apiClient.put<CustomerReturnDetails>(
      `${ORDERS_ENDPOINT}/customer-returns/${returnId}/approve`
    ),

  rejectCustomerReturn: (returnId: number) =>
    apiClient.put<CustomerReturnDetails>(
      `${ORDERS_ENDPOINT}/customer-returns/${returnId}/reject`
    ),

  archiveCustomerReturn: (returnId: number) =>
    apiClient.put<void>(
      `${ORDERS_ENDPOINT}/customer-returns/${returnId}/archive`
    ),

  moveCustomerReturnToTrash: (returnId: number) =>
    apiClient.put<void>(
      `${ORDERS_ENDPOINT}/customer-returns/${returnId}/trash`
    ),
};
