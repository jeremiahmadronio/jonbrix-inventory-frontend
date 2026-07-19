import { apiClient } from './client';

export interface MechanicSummary {
  totalServiceRevenue: number;
  mechanicPayouts: number;
  storeRevenue: number;
  activeMechanics: number;
  mechanicSharePercent: number;
  storeSharePercent: number;
}

export interface MechanicRow {
  mechanicId: number;
  fullName: string;
  totalSales: number;
  mechanicShare: number;
  storeShare: number;
  adjustment: number;
  totalEarnings: number;
  totalPaidOut: number;
  remainingBalance: number;
  status: string;
}

export interface PagedMechanicsResponse {
  items: MechanicRow[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface MechanicListParams {
  page?: number;
  size?: number;
  includeInactive?: boolean;
  search?: string;
}

export interface MechanicPayload {
  fullName: string;
  status: 'Active' | 'Inactive';
}

export interface MechanicPayoutItem {
  payoutId: number;
  mechanicId: number;
  mechanicName: string;
  amount: number;
  notes: string | null;
  processedByName: string;
  payoutDate: string;
}

export interface MechanicPayoutHistory {
  mechanicId: number;
  mechanicName: string;
  totalEarnings: number;
  totalPaidOut: number;
  remainingBalance: number;
  payouts: MechanicPayoutItem[];
}

export interface RecordMechanicPayoutPayload {
  amount: number;
  notes?: string;
}

function buildQuery(params: MechanicListParams): string {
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

const MECHANICS_ENDPOINT = '/mechanics';

export const mechanicApi = {
  getSummary: () =>
    apiClient.get<MechanicSummary>(`${MECHANICS_ENDPOINT}/summary`),

  listMechanics: (params: MechanicListParams = {}) =>
    apiClient.get<PagedMechanicsResponse>(
      `${MECHANICS_ENDPOINT}${buildQuery(params)}`
    ),

  createMechanic: (payload: MechanicPayload) =>
    apiClient.post<MechanicRow>(MECHANICS_ENDPOINT, payload),

  updateMechanic: (mechanicId: number, payload: MechanicPayload) =>
    apiClient.put<MechanicRow>(`${MECHANICS_ENDPOINT}/${mechanicId}`, payload),

  archiveMechanic: (mechanicId: number) =>
    apiClient.put<void>(`${MECHANICS_ENDPOINT}/${mechanicId}/archive`),

  trashMechanic: (mechanicId: number) =>
    apiClient.put<void>(`${MECHANICS_ENDPOINT}/${mechanicId}/trash`),

  updateServiceSplit: (mechanicSharePercent: number) =>
    apiClient.put<MechanicSummary>(`${MECHANICS_ENDPOINT}/settings/split`, {
      mechanicSharePercent,
    }),

  getPayoutHistory: (mechanicId: number) =>
    apiClient.get<MechanicPayoutHistory>(
      `${MECHANICS_ENDPOINT}/${mechanicId}/payouts`
    ),

  recordPayout: (mechanicId: number, payload: RecordMechanicPayoutPayload) =>
    apiClient.post<MechanicPayoutItem>(
      `${MECHANICS_ENDPOINT}/${mechanicId}/payouts`,
      payload
    ),
};
