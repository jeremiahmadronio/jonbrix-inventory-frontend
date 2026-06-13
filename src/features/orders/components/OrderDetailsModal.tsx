import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, PackageX, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal, Skeleton } from '../../../components/ui';
import {
  orderApi,
  type PurchaseOrderDetails,
  type PurchaseOrderRow,
} from '../../../config/api/order.api';
import { cn } from '../../../utils/cn';

interface OrderDetailsModalProps {
  isOpen: boolean;
  order: PurchaseOrderRow;
  onClose: () => void;
  onUpdated: () => void;
  onCreateReplacement: (source: PurchaseOrderDetails) => void;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatPeso(amount: number | null | undefined): string {
  if (amount == null) return '₱0.00';
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getStatusBadgeClass(status: string): string {
  const lower = status.toLowerCase();
  if (lower === 'received') {
    return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400';
  }
  if (lower === 'pending' || lower === 'partial') {
    return 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400';
  }
  if (lower === 'voided' || lower === 'cancelled') {
    return 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400';
  }
  return 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400';
}

export function OrderDetailsModal({
  isOpen,
  order,
  onClose,
  onUpdated,
  onCreateReplacement,
}: OrderDetailsModalProps) {
  const [details, setDetails] = useState<PurchaseOrderDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [processing, setProcessing] = useState(false);
  const [showVoidForm, setShowVoidForm] = useState(false);
  const [voidReason, setVoidReason] = useState('');

  useEffect(() => {
    let cancelled = false;
    orderApi
      .getOrderById(order.orderId)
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
              : 'Failed to load order details.'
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
  }, [order.orderId]);

  const info = details ?? order;
  const isPending = info.status.toLowerCase() === 'pending';

  const handleReceive = async () => {
    setError(null);
    setProcessing(true);
    try {
      const res = await orderApi.receiveOrder(order.orderId);
      if (res.data) {
        setDetails(res.data);
      }
      toast.success(`Marked ${order.orderCode} as Received and updated stock.`);
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to receive order.');
    } finally {
      setProcessing(false);
    }
  };

  const handleVoid = async () => {
    const trimmed = voidReason.trim();
    if (!trimmed) {
      setError('Please enter a reason for marking as Did Not Receive.');
      return;
    }
    setError(null);
    setProcessing(true);
    try {
      const res = await orderApi.voidOrder(order.orderId, trimmed);
      if (res.data) {
        setDetails(res.data);
      }
      setShowVoidForm(false);
      setVoidReason('');
      toast.success(`Marked ${order.orderCode} as Did Not Receive (Voided).`);
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update order.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Purchase Order Details"
      maxWidth="xl"
    >
      <div className="space-y-5">
        {/* Heading */}
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
                {info.orderCode}
              </h3>
              <span
                className={cn(
                  'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
                  getStatusBadgeClass(info.status)
                )}
              >
                {info.status}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Supplier: {info.supplierName}
            </p>
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400 shrink-0">
            Created {formatDate(info.createdAt)}
          </span>
        </div>

        {/* Metadata */}
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4 border-y border-zinc-200/70 dark:border-zinc-800 py-4 text-sm">
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Expected Delivery
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100">
              {formatDate(info.expectedDelivery)}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Created By
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100">
              {details?.createdByName ?? '—'}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Grand Total
            </dt>
            <dd className="mt-1 font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
              {formatPeso(info.totalAmount)}
            </dd>
          </div>

          {details?.notes && (
            <div className="col-span-2 sm:col-span-3">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Notes
              </dt>
              <dd className="mt-1 text-zinc-700 dark:text-zinc-300 leading-relaxed">
                {details.notes}
              </dd>
            </div>
          )}

          {details?.voidReason && (
            <div className="col-span-2 sm:col-span-3">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
                Void Reason
              </dt>
              <dd className="mt-1 text-red-700 dark:text-red-300">
                {details.voidReason}
                {details.voidedByName ? ` — ${details.voidedByName}` : ''}
              </dd>
            </div>
          )}
        </dl>

        {/* Ordered Items */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Ordered Items ({info.totalItems})
          </h4>

          {loading ? (
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-2.5">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-5/6" />
            </div>
          ) : (
            <div className="max-h-56 overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-900/95 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <tr>
                    <th className="px-3.5 py-2">Product</th>
                    <th className="px-3 py-2 text-center">Qty</th>
                    <th className="px-3 py-2 text-right">Unit Price</th>
                    <th className="px-3.5 py-2 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80 text-xs">
                  {(details?.items ?? []).map((item) => (
                    <tr key={item.itemId}>
                      <td className="px-3.5 py-2.5">
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">
                          {item.productName}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {item.sku}
                          {item.conversionRate > 1
                            ? ` · ${item.totalBaseUnits} ${item.unitOfMeasurement} total`
                            : ''}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                        {item.quantity} {item.purchaseUnit}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                        {formatPeso(item.unitPrice)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                        {formatPeso(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Inline Did Not Receive Reason Input */}
        {showVoidForm && isPending && (
          <div className="space-y-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/20 p-3.5">
            <label
              htmlFor="po-void-reason"
              className="block text-xs font-semibold text-red-700 dark:text-red-400"
            >
              Reason — Did Not Receive ({info.orderCode})
            </label>
            <input
              id="po-void-reason"
              type="text"
              maxLength={300}
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value.slice(0, 300))}
              placeholder="e.g. Supplier failed to deliver or order cancelled"
              disabled={processing}
              autoFocus
              className="h-9 w-full rounded-lg border border-red-200 dark:border-red-900 bg-white dark:bg-zinc-900 px-3 text-xs text-zinc-950 dark:text-zinc-100 outline-none focus:border-red-400"
            />
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowVoidForm(false);
                  setVoidReason('');
                  setError(null);
                }}
                disabled={processing}
                className="h-8 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleVoid()}
                disabled={processing}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
              >
                {processing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Confirm Did Not Receive</span>
              </button>
            </div>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="text-xs font-medium text-red-600 dark:text-red-400"
          >
            {error}
          </p>
        )}

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200/70 dark:border-zinc-800 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={processing}
            className="h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            Close
          </button>

          {isPending && !showVoidForm && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (details) {
                    onClose();
                    onCreateReplacement(details);
                  }
                }}
                disabled={processing || loading || !details}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 text-xs font-semibold text-white hover:bg-amber-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Create Replacement PO</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setVoidReason('Did not receive delivery');
                  setShowVoidForm(true);
                }}
                disabled={processing || loading}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-3.5 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-100/80 dark:hover:bg-red-950/50 transition-colors cursor-pointer disabled:opacity-50"
              >
                <PackageX className="h-3.5 w-3.5" />
                <span>Did Not Receive</span>
              </button>

              <button
                type="button"
                onClick={() => void handleReceive()}
                disabled={processing || loading}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                {processing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                <span>Mark as Received</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </BaseModal>
  );
}
