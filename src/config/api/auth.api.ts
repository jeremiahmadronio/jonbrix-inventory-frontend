import { STORAGE_KEYS } from "../constants";
import { apiClient } from "./client";

export interface AuthUser {
  userId: number;
  username: string;
  fullName: string;
  employeeCode: string | null;
  email: string | null;
  address?: string | null;
  role: string;
  avatarUrl: string | null;
  isRootAdmin: boolean;
  mustChangePassword?: boolean;
  totpEnabled?: boolean;
  permissions: Record<string, string[]>;
}

export interface ChangePasswordPayload {
  currentPassword?: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ForgotPasswordPayload {
  username: string;
  email: string;
}

export interface VerifyResetCodePayload {
  username: string;
  email: string;
  code: string;
}

export interface VerifyResetCodeResult {
  resetToken: string;
  expiresInMinutes: number;
}

export interface ResetPasswordPayload {
  resetToken: string;
  newPassword: string;
  confirmPassword: string;
}

export interface LoginPayload {
  username: string;
  password: string;
  forceDisconnect?: boolean;
  totpCode?: string;
}

export interface LoginResponse {
  accessToken: string | null;
  sessionToken: string | null;
  mustChangePassword: boolean;
  totpEnabled: boolean;
  requiresTotp?: boolean;
  user: AuthUser | null;
}

/** Returns a stable browser device identifier for single-session enforcement. */
export function getDeviceId(): string {
  try {
    let id = localStorage.getItem(STORAGE_KEYS.DEVICE_ID);
    if (!id) {
      id = `dev_${Math.random().toString(36).substring(2, 12)}_${Date.now().toString(36)}`;
      localStorage.setItem(STORAGE_KEYS.DEVICE_ID, id);
    }
    return id;
  } catch {
    return "unknown_device";
  }
}

const AUTH_ENDPOINT = "/auth";

/** Authentication & active session endpoints backed by /api/auth. */
export const authApi = {
  login: (payload: LoginPayload) =>
    apiClient.post<LoginResponse>(`${AUTH_ENDPOINT}/login`, payload, {
      headers: {
        "X-Device-Id": getDeviceId(),
      },
    }),

  me: () => apiClient.get<AuthUser>(`${AUTH_ENDPOINT}/me`),

  logout: (reason?: string) =>
    apiClient.post<void>(`${AUTH_ENDPOINT}/logout`, reason ? { reason } : {}),

  heartbeat: () => apiClient.post<void>(`${AUTH_ENDPOINT}/heartbeat`),

  changePassword: (payload: ChangePasswordPayload) =>
    apiClient.post<AuthUser>(`${AUTH_ENDPOINT}/change-password`, payload),

  forgotPassword: (payload: ForgotPasswordPayload) =>
    apiClient.post<void>(`${AUTH_ENDPOINT}/forgot-password`, payload),

  verifyResetCode: (payload: VerifyResetCodePayload) =>
    apiClient.post<VerifyResetCodeResult>(
      `${AUTH_ENDPOINT}/verify-reset-code`,
      payload,
    ),

  resetPassword: (payload: ResetPasswordPayload) =>
    apiClient.post<void>(`${AUTH_ENDPOINT}/reset-password`, payload),
};
