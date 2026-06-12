import { apiClient } from './client';

export type StockStatusFilter = 'ALL' | 'NORMAL' | 'LOW' | 'OUT';
export type InventoryAdjustmentType = 'NONE' | 'RESTOCK' | 'DEDUCT' | 'SET_ACTUAL';

export interface InventoryItem {
  inventoryId: number;
  productId: number;
  sku: string;
  productName: string;
  categoryId: number;
  categoryName: string;
  specificCategoryName: string | null;
  supplierName: string | null;
  unitOfMeasurement: string;
  unitPrice: number;
  posPrice: number;
  quantity: number;
  expected: number;
  actual: number;
  reorderLevel: number;
  stockStatus: 'Normal Stock' | 'Low Stock' | 'Out of Stock' | string;
  updatedAt: string;
}

export interface InventoryStockEventItem {
  eventId: number;
  eventType: string;
  quantityBefore: number;
  quantityAfter: number;
  actualBefore: number;
  actualAfter: number;
  referenceType: string | null;
  referenceId: string | null;
  reason: string | null;
  createdByName: string;
  createdAt: string;
}

export interface InventoryDetailsItem extends InventoryItem {
  events: InventoryStockEventItem[];
  eventPage: number;
  eventSize: number;
  eventTotalItems: number;
  eventTotalPages: number;
}

export interface InventoryPageSummary {
  totalItems: number;
  normalStock: number;
  lowStock: number;
  outOfStock: number;
}

export interface InventoryPageResponse {
  items: InventoryItem[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
  summary: InventoryPageSummary;
}

export interface InventoryQueryParams {
  page?: number;
  size?: number;
  categoryId?: number | null;
  stockStatus?: StockStatusFilter;
  search?: string;
}

export interface InventoryAdjustPayload {
  adjustmentType: InventoryAdjustmentType;
  quantity?: number;
  reorderLevel: number;
  reason?: string;
}

export interface InventoryBulkAdjustItemPayload {
  inventoryId: number;
  adjustmentType: 'RESTOCK' | 'DEDUCT';
  quantity: number;
  reason: string;
}

export interface InventoryBulkAdjustPayload {
  items: InventoryBulkAdjustItemPayload[];
}

const INVENTORY_ENDPOINT = '/inventory';

export const inventoryApi = {
  getAll: (params: InventoryQueryParams = {}) => {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.size) query.set('size', String(params.size));
    if (params.categoryId) query.set('categoryId', String(params.categoryId));
    if (params.stockStatus && params.stockStatus !== 'ALL') {
      query.set('stockStatus', params.stockStatus);
    }
    if (params.search && params.search.trim()) {
      query.set('search', params.search.trim());
    }
    const qs = query.toString();
    return apiClient.get<InventoryPageResponse>(
      qs ? `${INVENTORY_ENDPOINT}?${qs}` : INVENTORY_ENDPOINT
    );
  },

  getById: (inventoryId: number, eventPage = 1, eventSize = 10) =>
    apiClient.get<InventoryDetailsItem>(
      `${INVENTORY_ENDPOINT}/${inventoryId}?eventPage=${eventPage}&eventSize=${eventSize}`
    ),

  adjust: (inventoryId: number, payload: InventoryAdjustPayload) =>
    apiClient.put<InventoryItem>(
      `${INVENTORY_ENDPOINT}/${inventoryId}/adjust`,
      payload
    ),

  archive: (inventoryId: number) =>
    apiClient.put<void>(`${INVENTORY_ENDPOINT}/${inventoryId}/archive`),

  moveToTrash: (inventoryId: number) =>
    apiClient.put<void>(`${INVENTORY_ENDPOINT}/${inventoryId}/trash`),

  bulkAdjust: (payload: InventoryBulkAdjustPayload) =>
    apiClient.post<number>(`${INVENTORY_ENDPOINT}/bulk-adjust`, payload),
};
