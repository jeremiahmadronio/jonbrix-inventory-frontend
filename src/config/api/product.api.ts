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

  getById: (productId: number) =>
    apiClient.get<ProductDetailsItem>(`${PRODUCTS_ENDPOINT}/${productId}`),

  create: (payload: ProductPayload) =>
    apiClient.post<ProductItem>(PRODUCTS_ENDPOINT, payload),

  update: (productId: number, payload: ProductPayload) =>
    apiClient.put<ProductItem>(`${PRODUCTS_ENDPOINT}/${productId}`, payload),

  archive: (productId: number) =>
    apiClient.put<void>(`${PRODUCTS_ENDPOINT}/${productId}/archive`),

  moveToTrash: (productId: number) =>
    apiClient.put<void>(`${PRODUCTS_ENDPOINT}/${productId}/trash`),
};
