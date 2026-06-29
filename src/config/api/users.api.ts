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
};
