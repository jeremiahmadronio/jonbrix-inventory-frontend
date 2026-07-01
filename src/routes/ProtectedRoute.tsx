import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { PageContentSkeleton } from '../components/ui';
import { useAuth } from '../hooks/useAuth';

export function ProtectedRoute({ children }: { children: ReactNode }) {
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
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
