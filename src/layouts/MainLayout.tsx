import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Loader2, LogOut, Menu, Moon, Settings, Sun } from 'lucide-react';
import { API_BASE_URL } from '../config/constants';
import { notificationsApi } from '../config/api/notifications.api';
import { SIDEBAR_SECTIONS } from '../config/navigation.config';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { Sidebar } from './Sidebar';

/** How often the notification badge re-checks the unread count. */
const NOTIFICATION_POLL_INTERVAL_MS = 2 * 60 * 1000;

const EXTRA_ROUTES: Record<string, { section: string; title: string }> = {
  '/profile': { section: 'Account', title: 'Profile' },
  '/notifications': { section: 'Account', title: 'Notifications' },
  '/settings': { section: 'Account', title: 'Settings' },
};

function resolveAvatarUrl(path?: string | null): string {
  if (!path) return '';
  if (
    path.startsWith('data:') ||
    path.startsWith('http://') ||
    path.startsWith('https://')
  ) {
    return path;
  }
  const apiOrigin = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${apiOrigin}${path.startsWith('/') ? '' : '/'}${path}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'U';
}

function resolvePageMeta(pathname: string): { section: string; title: string } {
  for (const section of SIDEBAR_SECTIONS) {
    for (const item of section.items) {
      if (item.path === pathname) {
        return { section: section.title, title: item.name };
      }
      const subMatch = item.submenu?.find((sub) => sub.path === pathname);
      if (subMatch) {
        return { section: item.name, title: subMatch.name };
      }
    }
  }
  return (
    EXTRA_ROUTES[pathname] ?? {
      section: 'Jonbrix',
      title: 'Workspace',
    }
  );
}

export function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= 768
  );
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [avatarErrorForUrl, setAvatarErrorForUrl] = useState<string | null>(
    null
  );
  const [unreadCount, setUnreadCount] = useState(0);

  const pageMeta = resolvePageMeta(location.pathname);

  useEffect(() => {
    let cancelled = false;
    const refreshUnreadCount = async () => {
      try {
        const res = await notificationsApi.getCount();
        if (!cancelled && res.data) {
          setUnreadCount(res.data.unreadCount);
        }
      } catch {
        // Badge refresh is best-effort; ignore transient failures.
      }
    };

    const handleNotificationsUpdated = (event: Event) => {
      const custom = event as CustomEvent<{ unreadCount?: number }>;
      if (typeof custom.detail?.unreadCount === 'number') {
        setUnreadCount(custom.detail.unreadCount);
      } else {
        void refreshUnreadCount();
      }
    };

    window.addEventListener('notifications:updated', handleNotificationsUpdated);
    void refreshUnreadCount();
    const timer = window.setInterval(
      refreshUnreadCount,
      NOTIFICATION_POLL_INTERVAL_MS
    );
    return () => {
      cancelled = true;
      window.removeEventListener('notifications:updated', handleNotificationsUpdated);
      window.clearInterval(timer);
    };
  }, [location.pathname]);

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const toggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  const confirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout('Manual logout');
    } finally {
      setIsLoggingOut(false);
      setShowLogoutModal(false);
      navigate('/login', { replace: true });
    }
  };

  const displayName = user?.fullName || user?.username || 'User';
  const roleLabel = user?.role || '—';
  const initials = getInitials(displayName);
  const avatarSrc = resolveAvatarUrl(user?.avatarUrl);
  const showAvatar = Boolean(avatarSrc) && avatarErrorForUrl !== avatarSrc;

  return (
    <div className="flex h-screen bg-background text-foreground transition-colors duration-300 relative overflow-hidden">
      <Sidebar
        open={sidebarOpen}
        onToggle={setSidebarOpen}
        onLogoutClick={() => setShowLogoutModal(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-950 px-4 sm:px-6">
          {/* Left: Mobile drawer button / Desktop page breadcrumb */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded-lg text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer shrink-0"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="md:hidden font-bold text-sm text-zinc-950 dark:text-zinc-50 tracking-tight truncate">
              {pageMeta.title}
            </span>

            <div className="hidden md:flex items-center gap-2 text-sm min-w-0">
              <span className="text-zinc-400 dark:text-zinc-500 font-medium truncate">
                {pageMeta.section}
              </span>
              <span className="text-zinc-300 dark:text-zinc-700">/</span>
              <span className="font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                {pageMeta.title}
              </span>
            </div>
          </div>

          {/* Right: Action icons + User profile */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <Link
              to="/notifications"
              className={`relative flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                location.pathname === '/notifications'
                  ? 'bg-zinc-100 text-zinc-950 dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900'
              }`}
              aria-label="Notifications"
              title="Notifications"
            >
              <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">
                  {unreadCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle theme"
            >
              {isDark ? (
                <Sun className="h-[18px] w-[18px]" strokeWidth={1.75} />
              ) : (
                <Moon className="h-[18px] w-[18px]" strokeWidth={1.75} />
              )}
            </button>

            {user?.isRootAdmin && (
              <Link
                to="/settings"
                className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                  location.pathname === '/settings'
                    ? 'bg-zinc-100 text-zinc-950 dark:bg-zinc-800 dark:text-zinc-100'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                }`}
                title="Settings"
                aria-label="Settings"
              >
                <Settings className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </Link>
            )}

            <div className="mx-1.5 h-5 w-px bg-zinc-200 dark:bg-zinc-800" />

            <Link
              to="/profile"
              className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
              title="My profile"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full overflow-hidden bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-semibold">
                {showAvatar ? (
                  <img
                    src={avatarSrc}
                    alt={displayName}
                    className="h-full w-full object-cover"
                    onError={() => setAvatarErrorForUrl(avatarSrc)}
                  />
                ) : (
                  <span>{initials}</span>
                )}
              </div>
              <div className="hidden sm:block text-left min-w-0 max-w-[10rem]">
                <p className="truncate text-[13px] font-semibold leading-tight text-zinc-900 dark:text-zinc-100">
                  {displayName}
                </p>
                <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight mt-0.5">
                  {roleLabel}
                </p>
              </div>
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="min-h-0 flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-card border border-border/80 rounded-2xl w-full max-w-sm p-4 sm:p-6 shadow-2xl space-y-3.5 sm:space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-500 shrink-0">
                <LogOut className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">
                  Confirm Logout
                </h3>
                <p className="text-xs text-muted-foreground">
                  Are you sure you want to log out?
                </p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              You will be signed out of your account on this device. Any unsaved
              changes or active drafts will be cleared.
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => setShowLogoutModal(false)}
                className="flex-1 py-2.5 text-xs font-semibold rounded-xl border border-border/70 hover:bg-muted text-foreground transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={confirmLogout}
                className="flex-1 py-2.5 text-xs font-bold rounded-xl bg-red-600 hover:bg-red-700 text-white transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isLoggingOut ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogOut className="w-3.5 h-3.5" />
                )}
                {isLoggingOut ? 'Logging out...' : 'Log Out'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MainLayout;
