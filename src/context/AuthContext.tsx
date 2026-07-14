import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  authApi,
  type AuthUser,
  type LoginPayload,
  type LoginResponse,
} from "../config/api/auth.api";
import { ApiClientError, setUnauthorizedHandler } from "../config/api/client";
import { clearForecastingCaches } from "../config/api/forecasting.api";
import { settingsApi, type SystemSettings } from "../config/api/settings.api";
import { STORAGE_KEYS } from "../config/constants";
import { AuthContext } from "./authContextValue";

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
  clearForecastingCaches();
}

/** Provides JWT authentication state, session hydration, heartbeat, and logout actions. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [user, setUser] = useState<AuthUser | null>(loadStoredUser);
  // Block guard decisions until any stored token is verified against the backend,
  // so a stale token can never auto-redirect away from the login page.
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    Boolean(localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN)),
  );
  const [idleTimeoutMinutes, setIdleTimeoutMinutes] = useState<number>(30);
  const lastActivityRef = useRef<number>(0);
  const idleLogoutTriggeredRef = useRef<boolean>(false);

  const refreshUser = useCallback(async () => {
    const res = await authApi.me();
    if (!res.data) {
      throw new Error("Empty user profile response");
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
            JSON.stringify(res.data),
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

  // Clear the whole session and bounce to /login when the API rejects a token.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearStoredSession();
      setUser(null);
      navigate("/login", { replace: true });
    });
    return () => setUnauthorizedHandler(null);
  }, [navigate]);

  // Mirror logout across tabs: storage changes only fire in other tabs.
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (
        event.key !== STORAGE_KEYS.ACCESS_TOKEN &&
        event.key !== STORAGE_KEYS.AUTH_USER
      ) {
        return;
      }
      if (!localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN)) {
        clearStoredSession();
        setUser(null);
        navigate("/login", { replace: true });
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [navigate]);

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
        throw new Error("Invalid login response from server");
      }
      if (res.data.requiresTotp) {
        return res.data;
      }
      if (!res.data.accessToken || !res.data.user) {
        throw new Error("Invalid login response from server");
      }
      persistSession(res.data.accessToken, res.data.user);
      setUser(res.data.user);
      return res.data;
    },
    [],
  );

  const logout = useCallback(async (reason = "Manual logout") => {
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

  // Load live idle session timeout from System Settings & react to live updates
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    settingsApi
      .getSystemSettings()
      .then((res) => {
        if (!cancelled && res.data) {
          setIdleTimeoutMinutes(Number(res.data.sessionTimeoutMinutes ?? 30));
        }
      })
      .catch(() => {});

    const handleSettingsUpdated = (event: Event) => {
      const detail = (event as CustomEvent<SystemSettings>).detail;
      if (detail && detail.sessionTimeoutMinutes !== undefined) {
        setIdleTimeoutMinutes(Number(detail.sessionTimeoutMinutes));
        lastActivityRef.current = Date.now();
      }
    };
    window.addEventListener("jonbrix:settings-updated", handleSettingsUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(
        "jonbrix:settings-updated",
        handleSettingsUpdated,
      );
    };
  }, [user]);

  // Enforce Idle Session Timeout automatically when > 0 minutes
  useEffect(() => {
    if (!user || idleTimeoutMinutes <= 0) return;

    lastActivityRef.current = Date.now();
    idleLogoutTriggeredRef.current = false;

    const markActive = () => {
      lastActivityRef.current = Date.now();
    };

    const activityEvents: (keyof WindowEventMap)[] = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
    ];
    for (const evt of activityEvents) {
      window.addEventListener(evt, markActive, { passive: true });
    }

    const timeoutMs = idleTimeoutMinutes * 60_000;
    const checkIdle = () => {
      if (idleLogoutTriggeredRef.current) return;
      if (Date.now() - lastActivityRef.current >= timeoutMs) {
        idleLogoutTriggeredRef.current = true;
        toast.info("You were signed out due to inactivity.");
        void logout("Idle session timeout");
      }
    };

    const interval = window.setInterval(checkIdle, 15_000);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        checkIdle();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      for (const evt of activityEvents) {
        window.removeEventListener(evt, markActive);
      }
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [user, idleTimeoutMinutes, logout]);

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
