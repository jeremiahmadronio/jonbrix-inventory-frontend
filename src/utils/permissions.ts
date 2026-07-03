import type { AuthUser } from '../config/api/auth.api';

export interface PermissionCheck {
  module: string;
  action?: string;
}

export function isFullAccessUser(user: AuthUser | null | undefined): boolean {
  if (!user) return false;
  return (
    Boolean(user.isRootAdmin) ||
    user.role?.trim().toLowerCase() === 'administrator'
  );
}

export function hasPermission(
  user: AuthUser | null | undefined,
  moduleId: string,
  actionId?: string
): boolean {
  if (!user) return false;
  if (isFullAccessUser(user)) return true;

  const actions = user.permissions?.[moduleId];
  if (!actions || actions.length === 0) {
    return false;
  }

  if (!actionId) {
    return true;
  }

  const target = actionId.toLowerCase();
  return actions.some((a) => a.toLowerCase() === target);
}

export function hasAnyPermission(
  user: AuthUser | null | undefined,
  checks: PermissionCheck[]
): boolean {
  if (!user) return false;
  if (isFullAccessUser(user)) return true;
  return checks.some((check) => hasPermission(user, check.module, check.action));
}

const ORDERED_LANDING_ROUTES: {
  path: string;
  check: PermissionCheck;
}[] = [
  { path: '/dashboard', check: { module: 'dashboard' } },
  { path: '/sales', check: { module: 'sales' } },
  { path: '/pos', check: { module: 'pos' } },
  { path: '/mechanics', check: { module: 'services' } },
  { path: '/inventory', check: { module: 'inventory' } },
  { path: '/products', check: { module: 'products' } },
  { path: '/suppliers', check: { module: 'suppliers' } },
  { path: '/orders', check: { module: 'orders' } },
  {
    path: '/forecasting',
    check: { module: 'forecasting', action: 'view-forecasting' },
  },
  {
    path: '/stock-prediction',
    check: { module: 'forecasting', action: 'view-stock-prediction' },
  },
  { path: '/reports', check: { module: 'reports' } },
  { path: '/archive', check: { module: 'archive' } },
  { path: '/users', check: { module: 'users' } },
  { path: '/audit-log', check: { module: 'audit-log' } },
];

export function getDefaultLandingRoute(
  user: AuthUser | null | undefined
): string {
  if (!user) return '/login';
  if (isFullAccessUser(user)) return '/dashboard';

  if (
    user.role?.trim().toLowerCase() === 'cashier' &&
    hasPermission(user, 'sales')
  ) {
    return '/sales';
  }

  for (const entry of ORDERED_LANDING_ROUTES) {
    if (hasPermission(user, entry.check.module, entry.check.action)) {
      return entry.path;
    }
  }

  return '/profile';
}

export function isPosOnlyUser(user: AuthUser | null | undefined): boolean {
  if (!user || isFullAccessUser(user)) return false;
  if (!hasPermission(user, 'pos')) return false;

  return !ORDERED_LANDING_ROUTES.some(
    (entry) =>
      entry.check.module !== 'pos' &&
      hasPermission(user, entry.check.module, entry.check.action)
  );
}

export function getNonPosFallbackRoute(
  user: AuthUser | null | undefined
): string {
  if (!user) return '/login';
  if (isFullAccessUser(user) || hasPermission(user, 'sales')) return '/sales';

  for (const entry of ORDERED_LANDING_ROUTES) {
    if (
      entry.check.module !== 'pos' &&
      hasPermission(user, entry.check.module, entry.check.action)
    ) {
      return entry.path;
    }
  }

  return '/profile';
}
