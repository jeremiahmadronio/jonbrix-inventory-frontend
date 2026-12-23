import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { BaseModal, Skeleton } from '../../../components/ui';
import {
  inventoryApi,
  type InventoryDetailsItem,
  type InventoryItem,
} from '../../../config/api/inventory.api';
import { cn } from '../../../utils/cn';

const EVENTS_PAGE_SIZE = 10;

interface InventoryDetailsModalProps {
  isOpen: boolean;
  item: InventoryItem;
  onClose: () => void;
  onAdjust: (item: InventoryItem) => void;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatPeso(amount: number | null | undefined): string {
  if (amount == null) return '—';
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatEventLabel(eventType: string): string {
  switch (eventType.toUpperCase()) {
    case 'RESTOCK':
      return 'Restock';
    case 'DEDUCT':
      return 'Deduct';
    case 'PHYSICAL_COUNT':
      return 'Physical Count';
    case 'REORDER_LEVEL':
      return 'Reorder Level';
    default:
      return eventType.replace(/_/g, ' ');
  }
}

function getStockBadgeClass(status: string): string {
  if (status === 'Out of Stock') {
    return 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400';
  }
  if (status === 'Low Stock') {
    return 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400';
  }
  return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400';
}

export function InventoryDetailsModal({
  isOpen,
  item,
  onClose,
  onAdjust,
}: InventoryDetailsModalProps) {
  const [details, setDetails] = useState<InventoryDetailsItem | null>(null);
  const [eventPage, setEventPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    inventoryApi
      .getById(item.inventoryId, eventPage, EVENTS_PAGE_SIZE)
      .then((res) => {
        if (!cancelled) {
          setDetails(res.data ?? null);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load inventory details.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [item.inventoryId, eventPage]);

  const info = details ?? item;
  const events = details?.events ?? [];
  const totalPages = details?.eventTotalPages ?? 1;
  const totalEvents = details?.eventTotalItems ?? events.length;

  const goToEventPage = (next: number) => {
    if (next < 1 || next > totalPages || next === eventPage) return;
    setLoading(true);
    setEventPage(next);
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Inventory Details"
      maxWidth="xl"
    >
      <div className="space-y-5">
        {/* Heading */}
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-100">
                {info.productName}
              </h3>
              <span
                className={cn(
                  'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
                  getStockBadgeClass(info.stockStatus)
                )}
              >
                {info.stockStatus}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              SKU: {info.sku}
            </p>
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400 shrink-0">
            Updated {formatDate(info.updatedAt)}
          </span>
        </div>

        {/* Full Item Info */}
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4 border-y border-zinc-200/70 dark:border-zinc-800 py-4 text-sm">
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Category
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100">
              {info.categoryName}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Specific Category
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100">
              {info.specificCategoryName || '—'}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Supplier
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100">
              {info.supplierName || '—'}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Unit Measurement
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100">
              {info.unitOfMeasurement}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Quantity
            </dt>
            <dd className="mt-1 font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
              {info.quantity}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Expected / Actual
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100 tabular-nums">
              {info.expected} / {info.actual}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Difference
            </dt>
            <dd
              className={cn(
                'mt-1 font-medium tabular-nums',
                info.actual - info.expected < 0
                  ? 'text-red-600 dark:text-red-400'
                  : info.actual - info.expected > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-zinc-900 dark:text-zinc-100'
              )}
            >
              {info.actual - info.expected > 0
                ? `+${info.actual - info.expected}`
                : info.actual - info.expected}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Reorder Level
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100 tabular-nums">
              {info.reorderLevel}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Unit Cost
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100 tabular-nums">
              {formatPeso(info.unitPrice)}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Retail Price
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100 tabular-nums">
              {formatPeso(info.posPrice)}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Stock Value
            </dt>
            <dd className="mt-1 font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
              {formatPeso(info.unitPrice * info.quantity)}
            </dd>
          </div>
        </dl>

        {/* Stock Movement History (10 per page) */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
              Stock Movement History
              {!loading && totalEvents > 0 && (
                <span className="ml-1.5 font-medium tabular-nums">
                  ({totalEvents})
                </span>
              )}
            </h4>

            {totalEvents > EVENTS_PAGE_SIZE && (
              <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 shrink-0">
                <span className="tabular-nums whitespace-nowrap">
                  Page {eventPage} of {totalPages}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => goToEventPage(eventPage - 1)}
                    disabled={loading || eventPage <= 1}
                    aria-label="Previous history page"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => goToEventPage(eventPage + 1)}
                    disabled={loading || eventPage >= totalPages}
                    aria-label="Next history page"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {loading ? (
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-2.5">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-5/6" />
              <Skeleton className="h-3.5 w-4/6" />
            </div>
          ) : error ? (
            <p
              role="alert"
              className="py-3 text-xs font-medium text-red-600 dark:text-red-400"
            >
              {error}
            </p>
          ) : events.length === 0 ? (
            <p className="py-5 text-center text-xs text-zinc-500 dark:text-zinc-400 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-lg">
              No stock adjustments recorded yet.
            </p>
          ) : (
            <div className="max-h-60 overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
              {/* Mobile Card List */}
              <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80 sm:hidden">
                {events.map((ev) => {
                  const delta = ev.quantityAfter - ev.quantityBefore;
                  return (
                    <div key={ev.eventId} className="space-y-1 px-3.5 py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {formatEventLabel(ev.eventType)}
                        </span>
                        <span className="tabular-nums whitespace-nowrap">
                          <span className="text-zinc-500 dark:text-zinc-400">
                            {ev.quantityBefore} →{' '}
                          </span>
                          <span className="font-medium text-zinc-900 dark:text-zinc-100">
                            {ev.quantityAfter}
                          </span>
                          {delta !== 0 && (
                            <span
                              className={cn(
                                'ml-1 font-semibold',
                                delta > 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-red-600 dark:text-red-400'
                              )}
                            >
                              ({delta > 0 ? `+${delta}` : delta})
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                        <span className="truncate">
                          {formatDate(ev.createdAt)} · {ev.createdByName}
                        </span>
                      </div>
                      {ev.reason && (
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                          {ev.reason}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <table className="hidden w-full text-left border-collapse sm:table">
                <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-900/95 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <tr>
                    <th className="px-3.5 py-2">Date</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2 text-center">Qty Change</th>
                    <th className="px-3 py-2">Reason</th>
                    <th className="px-3.5 py-2 text-right">By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80 text-xs">
                  {events.map((ev) => {
                    const delta = ev.quantityAfter - ev.quantityBefore;
                    return (
                      <tr key={ev.eventId}>
                        <td className="px-3.5 py-2 text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                          {formatDate(ev.createdAt)}
                        </td>
                        <td className="px-3 py-2 font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                          {formatEventLabel(ev.eventType)}
                        </td>
                        <td className="px-3 py-2 text-center tabular-nums whitespace-nowrap">
                          <span className="text-zinc-500 dark:text-zinc-400">
                            {ev.quantityBefore} →{' '}
                          </span>
                          <span className="font-medium text-zinc-900 dark:text-zinc-100">
                            {ev.quantityAfter}
                          </span>
                          {delta !== 0 && (
                            <span
                              className={cn(
                                'ml-1 font-medium',
                                delta > 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-red-600 dark:text-red-400'
                              )}
                            >
                              ({delta > 0 ? `+${delta}` : delta})
                            </span>
                          )}
                        </td>
                        <td
                          className="px-3 py-2 text-zinc-600 dark:text-zinc-400 max-w-[180px] truncate"
                          title={ev.reason ?? undefined}
                        >
                          {ev.reason || '—'}
                        </td>
                        <td className="px-3.5 py-2 text-right text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                          {ev.createdByName}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-zinc-200/70 dark:border-zinc-800 pt-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              onAdjust(item);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Adjust Stock</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </BaseModal>
  );
}
