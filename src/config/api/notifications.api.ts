import { apiClient } from './client';

export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationCount {
  totalCount: number;
  unreadCount: number;
}

export interface PagedNotificationsResponse {
  items: NotificationItem[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export type NotificationFilter = 'all' | 'unread';

export interface NotificationQueryParams {
  page?: number;
  size?: number;
  filter?: NotificationFilter;
}

function buildQuery(params: NotificationQueryParams): string {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.size) query.set('size', String(params.size));
  if (params.filter) query.set('filter', params.filter);
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

const NOTIFICATIONS_ENDPOINT = '/notifications';

export const notificationsApi = {
  list: (params: NotificationQueryParams = {}) =>
    apiClient.get<PagedNotificationsResponse>(
      `${NOTIFICATIONS_ENDPOINT}${buildQuery(params)}`
    ),

  getCount: () =>
    apiClient.get<NotificationCount>(`${NOTIFICATIONS_ENDPOINT}/count`),

  markRead: (notificationId: number) =>
    apiClient.patch<void>(`${NOTIFICATIONS_ENDPOINT}/${notificationId}/read`),

  markAllRead: () =>
    apiClient.post<void>(`${NOTIFICATIONS_ENDPOINT}/read-all`),

  remove: (notificationId: number) =>
    apiClient.delete<void>(`${NOTIFICATIONS_ENDPOINT}/${notificationId}`),

  clearAll: () => apiClient.delete<void>(NOTIFICATIONS_ENDPOINT),
};
