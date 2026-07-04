import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Check,
  CheckCheck,
  Package,
  ShoppingCart,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { TablePagination } from '../../components/ui';

type NotificationType =
  | 'out_of_stock'
  | 'order_completed'
  | 'stock_movement'
  | 'sales_forecast'
  | 'new_user'
  | 'system_update';

interface MockNotification {
  id: number;
  type: NotificationType;
  title: string;
  message: string;
  link: string | null;
  linkLabel: string | null;
  isRead: boolean;
  createdAt: string;
}

const INITIAL_NOTIFICATIONS: MockNotification[] = [
  {
    id: 1,
    type: 'out_of_stock',
    title: 'Low Stock Alert',
    message:
      'Motul Scooter LE 10W-40 has dropped to 4 units (below reorder level of 10).',
    link: '/inventory',
    linkLabel: 'View Inventory',
    isRead: false,
    createdAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
  },
  {
    id: 2,
    type: 'order_completed',
    title: 'Purchase Order Received',
    message:
      'PO-000004 from Apex Moto Parts Supply (45 items) has been marked as Received.',
    link: '/orders',
    linkLabel: 'View Orders',
    isRead: false,
    createdAt: new Date(Date.now() - 42 * 60 * 1000).toISOString(),
  },
  {
    id: 3,
    type: 'new_user',
    title: 'New User Account Created',
    message:
      'User account "james123" (Sales Operator) was created and sent a temporary password.',
    link: '/users',
    linkLabel: 'View Users',
    isRead: false,
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 4,
    type: 'sales_forecast',
    title: 'Daily Sales Summary Ready',
    message:
      'Today’s store sales reached ₱14,820.00 across 19 completed transactions.',
    link: '/reports',
    linkLabel: 'Open Reports',
    isRead: true,
    createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 5,
    type: 'stock_movement',
    title: 'Stock Adjustment Recorded',
    message:
      'Bulk restock added +30 units to Brembo Front Brake Pads (BRK-BREM-1042).',
    link: '/inventory',
    linkLabel: 'View Inventory',
    isRead: true,
    createdAt: new Date(Date.now() - 22 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 6,
    type: 'system_update',
    title: 'Deleted Folder Retention Policy',
    message:
      'Auto-delete retention schedule is active at 30 days for all trashed items.',
    link: '/archive',
    linkLabel: 'View Archive',
    isRead: true,
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const diffSeconds = Math.max(
    0,
    Math.floor((Date.now() - date.getTime()) / 1000)
  );
  if (diffSeconds < 60) return 'Just now';
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
  return `${Math.floor(diffSeconds / 86400)}d ago`;
}

function getTypeMeta(type: NotificationType) {
  switch (type) {
    case 'out_of_stock':
      return {
        icon: AlertTriangle,
        iconClass: 'text-red-600 dark:text-red-400',
        bgClass: 'bg-red-50 dark:bg-red-950/40',
      };
    case 'order_completed':
      return {
        icon: ShoppingCart,
        iconClass: 'text-emerald-600 dark:text-emerald-400',
        bgClass: 'bg-emerald-50 dark:bg-emerald-950/40',
      };
    case 'sales_forecast':
      return {
        icon: TrendingUp,
        iconClass: 'text-blue-600 dark:text-blue-400',
        bgClass: 'bg-blue-50 dark:bg-blue-950/40',
      };
    case 'stock_movement':
      return {
        icon: Package,
        iconClass: 'text-amber-600 dark:text-amber-400',
        bgClass: 'bg-amber-50 dark:bg-amber-950/40',
      };
    case 'new_user':
      return {
        icon: Users,
        iconClass: 'text-zinc-700 dark:text-zinc-300',
        bgClass: 'bg-zinc-100 dark:bg-zinc-800',
      };
    default:
      return {
        icon: Bell,
        iconClass: 'text-zinc-700 dark:text-zinc-300',
        bgClass: 'bg-zinc-100 dark:bg-zinc-800',
      };
  }
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<MockNotification[]>(
    INITIAL_NOTIFICATIONS
  );
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const filtered = useMemo(
    () =>
      filter === 'all'
        ? notifications
        : notifications.filter((n) => !n.isRead),
    [filter, notifications]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const activePage = Math.min(currentPage, totalPages);
  const paginated = filtered.slice(
    (activePage - 1) * itemsPerPage,
    activePage * itemsPerPage
  );

  const markAsRead = (id: number) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
  };

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    toast.success('All notifications marked as read.');
  };

  const deleteNotification = (id: number) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    toast.success('Notification removed.');
  };

  const clearAll = () => {
    setNotifications([]);
    toast.success('All notifications cleared.');
  };

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {unreadCount > 0
              ? `You have ${unreadCount} unread ${unreadCount === 1 ? 'notification' : 'notifications'}`
              : 'You are all caught up'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-white dark:bg-zinc-900 px-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <CheckCheck className="h-4 w-4" />
            <span>Mark All as Read</span>
          </button>
          <button
            type="button"
            onClick={clearAll}
            disabled={notifications.length === 0}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-white dark:bg-zinc-900 px-3.5 text-xs font-semibold text-red-600 dark:text-red-400 transition-colors hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear All</span>
          </button>
        </div>
      </header>

      {/* Main Card */}
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
          <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setCurrentPage(1);
              }}
              className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold transition-colors ${
                filter === 'all'
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setFilter('unread');
                setCurrentPage(1);
              }}
              className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold transition-colors ${
                filter === 'unread'
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          <p className="text-xs font-medium text-muted-foreground tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
          </p>
        </div>

        {paginated.length === 0 ? (
          <div className="flex min-h-[18rem] flex-col items-center justify-center px-4 py-14 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <Bell className="h-5 w-5" />
            </div>
            <h2 className="text-sm font-semibold text-foreground">
              All caught up
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {filter === 'unread'
                ? 'You have no unread notifications right now.'
                : 'No notifications to display.'}
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-border/70">
              {paginated.map((item) => {
                const meta = getTypeMeta(item.type);
                const Icon = meta.icon;
                return (
                  <div
                    key={item.id}
                    className={`flex items-start justify-between gap-4 px-4 py-4 sm:px-5 transition-colors hover:bg-muted/30 ${
                      item.isRead ? 'opacity-75' : 'bg-blue-500/[0.03]'
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${meta.bgClass}`}
                      >
                        <Icon className={`h-4 w-4 ${meta.iconClass}`} />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium text-foreground">
                            {item.title}
                          </p>
                          {!item.isRead && (
                            <span className="h-2 w-2 rounded-full bg-blue-500" />
                          )}
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {formatRelativeTime(item.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {item.message}
                        </p>
                        {item.link && item.linkLabel && (
                          <Link
                            to={item.link}
                            onClick={() => markAsRead(item.id)}
                            className="inline-flex items-center gap-1 pt-0.5 text-xs font-semibold text-foreground hover:underline"
                          >
                            <span>{item.linkLabel}</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {!item.isRead && (
                        <button
                          type="button"
                          onClick={() => markAsRead(item.id)}
                          title="Mark as read"
                          aria-label={`Mark ${item.title} as read`}
                          className="cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteNotification(item.id)}
                        title="Remove notification"
                        aria-label={`Remove ${item.title}`}
                        className="cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <TablePagination
              itemCount={filtered.length}
              currentPage={activePage}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={(size) => {
                setItemsPerPage(size);
                setCurrentPage(1);
              }}
              pageSizeOptions={[5, 10, 25]}
            />
          </>
        )}
      </section>
    </div>
  );
}
