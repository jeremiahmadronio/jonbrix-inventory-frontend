import { apiClient } from './client';

export interface AuditLogSummary {
  totalEvents: number;
  todayEvents: number;
  uniqueUsers: number;
  criticalEvents: number;
  actions: string[];
  entityTypes: string[];
}

export interface AuditLogItem {
  logId: number;
  logCode: string;
  fullName: string;
  username: string;
  roleName: string;
  action: string;
  entityType: string;
  entityId: number | null;
  details: string;
  createdAt: string;
}

export interface PagedAuditLogsResponse {
  items: AuditLogItem[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface AuditLogQueryParams {
  page?: number;
  size?: number;
  action?: string;
  entityType?: string;
  fromDate?: string;
  toDate?: string;
  search?: string;
}

function buildQuery(params: AuditLogQueryParams): string {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.size) query.set('size', String(params.size));
  if (params.action && params.action !== 'ALL') {
    query.set('action', params.action);
  }
  if (params.entityType && params.entityType !== 'ALL') {
    query.set('entityType', params.entityType);
  }
  if (params.fromDate) query.set('fromDate', params.fromDate);
  if (params.toDate) query.set('toDate', params.toDate);
  if (params.search && params.search.trim()) {
    query.set('search', params.search.trim());
  }
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

const AUDIT_LOGS_ENDPOINT = '/audit-logs';

export const auditLogApi = {
  getSummary: () =>
    apiClient.get<AuditLogSummary>(`${AUDIT_LOGS_ENDPOINT}/summary`),

  listLogs: (params: AuditLogQueryParams = {}) =>
    apiClient.get<PagedAuditLogsResponse>(
      `${AUDIT_LOGS_ENDPOINT}${buildQuery(params)}`
    ),

  getLogDetails: (logId: number) =>
    apiClient.get<AuditLogItem>(`${AUDIT_LOGS_ENDPOINT}/${logId}`),
};
