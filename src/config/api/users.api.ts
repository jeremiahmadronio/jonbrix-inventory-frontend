import { apiClient } from './client';

export interface UserSummary {
  totalUsers: number;
  loggedInToday: number;
  totalRoles: number;
  adminUsers: number;
  roleNames: string[];
}

export interface UserListItem {
  userId: number;
  userCode: string;
  username: string;
  fullName: string;
  email: string | null;
  roleId: number | null;
  roleName: string;
  status: string;
  isLocked: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface PagedUsersResponse {
  items: UserListItem[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface UsersQueryParams {
  page?: number;
  size?: number;
  role?: string;
  search?: string;
}

export interface CreateUserPayload {
  username: string;
  fullName: string;
  email: string;
  roleId: number;
}

export interface UpdateUserPayload {
  username: string;
  fullName: string;
  email?: string | null;
  roleId: number;
}

export interface PermissionActionItem {
  id: string;
  name: string;
}

export interface PermissionModuleItem {
  id: string;
  name: string;
  actions: PermissionActionItem[];
}

export interface RoleModulePermission {
  module: string;
  actions: string[];
}

export interface RoleItem {
  roleId: number;
  name: string;
  description: string | null;
  isSystemAdmin: boolean;
  userCount: number;
  permissions: RoleModulePermission[];
}

export interface SaveRolePayload {
  name: string;
  description?: string | null;
  permissions: RoleModulePermission[];
}

function buildQuery(params: UsersQueryParams): string {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.size) query.set('size', String(params.size));
  if (params.role && params.role !== 'ALL') {
    query.set('role', params.role);
  }
  if (params.search && params.search.trim()) {
    query.set('search', params.search.trim());
  }
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

export const usersApi = {
  getSummary: () => apiClient.get<UserSummary>('/users/summary'),

  listUsers: (params: UsersQueryParams = {}) =>
    apiClient.get<PagedUsersResponse>(`/users${buildQuery(params)}`),

  createUser: (payload: CreateUserPayload) =>
    apiClient.post<UserListItem>('/users', payload),

  updateUser: (userId: number, payload: UpdateUserPayload) =>
    apiClient.put<UserListItem>(`/users/${userId}`, payload),

  archiveUser: (userId: number) =>
    apiClient.put<void>(`/users/${userId}/archive`),

  resetPassword: (userId: number) =>
    apiClient.post<void>(`/users/${userId}/reset-password`),

  lockUser: (userId: number) =>
    apiClient.put<UserListItem>(`/users/${userId}/lock`),

  unlockUser: (userId: number) =>
    apiClient.put<UserListItem>(`/users/${userId}/unlock`),

  deleteUser: (userId: number) => apiClient.delete<void>(`/users/${userId}`),
};

export const rolesApi = {
  getPermissionCatalog: () =>
    apiClient.get<PermissionModuleItem[]>('/roles/permissions'),

  listRoles: () => apiClient.get<RoleItem[]>('/roles'),

  createRole: (payload: SaveRolePayload) =>
    apiClient.post<RoleItem>('/roles', payload),

  updateRole: (roleId: number, payload: SaveRolePayload) =>
    apiClient.put<RoleItem>(`/roles/${roleId}`, payload),

  archiveRole: (roleId: number) =>
    apiClient.put<void>(`/roles/${roleId}/archive`),

  deleteRole: (roleId: number) => apiClient.delete<void>(`/roles/${roleId}`),
};
