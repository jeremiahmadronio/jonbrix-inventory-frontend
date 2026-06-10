import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import {
  SIDEBAR_NAVIGATION,
  type NavigationItem,
} from '../config/navigation.config';
import { useAuth } from '../hooks/useAuth';
import { cn } from '../utils/cn';

const MODULE_PERMISSION_MAP: Record<string, string> = {
  'Orders and Return': 'Orders',
  'Users & Roles': 'User Management',
  'Audit Log': 'Audit Log',
  Archive: 'Archive',
  Reports: 'Reports',
  Forecasting: 'Forecasting',
  'Stock Prediction': 'Stock Prediction',
  Services: 'Mechanic Services',
  'Products (Master List)': 'Products',
};

interface SidebarProps {
  open: boolean;
  onToggle: (open: boolean) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onLogoutClick: () => void;
  brandTitle?: string;
  brandSubtitle?: string;
  items?: NavigationItem[];
}

export function Sidebar({
  open,
  onToggle,
  isDark,
  onToggleTheme,
  onLogoutClick,
  brandTitle = 'Jonbrix',
  brandSubtitle = 'Motorcycle Parts & Accessories',
  items = SIDEBAR_NAVIGATION,
}: SidebarProps) {
  const location = useLocation();
  const { user } = useAuth();
  const [expandedMenus, setExpandedMenus] = useState<string[]>([]);

  const visibleItems = useMemo(() => {
    if (!user || user.isRootAdmin) return items;

    const permissionEntries = Object.keys(user.permissions ?? {});
    if (permissionEntries.length === 0) {
      return items;
    }

    const canView = (menuName: string) => {
      const target = MODULE_PERMISSION_MAP[menuName] ?? menuName;
      const actions = user.permissions?.[target];
      return actions?.some((a) => a.toLowerCase() === 'view') ?? false;
    };

    return items
      .map((item) => {
        if (item.submenu) {
          const filteredSub = item.submenu.filter((sub) => canView(sub.name));
          return { ...item, submenu: filteredSub };
        }
        return item;
      })
      .filter((item) => {
        if (item.submenu) {
          return item.submenu.length > 0 || canView(item.name);
        }
        return canView(item.name);
      });
  }, [items, user]);

  const toggleMenu = (menuName: string) => {
    setExpandedMenus((prev) =>
      prev.includes(menuName)
        ? prev.filter((name) => name !== menuName)
        : [...prev, menuName]
    );
  };

  const handleLinkClick = () => {
    if (window.innerWidth < 768) {
      onToggle(false);
    }
  };

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 bg-black/55 z-40 md:hidden backdrop-blur-xs transition-opacity duration-300"
          onClick={() => onToggle(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'bg-white dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 border-r border-zinc-200/80 dark:border-zinc-800/80 transition-all duration-300 flex flex-col shrink-0 z-50',
          'fixed inset-y-0 left-0 md:static md:translate-x-0',
          open
            ? 'w-[250px] translate-x-0'
            : 'w-[250px] -translate-x-full md:w-[76px]'
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            'border-b border-zinc-100 dark:border-zinc-900/80 transition-all duration-300',
            open ? 'px-5 py-5' : 'px-2 py-4'
          )}
        >
          <div className="flex items-start justify-between gap-2">
            {open ? (
              <>
                <div className="min-w-0 flex-1">
                  <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 dark:from-violet-400 dark:via-purple-300 dark:to-indigo-400 bg-clip-text text-transparent block">
                    {brandTitle}
                  </span>
                  {brandSubtitle && (
                    <p className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 tracking-tight leading-tight mt-0.5 break-words">
                      {brandSubtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onToggle(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-colors shrink-0 cursor-pointer mt-0.5"
                  title="Collapse sidebar"
                  aria-label="Collapse sidebar"
                >
                  <X className="w-4 h-4 md:hidden" />
                  <ChevronLeft className="w-4 h-4 hidden md:block" />
                </button>
              </>
            ) : (
              <div className="w-full flex flex-col items-center gap-2">
                <span className="font-extrabold text-xl bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 dark:from-violet-400 dark:via-purple-300 dark:to-indigo-400 bg-clip-text text-transparent">
                  {brandTitle.charAt(0).toUpperCase()}
                </span>
                <button
                  type="button"
                  onClick={() => onToggle(true)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-colors cursor-pointer"
                  title="Expand sidebar"
                  aria-label="Expand sidebar"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Navigation Links */}
        <nav
          className={cn(
            'flex-1 overflow-y-auto overflow-x-hidden',
            open ? 'px-3.5 py-4' : 'px-2 py-4'
          )}
        >
          {open && (
            <p className="px-3 mb-2.5 text-[10px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-widest">
              Navigation
            </p>
          )}

          <div className="space-y-1.5">
            {visibleItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              const isExpanded = expandedMenus.includes(item.name);
              const hasSubmenu = Boolean(item.submenu?.length);

              return (
                <div key={item.name}>
                  {open && item.dividerBefore && (
                    <div className="my-3 mx-2.5 h-px bg-zinc-200/60 dark:bg-zinc-800/60" />
                  )}

                  <div className="relative group">
                    <Link
                      to={item.path}
                      onClick={handleLinkClick}
                      className={cn(
                        'flex items-center transition-all duration-200 relative group cursor-pointer',
                        open
                          ? 'gap-3 px-3.5 py-2.5 rounded-xl text-sm'
                          : 'justify-center w-11 h-11 mx-auto rounded-xl',
                        isActive
                          ? 'bg-white dark:bg-zinc-800/90 text-zinc-950 dark:text-white font-semibold shadow-md shadow-zinc-200/70 dark:shadow-black/50 border border-zinc-200/80 dark:border-zinc-700/60'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/50 font-medium'
                      )}
                    >
                      <Icon
                        className={cn(
                          'shrink-0 transition-transform duration-200',
                          open ? 'w-[18px] h-[18px]' : 'w-5 h-5',
                          isActive
                            ? 'text-violet-600 dark:text-violet-400 scale-105'
                            : 'text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-100'
                        )}
                        strokeWidth={isActive ? 2.2 : 1.75}
                      />

                      {open && (
                        <span className="flex-1 truncate">{item.name}</span>
                      )}

                      {open && hasSubmenu && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            toggleMenu(item.name);
                          }}
                          className="p-1 hover:bg-zinc-100 dark:hover:bg-zinc-700/60 rounded-md transition-colors"
                          aria-label={`Toggle ${item.name} submenu`}
                        >
                          <ChevronDown
                            className={cn(
                              'w-3.5 h-3.5 shrink-0 transition-transform text-zinc-400',
                              isExpanded && 'rotate-180'
                            )}
                          />
                        </button>
                      )}
                    </Link>

                    {/* Hover tooltip when collapsed */}
                    {!open && (
                      <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 z-50 hidden group-hover:flex items-center pointer-events-none">
                        <div className="bg-zinc-900 dark:bg-zinc-100 text-zinc-100 dark:text-zinc-900 text-xs font-semibold px-3 py-1.5 rounded-lg shadow-lg border border-zinc-800 dark:border-zinc-200 whitespace-nowrap">
                          {item.name}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Submenu items */}
                  {hasSubmenu && open && isExpanded && (
                    <div className="mt-1 space-y-1 ml-5 pl-2 border-l border-zinc-200/70 dark:border-zinc-800/70">
                      {item.submenu!.map((subitem) => {
                        const SubIcon = subitem.icon;
                        const isSubActive = location.pathname === subitem.path;
                        return (
                          <Link
                            key={subitem.path}
                            to={subitem.path}
                            onClick={handleLinkClick}
                            className={cn(
                              'flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition-all',
                              isSubActive
                                ? 'bg-white dark:bg-zinc-800/80 text-zinc-950 dark:text-white font-semibold shadow-xs border border-zinc-200/60 dark:border-zinc-700/50'
                                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100/60 dark:hover:bg-zinc-800/30'
                            )}
                          >
                            <SubIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{subitem.name}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>

        {/* Footer Actions */}
        <div
          className={cn(
            'border-t border-zinc-100 dark:border-zinc-900/80',
            open ? 'p-3.5 space-y-1.5' : 'p-2 space-y-2'
          )}
        >
          <button
            type="button"
            onClick={onToggleTheme}
            className={cn(
              'flex items-center rounded-xl transition-all duration-150 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800/60 cursor-pointer',
              open
                ? 'justify-between w-full px-3 py-2 text-xs font-semibold'
                : 'justify-center w-11 h-11 mx-auto'
            )}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            <div className="flex items-center gap-2.5">
              {isDark ? (
                <Moon
                  className="w-4 h-4 text-violet-400 shrink-0"
                  strokeWidth={2}
                />
              ) : (
                <Sun
                  className="w-4 h-4 text-amber-500 shrink-0"
                  strokeWidth={2}
                />
              )}
              {open && <span>{isDark ? 'Dark Mode' : 'Light Mode'}</span>}
            </div>
            {open && (
              <span className="text-[10px] uppercase font-bold text-zinc-400 dark:text-zinc-500 bg-zinc-100 dark:bg-zinc-800/80 px-2 py-0.5 rounded-full">
                {isDark ? 'Dark' : 'Light'}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onLogoutClick}
            className={cn(
              'flex items-center rounded-xl transition-all duration-150 text-zinc-600 dark:text-zinc-400 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 cursor-pointer',
              open
                ? 'gap-2.5 px-3 py-2 w-full text-xs font-semibold'
                : 'w-11 h-11 mx-auto justify-center'
            )}
            title="Logout"
          >
            <LogOut
              className="w-4 h-4 shrink-0 transition-colors"
              strokeWidth={1.8}
            />
            {open && <span>Logout</span>}
          </button>

          {open && (
            <div className="flex items-center gap-1.5 px-3 pt-1">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-medium">
                © 2026 Jonbrix · v1.0
              </p>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
