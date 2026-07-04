import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  authApi,
  type AuthUser,
  type LoginPayload,
  type LoginResponse,
} from '../config/api/auth.api';
import { ApiClientError } from '../config/api/client';
import { STORAGE_KEYS } from '../config/constants';
import { AuthContext } from './authContextValue';

function loadStoredUser(): AuthUser | null {
  try {
    const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    const raw = localStorage.getItem(STORAGE_KEYS.AUTH_USER);
    if (!token || !raw) return null;
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

function persistSession(accessToken: string, user: AuthUser) {
  localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
  localStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(user));
}

function clearStoredSession() {
  localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
}

/** Provides JWT authentication state, session hydration, heartbeat, and logout actions. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(loadStoredUser);
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    const hasToken = Boolean(localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN));
    return hasToken && !loadStoredUser();
  });

  const refreshUser = useCallback(async () => {
    const res = await authApi.me();
    if (!res.data) {
      throw new Error('Empty user profile response');
    }
    localStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(res.data));
    setUser(res.data);
  }, []);

  // Verify existing JWT with backend on initial app load
  useEffect(() => {
    const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    if (!token) {
      return;
    }

    let cancelled = false;
    authApi
      .me()
      .then((res) => {
        if (cancelled) return;
        if (res.data) {
          localStorage.setItem(
            STORAGE_KEYS.AUTH_USER,
            JSON.stringify(res.data)
          );
          setUser(res.data);
        } else {
          clearStoredSession();
          setUser(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        // Clear session if token is invalid/expired/deactivated; keep cached user only on offline error
        if (
          err instanceof ApiClientError &&
          (err.status === 401 || err.status === 403)
        ) {
          clearStoredSession();
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Maintain active session heartbeat while logged in
  useEffect(() => {
    if (!user) return;

    authApi.heartbeat().catch(() => {});
    const interval = window.setInterval(() => {
      authApi.heartbeat().catch(() => {});
    }, 45000);

    return () => window.clearInterval(interval);
  }, [user]);

  const login = useCallback(
    async (payload: LoginPayload): Promise<LoginResponse> => {
      const res = await authApi.login(payload);
      if (!res.data) {
        throw new Error('Invalid login response from server');
      }
      if (res.data.requiresTotp) {
        return res.data;
      }
      if (!res.data.accessToken || !res.data.user) {
        throw new Error('Invalid login response from server');
      }
      persistSession(res.data.accessToken, res.data.user);
      setUser(res.data.user);
      return res.data;
    },
    []
  );

  const logout = useCallback(async (reason = 'Manual logout') => {
    try {
      if (localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN)) {
        await authApi.logout(reason);
      }
    } catch {
      // Ignore network/token errors during logout
    } finally {
      clearStoredSession();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
