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
  getAll: () => apiClient.get<SupplierItem[]>(SUPPLIERS_ENDPOINT),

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
