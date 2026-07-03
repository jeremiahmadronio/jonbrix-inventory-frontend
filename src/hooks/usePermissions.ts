import { useCallback } from 'react';
import {
  hasAnyPermission,
  hasPermission,
  isFullAccessUser,
  type PermissionCheck,
} from '../utils/permissions';
import { useAuth } from './useAuth';

export function usePermissions() {
  const { user } = useAuth();

  const can = useCallback(
    (moduleId: string, actionId?: string) =>
      hasPermission(user, moduleId, actionId),
    [user]
  );

  const canAny = useCallback(
    (checks: PermissionCheck[]) => hasAnyPermission(user, checks),
    [user]
  );

  return {
    can,
    canAny,
    isFullAccess: isFullAccessUser(user),
  };
}
