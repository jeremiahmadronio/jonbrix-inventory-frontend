import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import { BaseModal, Skeleton } from '../../../components/ui';
import {
  productApi,
  type ProductDetailsItem,
  type ProductItem,
} from '../../../config/api/product.api';

const HISTORY_PAGE_SIZE = 10;

interface ProductDetailsModalProps {
  isOpen: boolean;
  product: ProductItem;
  onClose: () => void;
  onEdit: (product: ProductItem) => void;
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

export function ProductDetailsModal({
  isOpen,
  product,
  onClose,
  onEdit,
}: ProductDetailsModalProps) {
  const [details, setDetails] = useState<ProductDetailsItem | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    productApi
      .getById(product.productId, historyPage, HISTORY_PAGE_SIZE)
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
              : 'Failed to load product details.'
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
  }, [product.productId, historyPage]);

  const info = details ?? product;
  const history = details?.priceHistory ?? [];
  const totalPages = details?.historyTotalPages ?? 1;
  const totalHistoryItems = details?.historyTotalItems ?? history.length;
  const marginAmount = info.posPrice - info.unitPrice;
  const marginPct =
    info.unitPrice > 0 ? (marginAmount / info.unitPrice) * 100 : null;

  const goToHistoryPage = (next: number) => {
    if (next < 1 || next > totalPages || next === historyPage) return;
    setLoading(true);
    setHistoryPage(next);
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Product Details"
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
                className={
                  info.status === 'Inactive'
                    ? 'inline-flex items-center rounded-md bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:text-zinc-400'
                    : 'inline-flex items-center rounded-md bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400'
                }
              >
                {info.status || 'Active'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              SKU: {info.sku}
            </p>
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400 shrink-0">
            Added {formatDate(info.createdAt)}
          </span>
        </div>

        {/* Product Specifications */}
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
            <dd className="mt-1 font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
              {formatPeso(info.posPrice)}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Margin
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100 tabular-nums">
              {formatPeso(marginAmount)}
              {marginPct != null ? ` (${marginPct.toFixed(1)}%)` : ''}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Unit
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100">
              {info.unitOfMeasurement}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Current Stock
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100 tabular-nums">
              {info.isService ? 'Service' : info.stockQuantity}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Inventory Value
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100 tabular-nums">
              {info.isService
                ? '—'
                : formatPeso(info.unitPrice * info.stockQuantity)}
            </dd>
          </div>
        </dl>

        {/* Unit Cost Price History (10 per page) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Unit Cost History
              {!loading && totalHistoryItems > 0 && (
                <span className="ml-1.5 font-medium tabular-nums">
                  ({totalHistoryItems})
                </span>
              )}
            </h4>

            {totalHistoryItems > HISTORY_PAGE_SIZE && (
              <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="tabular-nums">
                  Page {historyPage} of {totalPages}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => goToHistoryPage(historyPage - 1)}
                    disabled={loading || historyPage <= 1}
                    aria-label="Previous history page"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => goToHistoryPage(historyPage + 1)}
                    disabled={loading || historyPage >= totalPages}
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
          ) : history.length === 0 ? (
            <p className="py-5 text-center text-xs text-zinc-500 dark:text-zinc-400 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-lg">
              No price history recorded yet.
            </p>
          ) : (
            <div className="max-h-56 overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-900/95 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <tr>
                    <th className="px-3.5 py-2">Date</th>
                    <th className="px-3 py-2 text-right">Previous</th>
                    <th className="px-3 py-2 text-right">New Cost</th>
                    <th className="px-3.5 py-2 text-right">Updated By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80 text-xs">
                  {history.map((entry) => (
                    <tr key={entry.historyId}>
                      <td className="px-3.5 py-2 text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                        {formatDate(entry.changedAt)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-zinc-500 dark:text-zinc-400">
                        {formatPeso(entry.oldPrice)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums font-medium text-zinc-900 dark:text-zinc-100">
                        {formatPeso(entry.newPrice)}
                      </td>
                      <td className="px-3.5 py-2 text-right text-zinc-600 dark:text-zinc-400">
                        {entry.changedByName}
                      </td>
                    </tr>
                  ))}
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
              onEdit(product);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit Product</span>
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
