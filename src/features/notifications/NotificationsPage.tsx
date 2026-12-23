import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Bell,
  Check,
  CheckCheck,
  Loader2,
  Trash2,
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

function getTypeMeta(type: string, title = '') {
  const isCritical =
    type === 'OUT_OF_STOCK' ||
    (type === 'LOW_STOCK' && title.toLowerCase().includes('critical'));

  if (isCritical) {
    return {
      tag: 'Critical',
      tagClass:
        'border-red-200/80 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-400',
      linkLabel: 'View Inventory',
    };
  }

  switch (type) {
    case 'LOW_STOCK':
      return {
        tag: 'Low Stock',
        tagClass:
          'border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-400',
        linkLabel: 'View Inventory',
      };
    case 'STOCK_ADJUSTMENT':
      return {
        tag: 'Stock',
        tagClass:
          'border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-400',
        linkLabel: 'View Inventory',
      };
    case 'PURCHASE_ORDER':
    case 'ORDER':
      return {
        tag: 'Order',
        tagClass: 'border-border bg-muted/60 text-muted-foreground',
        linkLabel: 'View Orders',
      };
    case 'RETURN':
      return {
        tag: 'Return',
        tagClass: 'border-border bg-muted/60 text-muted-foreground',
        linkLabel: 'View Returns',
      };
    case 'ARCHIVE':
      return {
        tag: 'Archive',
        tagClass: 'border-border bg-muted/60 text-muted-foreground',
        linkLabel: 'Open Archive',
      };
    case 'SYSTEM':
      return {
        tag: 'Forecast',
        tagClass: 'border-border bg-muted/60 text-muted-foreground',
        linkLabel: 'View Forecast',
      };
    case 'NEW_USER':
      return {
        tag: 'User',
        tagClass: 'border-border bg-muted/60 text-muted-foreground',
        linkLabel: 'View Users',
      };
    case 'DAILY_SALES':
      return {
        tag: 'Sales',
        tagClass: 'border-border bg-muted/60 text-muted-foreground',
        linkLabel: 'Open Reports',
      };
    default:
      return {
        tag: 'Notice',
        tagClass: 'border-border bg-muted/60 text-muted-foreground',
        linkLabel: 'View',
      };
  }
}

function notifyBadge(unreadCount: number) {
  window.dispatchEvent(
    new CustomEvent('notifications:updated', { detail: { unreadCount } })
  );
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
        notifyBadge(countRes.data.unreadCount);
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
      setUnreadCount((prev) => {
        const next = Math.max(0, prev - 1);
        notifyBadge(next);
        return next;
      });
    } catch {
      toast.error('Failed to update notification.');
    }
  };

  const markAllAsRead = async () => {
    try {
      await notificationsApi.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      notifyBadge(0);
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
        setUnreadCount((prev) => {
        const next = Math.max(0, prev - 1);
        notifyBadge(next);
        return next;
      });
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
      notifyBadge(0);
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
        {/* Toolbar matching Dashboard segmented controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setCurrentPage(1);
              }}
              className={`cursor-pointer rounded-md px-3.5 py-1.5 font-semibold transition-colors ${
                filter === 'all'
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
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
              className={`cursor-pointer rounded-md px-3.5 py-1.5 font-semibold transition-colors ${
                filter === 'unread'
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Unread{unreadCount > 0 ? ` (${unreadCount})` : ''}
            </button>
          </div>

          <p className="text-xs font-medium text-muted-foreground tabular-nums">
            {totalItems} {totalItems === 1 ? 'notification' : 'notifications'}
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
                const meta = getTypeMeta(item.type, item.title);
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col gap-2 px-4 py-3 sm:px-5 sm:py-4 transition-colors hover:bg-muted/30 sm:flex-row sm:items-center sm:justify-between ${
                      item.isRead ? 'bg-card' : 'bg-muted/20 dark:bg-muted/10'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <p
                          className={`text-[13px] sm:text-sm leading-snug ${
                            item.isRead
                              ? 'font-normal text-muted-foreground'
                              : 'font-semibold text-foreground'
                          }`}
                        >
                          {item.title}
                        </p>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] sm:text-[11px] font-medium leading-none ${meta.tagClass}`}
                        >
                          {meta.tag}
                        </span>
                      </div>
                      <p className="text-xs sm:text-[13px] text-muted-foreground leading-relaxed">
                        {item.message}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end sm:gap-4">
                      <span className="whitespace-nowrap text-[11px] sm:text-xs text-muted-foreground tabular-nums">
                        {formatRelativeTime(item.createdAt)}
                      </span>

                      <div className="flex items-center gap-0.5 sm:gap-1">
                        {item.link && (
                          <Link
                            to={item.link}
                            onClick={() => {
                              if (!item.isRead) void markAsRead(item.id);
                            }}
                            title={meta.linkLabel}
                            aria-label={`${meta.linkLabel} for ${item.title}`}
                            className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          </Link>
                        )}
                        {!item.isRead && (
                          <button
                            type="button"
                            onClick={() => void markAsRead(item.id)}
                            title="Mark as read"
                            aria-label={`Mark ${item.title} as read`}
                            className="inline-flex h-7 w-7 sm:h-8 sm:w-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void deleteNotification(item.id)}
                          title="Remove notification"
                          aria-label={`Remove ${item.title}`}
                          className="inline-flex h-7 w-7 sm:h-8 sm:w-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        </button>
                      </div>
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
