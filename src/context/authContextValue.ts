import { createContext } from 'react';
import type {
  AuthUser,
  LoginPayload,
  LoginResponse,
} from '../config/api/auth.api';

export interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<LoginResponse>;
  refreshUser: () => Promise<void>;
  logout: (reason?: string) => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
