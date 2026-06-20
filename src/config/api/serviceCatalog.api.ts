import { apiClient } from './client';

export interface ServiceCatalogItem {
  serviceId: number;
  sku: string;
  serviceName: string;
  defaultFee: number;
  status: string;
  createdAt: string;
}

export interface PagedServicesResponse {
  items: ServiceCatalogItem[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface ServiceCatalogQuery {
  page?: number;
  size?: number;
  includeInactive?: boolean;
  search?: string;
}

export interface ServiceCatalogPayload {
  serviceName: string;
  defaultFee: number;
  status: 'Active' | 'Inactive';
}

function buildQuery(params: ServiceCatalogQuery): string {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.size) query.set('size', String(params.size));
  if (params.includeInactive !== undefined) {
    query.set('includeInactive', String(params.includeInactive));
  }
  if (params.search && params.search.trim()) {
    query.set('search', params.search.trim());
  }
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

const SERVICES_ENDPOINT = '/services';

export const serviceCatalogApi = {
  listServices: (params: ServiceCatalogQuery = {}) =>
    apiClient.get<PagedServicesResponse>(
      `${SERVICES_ENDPOINT}${buildQuery(params)}`
    ),

  createService: (payload: ServiceCatalogPayload) =>
    apiClient.post<ServiceCatalogItem>(SERVICES_ENDPOINT, payload),

  updateService: (serviceId: number, payload: ServiceCatalogPayload) =>
    apiClient.put<ServiceCatalogItem>(
      `${SERVICES_ENDPOINT}/${serviceId}`,
      payload
    ),

  archiveService: (serviceId: number) =>
    apiClient.put<void>(`${SERVICES_ENDPOINT}/${serviceId}/archive`),

  trashService: (serviceId: number) =>
    apiClient.put<void>(`${SERVICES_ENDPOINT}/${serviceId}/trash`),
};
