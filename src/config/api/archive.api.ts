import { apiClient } from './client';

export type ArchiveStage = 'Archived' | 'Deleted';

export interface ArchiveRetentionSetting {
  retentionDays: number;
  autoDeleteEnabled: boolean;
}

export interface ArchivedInventoryItem {
  inventoryId: number;
  productId: number;
  productName: string;
  sku: string;
  categoryName: string;
  supplierName: string | null;
  quantity: number;
  unitOfMeasurement: string;
  status: string;
  updatedAt: string;
  deletedAt: string | null;
  daysRemaining: number | null;
  scheduledDeleteDate: string | null;
}

export interface ArchivedProductItem {
  productId: number;
  sku: string;
  productName: string;
  categoryName: string;
  supplierName: string | null;
  unitPrice: number;
  posPrice: number;
  unitOfMeasurement: string;
  status: string;
  createdAt: string;
  deletedAt: string | null;
  daysRemaining: number | null;
  scheduledDeleteDate: string | null;
}

export interface ArchivedSupplierItem {
  supplierId: number;
  supplierName: string;
  contactNumber: string | null;
  email: string | null;
  address: string | null;
  status: string;
  createdAt: string;
  deletedAt: string | null;
  daysRemaining: number | null;
  scheduledDeleteDate: string | null;
}

export interface ArchivedOrderItem {
  orderId: number;
  orderCode: string;
  supplierName: string;
  expectedDelivery: string | null;
  totalItems: number;
  status: string;
  createdAt: string;
  deletedAt: string | null;
  daysRemaining: number | null;
  scheduledDeleteDate: string | null;
}

export interface ArchivedSupplierReturnItem {
  returnId: number;
  returnCode: string;
  supplierName: string;
  totalItems: number;
  reason: string;
  status: string;
  createdAt: string;
  deletedAt: string | null;
  daysRemaining: number | null;
  scheduledDeleteDate: string | null;
}

export interface ArchivedCustomerReturnItem {
  returnId: number;
  rmaNumber: string;
  invoiceNumber: string;
  returnType: string;
  totalItems: number;
  refundAmount: number;
  status: string;
  returnDate: string;
  createdAt: string;
  deletedAt: string | null;
  daysRemaining: number | null;
  scheduledDeleteDate: string | null;
}

export interface ArchivedMechanicItem {
  mechanicId: number;
  mechanicCode: string;
  fullName: string;
  itemType: 'Mechanic' | 'Service';
  defaultFee: number | null;
  earningsAdjustment: number | null;
  status: string;
  deletedAt: string | null;
  daysRemaining: number | null;
  scheduledDeleteDate: string | null;
}

export interface ArchivedUserItem {
  userId: number;
  userCode: string;
  username: string;
  fullName: string;
  email: string | null;
  roleName: string;
  status: string;
  createdAt: string;
  deletedAt: string | null;
  daysRemaining: number | null;
  scheduledDeleteDate: string | null;
}

export interface ArchivedRoleItem {
  roleId: number;
  roleName: string;
  description: string | null;
  permissionCount: number;
  status: string;
  createdAt: string;
  deletedAt: string | null;
  daysRemaining: number | null;
  scheduledDeleteDate: string | null;
}

export interface PagedArchiveResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface ArchiveListParams {
  stage: ArchiveStage;
  page?: number;
  size?: number;
  search?: string;
}

function buildQuery(params: ArchiveListParams): string {
  const query = new URLSearchParams();
  query.set('stage', params.stage);
  if (params.page) query.set('page', String(params.page));
  if (params.size) query.set('size', String(params.size));
  if (params.search && params.search.trim()) {
    query.set('search', params.search.trim());
  }
  return `?${query.toString()}`;
}

const ARCHIVE_ENDPOINT = '/archive';

export const archiveApi = {
  getRetention: () =>
    apiClient.get<ArchiveRetentionSetting>(`${ARCHIVE_ENDPOINT}/retention`),

  updateRetention: (retentionDays: number) =>
    apiClient.put<ArchiveRetentionSetting>(`${ARCHIVE_ENDPOINT}/retention`, {
      retentionDays,
    }),

  listInventory: (params: ArchiveListParams) =>
    apiClient.get<PagedArchiveResponse<ArchivedInventoryItem>>(
      `${ARCHIVE_ENDPOINT}/inventory${buildQuery(params)}`
    ),

  restoreInventory: (inventoryId: number) =>
    apiClient.put<void>(`${ARCHIVE_ENDPOINT}/inventory/${inventoryId}/restore`),

  moveInventoryToTrash: (inventoryId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/inventory/${inventoryId}/move-to-trash`
    ),

  moveInventoryToArchive: (inventoryId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/inventory/${inventoryId}/move-to-archive`
    ),

  permanentDeleteInventory: (inventoryId: number) =>
    apiClient.delete<void>(
      `${ARCHIVE_ENDPOINT}/inventory/${inventoryId}/permanent`
    ),

  listProducts: (params: ArchiveListParams) =>
    apiClient.get<PagedArchiveResponse<ArchivedProductItem>>(
      `${ARCHIVE_ENDPOINT}/products${buildQuery(params)}`
    ),

  restoreProduct: (productId: number) =>
    apiClient.put<void>(`${ARCHIVE_ENDPOINT}/products/${productId}/restore`),

  moveProductToTrash: (productId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/products/${productId}/move-to-trash`
    ),

  moveProductToArchive: (productId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/products/${productId}/move-to-archive`
    ),

  permanentDeleteProduct: (productId: number) =>
    apiClient.delete<void>(
      `${ARCHIVE_ENDPOINT}/products/${productId}/permanent`
    ),

  listSuppliers: (params: ArchiveListParams) =>
    apiClient.get<PagedArchiveResponse<ArchivedSupplierItem>>(
      `${ARCHIVE_ENDPOINT}/suppliers${buildQuery(params)}`
    ),

  restoreSupplier: (supplierId: number) =>
    apiClient.put<void>(`${ARCHIVE_ENDPOINT}/suppliers/${supplierId}/restore`),

  moveSupplierToTrash: (supplierId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/suppliers/${supplierId}/move-to-trash`
    ),

  moveSupplierToArchive: (supplierId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/suppliers/${supplierId}/move-to-archive`
    ),

  permanentDeleteSupplier: (supplierId: number) =>
    apiClient.delete<void>(
      `${ARCHIVE_ENDPOINT}/suppliers/${supplierId}/permanent`
    ),

  listOrders: (params: ArchiveListParams) =>
    apiClient.get<PagedArchiveResponse<ArchivedOrderItem>>(
      `${ARCHIVE_ENDPOINT}/orders${buildQuery(params)}`
    ),

  restoreOrder: (orderId: number) =>
    apiClient.put<void>(`${ARCHIVE_ENDPOINT}/orders/${orderId}/restore`),

  moveOrderToTrash: (orderId: number) =>
    apiClient.put<void>(`${ARCHIVE_ENDPOINT}/orders/${orderId}/move-to-trash`),

  moveOrderToArchive: (orderId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/orders/${orderId}/move-to-archive`
    ),

  permanentDeleteOrder: (orderId: number) =>
    apiClient.delete<void>(`${ARCHIVE_ENDPOINT}/orders/${orderId}/permanent`),

  listSupplierReturns: (params: ArchiveListParams) =>
    apiClient.get<PagedArchiveResponse<ArchivedSupplierReturnItem>>(
      `${ARCHIVE_ENDPOINT}/supplier-returns${buildQuery(params)}`
    ),

  restoreSupplierReturn: (returnId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/supplier-returns/${returnId}/restore`
    ),

  moveSupplierReturnToTrash: (returnId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/supplier-returns/${returnId}/move-to-trash`
    ),

  moveSupplierReturnToArchive: (returnId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/supplier-returns/${returnId}/move-to-archive`
    ),

  permanentDeleteSupplierReturn: (returnId: number) =>
    apiClient.delete<void>(
      `${ARCHIVE_ENDPOINT}/supplier-returns/${returnId}/permanent`
    ),

  listCustomerReturns: (params: ArchiveListParams) =>
    apiClient.get<PagedArchiveResponse<ArchivedCustomerReturnItem>>(
      `${ARCHIVE_ENDPOINT}/customer-returns${buildQuery(params)}`
    ),

  restoreCustomerReturn: (returnId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/customer-returns/${returnId}/restore`
    ),

  moveCustomerReturnToTrash: (returnId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/customer-returns/${returnId}/move-to-trash`
    ),

  moveCustomerReturnToArchive: (returnId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/customer-returns/${returnId}/move-to-archive`
    ),

  permanentDeleteCustomerReturn: (returnId: number) =>
    apiClient.delete<void>(
      `${ARCHIVE_ENDPOINT}/customer-returns/${returnId}/permanent`
    ),

  listServices: (params: ArchiveListParams) =>
    apiClient.get<PagedArchiveResponse<ArchivedMechanicItem>>(
      `${ARCHIVE_ENDPOINT}/services${buildQuery(params)}`
    ),

  restoreService: (mechanicId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/services/${mechanicId}/restore`
    ),

  moveServiceToTrash: (mechanicId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/services/${mechanicId}/move-to-trash`
    ),

  moveServiceToArchive: (mechanicId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/services/${mechanicId}/move-to-archive`
    ),

  permanentDeleteService: (mechanicId: number) =>
    apiClient.delete<void>(
      `${ARCHIVE_ENDPOINT}/services/${mechanicId}/permanent`
    ),

  restoreServiceCatalogItem: (serviceId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/service-catalog/${serviceId}/restore`
    ),

  moveServiceCatalogItemToTrash: (serviceId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/service-catalog/${serviceId}/move-to-trash`
    ),

  moveServiceCatalogItemToArchive: (serviceId: number) =>
    apiClient.put<void>(
      `${ARCHIVE_ENDPOINT}/service-catalog/${serviceId}/move-to-archive`
    ),

  permanentDeleteServiceCatalogItem: (serviceId: number) =>
    apiClient.delete<void>(
      `${ARCHIVE_ENDPOINT}/service-catalog/${serviceId}/permanent`
    ),

  listUsers: (params: ArchiveListParams) =>
    apiClient.get<PagedArchiveResponse<ArchivedUserItem>>(
      `${ARCHIVE_ENDPOINT}/users${buildQuery(params)}`
    ),

  restoreUser: (userId: number) =>
    apiClient.put<void>(`${ARCHIVE_ENDPOINT}/users/${userId}/restore`),

  moveUserToTrash: (userId: number) =>
    apiClient.put<void>(`${ARCHIVE_ENDPOINT}/users/${userId}/move-to-trash`),

  moveUserToArchive: (userId: number) =>
    apiClient.put<void>(`${ARCHIVE_ENDPOINT}/users/${userId}/move-to-archive`),

  permanentDeleteUser: (userId: number) =>
    apiClient.delete<void>(`${ARCHIVE_ENDPOINT}/users/${userId}/permanent`),

  listRoles: (params: ArchiveListParams) =>
    apiClient.get<PagedArchiveResponse<ArchivedRoleItem>>(
      `${ARCHIVE_ENDPOINT}/roles${buildQuery(params)}`
    ),

  restoreRole: (roleId: number) =>
    apiClient.put<void>(`${ARCHIVE_ENDPOINT}/roles/${roleId}/restore`),

  moveRoleToTrash: (roleId: number) =>
    apiClient.put<void>(`${ARCHIVE_ENDPOINT}/roles/${roleId}/move-to-trash`),

  moveRoleToArchive: (roleId: number) =>
    apiClient.put<void>(`${ARCHIVE_ENDPOINT}/roles/${roleId}/move-to-archive`),

  permanentDeleteRole: (roleId: number) =>
    apiClient.delete<void>(`${ARCHIVE_ENDPOINT}/roles/${roleId}/permanent`),
};
