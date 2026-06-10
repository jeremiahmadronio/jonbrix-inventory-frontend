import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  User,
} from 'lucide-react';
import { API_BASE_URL } from '../config/constants';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { Sidebar } from './Sidebar';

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

export function MainLayout() {
  const navigate = useNavigate();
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
  const avatarSrc = resolveAvatarUrl(user?.avatarUrl);
  const showAvatar = Boolean(avatarSrc) && avatarErrorForUrl !== avatarSrc;
  const unreadCount = 0;

  return (
    <div className="flex h-screen bg-background text-foreground transition-colors duration-300 relative overflow-hidden">
      <Sidebar
        open={sidebarOpen}
        onToggle={setSidebarOpen}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onLogoutClick={() => setShowLogoutModal(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 sm:gap-3 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/70 dark:bg-zinc-950/70 backdrop-blur-md px-3 sm:px-6">
          {/* Mobile menu trigger + brand title */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors cursor-pointer shrink-0"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="md:hidden font-extrabold text-sm bg-gradient-to-r from-violet-600 to-indigo-600 dark:from-violet-400 dark:to-indigo-400 bg-clip-text text-transparent tracking-tight truncate max-w-[120px]">
              Jonbrix
            </span>
          </div>

          {/* Right actions: Profile, Notifications, Theme, Settings */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <div className="flex items-center gap-1 sm:gap-1.5 rounded-lg border border-border/40 bg-zinc-50/50 dark:bg-zinc-900/30 py-1 pl-2 sm:pl-3 pr-1.5">
              <Link
                to="/profile"
                className="flex min-w-0 max-w-[8rem] sm:max-w-[16rem] items-center gap-2 sm:gap-2.5 pr-1.5 sm:pr-2 transition-colors hover:opacity-90"
                title="My profile"
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full overflow-hidden bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 shadow-sm border border-border/55">
                  {showAvatar ? (
                    <img
                      src={avatarSrc}
                      alt={displayName}
                      className="h-full w-full object-cover"
                      onError={() => setAvatarErrorForUrl(avatarSrc)}
                    />
                  ) : (
                    <User className="h-3.5 w-3.5" strokeWidth={2.2} />
                  )}
                </div>
                <div className="hidden min-w-0 text-left sm:block">
                  <p className="truncate text-xs font-semibold leading-none text-zinc-800 dark:text-zinc-200">
                    {displayName}
                  </p>
                  <p className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">
                    {roleLabel}
                  </p>
                </div>
              </Link>

              <Link
                to="/notifications"
                className="relative rounded-md p-1.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-colors"
                aria-label="Notifications"
                title="Notifications"
              >
                <Bell className="h-4 w-4" strokeWidth={2} />
                {unreadCount > 0 && (
                  <span className="absolute right-0.5 top-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-red-500 px-0.5 text-[8px] font-bold leading-none text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg p-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-all cursor-pointer"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle theme"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-violet-600" />
              )}
            </button>

            <Link
              to="/settings"
              className="rounded-lg p-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-all"
              title="Settings"
              aria-label="Settings"
            >
              <Settings className="h-4 w-4" strokeWidth={2} />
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
