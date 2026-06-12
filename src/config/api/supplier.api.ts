import { apiClient } from './client';

export interface SupplierItem {
  supplierId: number;
  supplierName: string;
  address: string | null;
  email: string | null;
  contactNumber: string | null;
  status: string;
  productCount: number;
  createdAt: string;
}

export interface SupplierPageSummary {
  totalSuppliers: number;
  activeSuppliers: number;
  inactiveSuppliers: number;
  totalLinkedProducts: number;
}

export interface SupplierPageResponse {
  items: SupplierItem[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
  summary: SupplierPageSummary;
}

export interface SupplierQueryParams {
  page?: number;
  size?: number;
  status?: 'ALL' | 'Active' | 'Inactive';
  search?: string;
}

export interface SupplierProductSummary {
  productId: number;
  sku: string;
  productName: string;
  categoryName: string | null;
  specificCategoryName: string | null;
  unitPrice: number;
  posPrice: number;
  unitOfMeasurement: string;
  status: string;
}

export interface SupplierDetailsItem extends SupplierItem {
  products: SupplierProductSummary[];
}

export interface SupplierPayload {
  supplierName: string;
  address?: string | null;
  email?: string | null;
  contactNumber?: string | null;
  status?: 'Active' | 'Inactive';
}

const SUPPLIERS_ENDPOINT = '/suppliers';

export const supplierApi = {
  getAll: (params: SupplierQueryParams = {}) => {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.size) query.set('size', String(params.size));
    if (params.status && params.status !== 'ALL') {
      query.set('status', params.status);
    }
    if (params.search && params.search.trim()) {
      query.set('search', params.search.trim());
    }
    const qs = query.toString();
    return apiClient.get<SupplierPageResponse>(
      qs ? `${SUPPLIERS_ENDPOINT}?${qs}` : SUPPLIERS_ENDPOINT
    );
  },

  getOptions: () => apiClient.get<SupplierItem[]>(`${SUPPLIERS_ENDPOINT}/options`),

  getById: (supplierId: number) =>
    apiClient.get<SupplierDetailsItem>(`${SUPPLIERS_ENDPOINT}/${supplierId}`),

  create: (payload: SupplierPayload) =>
    apiClient.post<SupplierItem>(SUPPLIERS_ENDPOINT, payload),

  update: (supplierId: number, payload: SupplierPayload) =>
    apiClient.put<SupplierItem>(`${SUPPLIERS_ENDPOINT}/${supplierId}`, payload),

  archive: (supplierId: number) =>
    apiClient.put<void>(`${SUPPLIERS_ENDPOINT}/${supplierId}/archive`),

  moveToTrash: (supplierId: number) =>
    apiClient.put<void>(`${SUPPLIERS_ENDPOINT}/${supplierId}/trash`),
};
