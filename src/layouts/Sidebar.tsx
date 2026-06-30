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
import logoLogin from '../assets/logo_login.png';
import {
  SIDEBAR_SECTIONS,
  type NavigationSection,
} from '../config/navigation.config';
import { useAuth } from '../hooks/useAuth';
import { cn } from '../utils/cn';

const MENU_PERMISSION_RULES: Record<
  string,
  { module: string; action?: string; legacyModule?: string }
> = {
  Dashboard: { module: 'dashboard', legacyModule: 'Dashboard' },
  'POS Terminal': { module: 'pos', legacyModule: 'Sales' },
  Sales: { module: 'sales', legacyModule: 'Sales' },
  Services: { module: 'services', legacyModule: 'Mechanic Services' },
  Inventory: { module: 'inventory', legacyModule: 'Inventory' },
  'Products (Master List)': { module: 'products', legacyModule: 'Products' },
  Suppliers: { module: 'suppliers', legacyModule: 'Suppliers' },
  'Orders and Return': { module: 'orders', legacyModule: 'Orders' },
  Forecasting: {
    module: 'forecasting',
    action: 'view-forecasting',
    legacyModule: 'Forecasting',
  },
  'Stock Prediction': {
    module: 'forecasting',
    action: 'view-stock-prediction',
    legacyModule: 'Stock Prediction',
  },
  Reports: { module: 'reports', legacyModule: 'Reports' },
  Archive: { module: 'archive', legacyModule: 'Archive' },
  'Users & Roles': { module: 'users', legacyModule: 'User Management' },
  'Audit Log': { module: 'audit-log', legacyModule: 'Audit Log' },
};

interface SidebarProps {
  open: boolean;
  onToggle: (open: boolean) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onLogoutClick: () => void;
  brandTitle?: string;
  brandSubtitle?: string;
  sections?: NavigationSection[];
}

export function Sidebar({
  open,
  onToggle,
  isDark,
  onToggleTheme,
  onLogoutClick,
  brandTitle = 'JONBRIX',
  brandSubtitle = 'Parts & Accessories',
  sections = SIDEBAR_SECTIONS,
}: SidebarProps) {
  const location = useLocation();
  const { user } = useAuth();
  const [expandedMenus, setExpandedMenus] = useState<string[]>([]);

  const visibleSections = useMemo(() => {
    if (
      !user ||
      user.isRootAdmin ||
      user.role?.toLowerCase() === 'administrator'
    ) {
      return sections;
    }

    const permissionEntries = Object.keys(user.permissions ?? {});
    if (permissionEntries.length === 0) {
      return sections;
    }

    const canView = (menuName: string) => {
      const rule = MENU_PERMISSION_RULES[menuName];
      if (!rule) return true;

      const actions = user.permissions?.[rule.module];
      if (actions && actions.length > 0) {
        if (rule.action) {
          return actions.some(
            (a) => a.toLowerCase() === rule.action?.toLowerCase()
          );
        }
        return true;
      }

      if (rule.legacyModule) {
        const legacyActions = user.permissions?.[rule.legacyModule];
        return legacyActions?.some((a) => a.toLowerCase() === 'view') ?? false;
      }
      return false;
    };

    return sections
      .map((section) => ({
        ...section,
        items: section.items
          .map((item) => {
            if (item.submenu) {
              return {
                ...item,
                submenu: item.submenu.filter((sub) => canView(sub.name)),
              };
            }
            return item;
          })
          .filter((item) => {
            if (item.submenu) {
              return item.submenu.length > 0 || canView(item.name);
            }
            return canView(item.name);
          }),
      }))
      .filter((section) => section.items.length > 0);
  }, [sections, user]);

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
          className="fixed inset-0 bg-black/45 z-40 md:hidden backdrop-blur-[2px] transition-opacity duration-200"
          onClick={() => onToggle(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'bg-white dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 border-r border-zinc-200/80 dark:border-zinc-800/80 transition-[width,transform] duration-200 flex flex-col shrink-0 z-50',
          'fixed inset-y-0 left-0 md:static md:translate-x-0',
          open
            ? 'w-[264px] translate-x-0'
            : 'w-[264px] -translate-x-full md:w-[72px]'
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            'h-14 border-b border-zinc-200/70 dark:border-zinc-800/80 flex items-center shrink-0',
            open ? 'px-4 justify-between gap-2' : 'px-2 justify-center'
          )}
        >
          {open ? (
            <>
              <Link
                to="/dashboard"
                onClick={handleLinkClick}
                className="flex items-center gap-2.5 min-w-0"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white p-1">
                  <img
                    src={logoLogin}
                    alt={brandTitle}
                    className="h-full w-full object-contain select-none"
                  />
                </div>
                <div className="min-w-0">
                  <span className="block text-[15px] font-bold tracking-tight text-zinc-950 dark:text-zinc-50 leading-none">
                    {brandTitle}
                  </span>
                  {brandSubtitle && (
                    <span className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {brandSubtitle}
                    </span>
                  )}
                </div>
              </Link>

              <button
                type="button"
                onClick={() => onToggle(false)}
                className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-colors shrink-0 cursor-pointer"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <X className="w-4 h-4 md:hidden" />
                <ChevronLeft className="w-4 h-4 hidden md:block" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onToggle(true)}
              className="group relative flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white p-1 hover:border-zinc-300 transition-colors cursor-pointer"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <img
                src={logoLogin}
                alt={brandTitle}
                className="h-5 w-5 object-contain select-none group-hover:opacity-0 transition-opacity"
              />
              <ChevronRight className="w-4 h-4 text-zinc-900 absolute opacity-0 group-hover:opacity-100 transition-opacity" />
            </button>
          )}
        </div>

        {/* Sectioned Navigation */}
        <nav
          className={cn(
            'flex-1 overflow-y-auto overflow-x-hidden',
            open ? 'px-3 py-3 space-y-3.5' : 'px-2 py-3 space-y-2'
          )}
        >
          {visibleSections.map((section, sectionIdx) => (
            <div key={section.title}>
              {open ? (
                <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  {section.title}
                </p>
              ) : (
                sectionIdx > 0 && (
                  <div className="my-2 mx-2 h-px bg-zinc-200/70 dark:bg-zinc-800/70" />
                )
              )}

              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = location.pathname === item.path;
                  const isExpanded = expandedMenus.includes(item.name);
                  const hasSubmenu = Boolean(item.submenu?.length);

                  return (
                    <div key={item.name}>
                      <div className="relative group">
                        <Link
                          to={item.path}
                          onClick={handleLinkClick}
                          className={cn(
                            'flex items-center transition-colors duration-150 relative cursor-pointer',
                            open
                              ? 'gap-3 px-3 py-2 rounded-lg text-sm'
                              : 'justify-center w-10 h-10 mx-auto rounded-lg',
                            isActive
                              ? 'bg-zinc-900 text-white dark:bg-zinc-800 dark:text-white font-semibold'
                              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100/80 dark:hover:bg-zinc-900 font-medium'
                          )}
                        >
                          <Icon
                            className={cn(
                              'shrink-0',
                              open ? 'w-[17px] h-[17px]' : 'w-[19px] h-[19px]',
                              isActive
                                ? 'text-white'
                                : 'text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-100'
                            )}
                            strokeWidth={isActive ? 2 : 1.75}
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
                              className="p-0.5 hover:bg-white/10 rounded transition-colors"
                              aria-label={`Toggle ${item.name} submenu`}
                            >
                              <ChevronDown
                                className={cn(
                                  'w-3.5 h-3.5 shrink-0 transition-transform',
                                  isExpanded && 'rotate-180'
                                )}
                              />
                            </button>
                          )}
                        </Link>

                        {/* Hover tooltip when collapsed */}
                        {!open && (
                          <div className="absolute left-full ml-2.5 top-1/2 -translate-y-1/2 z-50 hidden group-hover:flex items-center pointer-events-none">
                            <div className="bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium px-2.5 py-1 rounded-md shadow-md whitespace-nowrap">
                              {item.name}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Submenu items */}
                      {hasSubmenu && open && isExpanded && (
                        <div className="mt-0.5 space-y-0.5 ml-4 pl-2.5 border-l border-zinc-200 dark:border-zinc-800">
                          {item.submenu!.map((subitem) => {
                            const SubIcon = subitem.icon;
                            const isSubActive =
                              location.pathname === subitem.path;
                            return (
                              <Link
                                key={subitem.path}
                                to={subitem.path}
                                onClick={handleLinkClick}
                                className={cn(
                                  'flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors',
                                  isSubActive
                                    ? 'bg-zinc-900 text-white dark:bg-zinc-800 dark:text-white font-semibold'
                                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100/70 dark:hover:bg-zinc-900'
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
            </div>
          ))}
        </nav>

        {/* Footer Actions */}
        <div
          className={cn(
            'border-t border-zinc-200/70 dark:border-zinc-800/80 shrink-0',
            open ? 'p-3 space-y-1' : 'p-2 space-y-1'
          )}
        >
          <button
            type="button"
            onClick={onToggleTheme}
            className={cn(
              'flex items-center rounded-lg transition-colors text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100/80 dark:hover:bg-zinc-900 cursor-pointer',
              open
                ? 'gap-3 w-full px-3 py-2 text-sm font-medium'
                : 'justify-center w-10 h-10 mx-auto'
            )}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {isDark ? (
              <Sun className="w-[17px] h-[17px] shrink-0" strokeWidth={1.75} />
            ) : (
              <Moon className="w-[17px] h-[17px] shrink-0" strokeWidth={1.75} />
            )}
            {open && <span>{isDark ? 'Light mode' : 'Dark mode'}</span>}
          </button>

          <button
            type="button"
            onClick={onLogoutClick}
            className={cn(
              'flex items-center rounded-lg transition-colors text-zinc-600 dark:text-zinc-400 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 cursor-pointer',
              open
                ? 'gap-3 px-3 py-2 w-full text-sm font-medium'
                : 'w-10 h-10 mx-auto justify-center'
            )}
            title="Log out"
          >
            <LogOut className="w-[17px] h-[17px] shrink-0" strokeWidth={1.75} />
            {open && <span>Log out</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
