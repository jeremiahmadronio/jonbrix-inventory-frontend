import type { AuthUser } from './auth.api';
import { apiClient } from './client';

export interface ProfileActivityItem {
  logId: number;
  action: string;
  details: string | null;
  createdAt: string;
}

export interface ProfileResponse {
  user: AuthUser;
  recentActivity: ProfileActivityItem[];
}

export interface UpdateProfilePayload {
  fullName: string;
  email?: string;
  address?: string;
}

export interface MfaSetupResponse {
  secret: string;
  otpauthUrl: string;
  issuer: string;
  accountName: string;
}

export interface EnableMfaPayload {
  secret: string;
  code: string;
}

export interface DisableMfaPayload {
  currentPassword: string;
}

const PROFILE_ENDPOINT = '/profile';

export const profileApi = {
  getProfile: () => apiClient.get<ProfileResponse>(PROFILE_ENDPOINT),

  updateProfile: (payload: UpdateProfilePayload) =>
    apiClient.put<AuthUser>(PROFILE_ENDPOINT, payload),

  updateAvatar: (avatarDataUrl: string | null) =>
    apiClient.put<AuthUser>(`${PROFILE_ENDPOINT}/avatar`, { avatarDataUrl }),

  setupMfa: () =>
    apiClient.post<MfaSetupResponse>(`${PROFILE_ENDPOINT}/mfa/setup`),

  enableMfa: (payload: EnableMfaPayload) =>
    apiClient.post<AuthUser>(`${PROFILE_ENDPOINT}/mfa/enable`, payload),

  disableMfa: (payload: DisableMfaPayload) =>
    apiClient.post<AuthUser>(`${PROFILE_ENDPOINT}/mfa/disable`, payload),
};
