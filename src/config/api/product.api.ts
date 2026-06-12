import { apiClient } from './client';

export interface ProductItem {
  productId: number;
  sku: string;
  productName: string;
  categoryId: number;
  categoryName: string;
  specificCategoryId: number | null;
  specificCategoryName: string | null;
  supplierId: number | null;
  supplierName: string | null;
  unitPrice: number;
  posPrice: number;
  unitOfMeasurement: string;
  isService: boolean;
  status: string;
  stockQuantity: number;
  reorderLevel: number;
  createdAt: string;
}

export interface ProductPriceHistoryItem {
  historyId: number;
  oldPrice: number | null;
  newPrice: number;
  changedByName: string;
  changedAt: string;
}

export interface ProductDetailsItem extends ProductItem {
  priceHistory: ProductPriceHistoryItem[];
  historyPage: number;
  historySize: number;
  historyTotalItems: number;
  historyTotalPages: number;
}

export interface ProductPageResponse {
  items: ProductItem[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface ProductQueryParams {
  page?: number;
  size?: number;
  categoryId?: number | null;
  status?: 'ALL' | 'Active' | 'Inactive';
  search?: string;
}

export interface ProductPayload {
  productName: string;
  categoryId: number;
  specificCategoryId?: number | null;
  supplierId: number;
  unitOfMeasurement: string;
  status: 'Active' | 'Inactive';
  unitPrice: number;
  posPrice: number;
  initialStock?: number;
  isService?: boolean;
}

export interface ProductBulkImportRowError {
  rowNumber: number;
  column: string;
  productName: string;
  reason: string;
}

export interface ProductBulkImportResult {
  totalRows: number;
  importedCount: number;
  failedCount: number;
  errors: ProductBulkImportRowError[];
}

const PRODUCTS_ENDPOINT = '/products';

export const productApi = {
  getAll: (params: ProductQueryParams = {}) => {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.size) query.set('size', String(params.size));
    if (params.categoryId) query.set('categoryId', String(params.categoryId));
    if (params.status && params.status !== 'ALL') {
      query.set('status', params.status);
    }
    if (params.search && params.search.trim()) {
      query.set('search', params.search.trim());
    }
    const qs = query.toString();
    return apiClient.get<ProductPageResponse>(
      qs ? `${PRODUCTS_ENDPOINT}?${qs}` : PRODUCTS_ENDPOINT
    );
  },

  getById: (productId: number, historyPage = 1, historySize = 10) =>
    apiClient.get<ProductDetailsItem>(
      `${PRODUCTS_ENDPOINT}/${productId}?historyPage=${historyPage}&historySize=${historySize}`
    ),

  create: (payload: ProductPayload) =>
    apiClient.post<ProductItem>(PRODUCTS_ENDPOINT, payload),

  update: (productId: number, payload: ProductPayload) =>
    apiClient.put<ProductItem>(`${PRODUCTS_ENDPOINT}/${productId}`, payload),

  archive: (productId: number) =>
    apiClient.put<void>(`${PRODUCTS_ENDPOINT}/${productId}/archive`),

  moveToTrash: (productId: number) =>
    apiClient.put<void>(`${PRODUCTS_ENDPOINT}/${productId}/trash`),

  downloadTemplate: () =>
    apiClient.getBlob(`${PRODUCTS_ENDPOINT}/import/template`),

  importCsv: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.postFormData<ProductBulkImportResult>(
      `${PRODUCTS_ENDPOINT}/import`,
      formData
    );
  },
};
