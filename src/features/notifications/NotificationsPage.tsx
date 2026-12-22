import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Check,
  CheckCheck,
  Loader2,
  Package,
  ShoppingCart,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, TablePagination } from '../../components/ui';
import {
  notificationsApi,
  type NotificationFilter,
  type NotificationItem,
} from '../../config/api/notifications.api';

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

function getTypeMeta(type: string) {
  switch (type) {
    case 'LOW_STOCK':
      return {
        icon: AlertTriangle,
        iconClass: 'text-red-600 dark:text-red-400',
        bgClass: 'bg-red-50 dark:bg-red-950/40',
        linkLabel: 'View Inventory',
      };
    case 'PURCHASE_ORDER':
      return {
        icon: ShoppingCart,
        iconClass: 'text-emerald-600 dark:text-emerald-400',
        bgClass: 'bg-emerald-50 dark:bg-emerald-950/40',
        linkLabel: 'View Orders',
      };
    case 'NEW_USER':
      return {
        icon: Users,
        iconClass: 'text-zinc-700 dark:text-zinc-300',
        bgClass: 'bg-zinc-100 dark:bg-zinc-800',
        linkLabel: 'View Users',
      };
    case 'DAILY_SALES':
      return {
        icon: TrendingUp,
        iconClass: 'text-blue-600 dark:text-blue-400',
        bgClass: 'bg-blue-50 dark:bg-blue-950/40',
        linkLabel: 'Open Reports',
      };
    case 'STOCK_ADJUSTMENT':
      return {
        icon: Package,
        iconClass: 'text-amber-600 dark:text-amber-400',
        bgClass: 'bg-amber-50 dark:bg-amber-950/40',
        linkLabel: 'View Inventory',
      };
    default:
      return {
        icon: Bell,
        iconClass: 'text-zinc-700 dark:text-zinc-300',
        bgClass: 'bg-zinc-100 dark:bg-zinc-800',
        linkLabel: 'View',
      };
  }
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setIsLoading(true);
    try {
      const [listRes, countRes] = await Promise.all([
        notificationsApi.list({ page: currentPage, size: itemsPerPage, filter }),
        notificationsApi.getCount(),
      ]);
      if (listRes.data) {
        setNotifications(listRes.data.items);
        setTotalItems(listRes.data.totalItems);
      }
      if (countRes.data) {
        setUnreadCount(countRes.data.unreadCount);
      }
    } catch {
      toast.error('Failed to load notifications.');
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, itemsPerPage, filter]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const markAsRead = async (id: number) => {
    try {
      await notificationsApi.markRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      toast.error('Failed to update notification.');
    }
  };

  const markAllAsRead = async () => {
    try {
      await notificationsApi.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success('All notifications marked as read.');
    } catch {
      toast.error('Failed to mark notifications as read.');
    }
  };

  const deleteNotification = async (id: number) => {
    const target = notifications.find((n) => n.id === id);
    try {
      await notificationsApi.remove(id);
      toast.success('Notification removed.');
      if (target && !target.isRead) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
      void loadNotifications();
    } catch {
      toast.error('Failed to remove notification.');
    }
  };

  const clearAll = async () => {
    try {
      await notificationsApi.clearAll();
      setUnreadCount(0);
      toast.success('All notifications cleared.');
      void loadNotifications();
    } catch {
      toast.error('Failed to clear notifications.');
    }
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
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
          >
            <CheckCheck className="h-4 w-4" />
            <span>Mark All as Read</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={clearAll}
            disabled={totalItems === 0}
            className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600"
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear All</span>
          </Button>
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
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => {
                setFilter('unread');
                setCurrentPage(1);
              }}
              className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold transition-colors ${
                filter === 'unread'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          <p className="text-xs font-medium text-muted-foreground tabular-nums">
            {totalItems} {totalItems === 1 ? 'item' : 'items'}
          </p>
        </div>

        {isLoading ? (
          <div className="flex min-h-[18rem] items-center justify-center py-14">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : notifications.length === 0 ? (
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
              {notifications.map((item) => {
                const meta = getTypeMeta(item.type);
                const Icon = meta.icon;
                return (
                  <div
                    key={item.id}
                    className={`flex items-start justify-between gap-4 px-4 py-4 sm:px-5 transition-colors hover:bg-muted/30 ${
                      item.isRead ? 'opacity-75' : 'bg-primary/[0.03]'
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
                            <span className="h-2 w-2 rounded-full bg-primary" />
                          )}
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {formatRelativeTime(item.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {item.message}
                        </p>
                        {item.link && (
                          <Link
                            to={item.link}
                            onClick={() => {
                              if (!item.isRead) void markAsRead(item.id);
                            }}
                            className="inline-flex items-center gap-1 pt-0.5 text-xs font-semibold text-foreground hover:underline"
                          >
                            <span>{meta.linkLabel}</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {!item.isRead && (
                        <button
                          type="button"
                          onClick={() => void markAsRead(item.id)}
                          title="Mark as read"
                          aria-label={`Mark ${item.title} as read`}
                          className="cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void deleteNotification(item.id)}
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
              itemCount={totalItems}
              currentPage={currentPage}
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
