import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { PageContentSkeleton } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import {
  getDefaultLandingRoute,
  hasPermission,
} from '../utils/permissions';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredModule?: string;
  requiredAction?: string;
  requireRootAdmin?: boolean;
}

export function ProtectedRoute({
  children,
  requiredModule,
  requiredAction,
  requireRootAdmin = false,
}: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <PageContentSkeleton />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  const isChangePasswordRoute = location.pathname === '/change-password';
  if (user?.mustChangePassword && !isChangePasswordRoute) {
    return <Navigate to="/change-password" replace />;
  }
  if (!user?.mustChangePassword && isChangePasswordRoute) {
    return <Navigate to={getDefaultLandingRoute(user)} replace />;
  }

  if (requireRootAdmin && !user?.isRootAdmin) {
    const fallback = getDefaultLandingRoute(user);
    if (fallback !== location.pathname) {
      return <Navigate to={fallback} replace />;
    }
  }

  if (
    requiredModule &&
    !hasPermission(user, requiredModule, requiredAction)
  ) {
    const fallback = getDefaultLandingRoute(user);
    if (fallback !== location.pathname) {
      return <Navigate to={fallback} replace />;
    }
  }

  return <>{children}</>;
}
