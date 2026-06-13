import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal, Skeleton } from '../../../components/ui';
import {
  orderApi,
  type CustomerReturnDetails,
  type SupplierReturnDetails,
} from '../../../config/api/order.api';
import { cn } from '../../../utils/cn';

interface ReturnDetailsModalProps {
  isOpen: boolean;
  kind: 'supplier' | 'customer';
  returnId: number;
  onClose: () => void;
  onUpdated: () => void;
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
  if (lower === 'approved') {
    return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400';
  }
  if (lower === 'pending') {
    return 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400';
  }
  return 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400';
}

export function ReturnDetailsModal({
  isOpen,
  kind,
  returnId,
  onClose,
  onUpdated,
}: ReturnDetailsModalProps) {
  const [supplierData, setSupplierData] =
    useState<SupplierReturnDetails | null>(null);
  const [customerData, setCustomerData] =
    useState<CustomerReturnDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const req =
      kind === 'supplier'
        ? orderApi.getSupplierReturnById(returnId).then((res) => {
            if (!cancelled) setSupplierData(res.data ?? null);
          })
        : orderApi.getCustomerReturnById(returnId).then((res) => {
            if (!cancelled) setCustomerData(res.data ?? null);
          });

    req
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load return details.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [kind, returnId]);

  const status =
    kind === 'supplier'
      ? (supplierData?.status ?? '')
      : (customerData?.status ?? '');
  const isPending = status.toLowerCase() === 'pending';

  const handleDecision = async (decision: 'approve' | 'reject') => {
    setError(null);
    setProcessing(true);
    try {
      if (kind === 'supplier') {
        const res =
          decision === 'approve'
            ? await orderApi.approveSupplierReturn(returnId)
            : await orderApi.rejectSupplierReturn(returnId);
        if (res.data) setSupplierData(res.data);
      } else {
        const res =
          decision === 'approve'
            ? await orderApi.approveCustomerReturn(returnId)
            : await orderApi.rejectCustomerReturn(returnId);
        if (res.data) setCustomerData(res.data);
      }
      toast.success(
        decision === 'approve'
          ? 'Return approved successfully.'
          : 'Return rejected.'
      );
      onUpdated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update return status.'
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={
        kind === 'supplier'
          ? 'Supplier Return Details'
          : 'Customer Return Details'
      }
      maxWidth="xl"
    >
      <div className="space-y-5">
        {loading ? (
          <div className="space-y-3 py-4">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : kind === 'supplier' && supplierData ? (
          <>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
                    {supplierData.returnCode}
                  </h3>
                  <span
                    className={cn(
                      'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
                      getStatusBadgeClass(supplierData.status)
                    )}
                  >
                    {supplierData.status}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Supplier: {supplierData.supplierName}
                </p>
              </div>
              <span className="text-xs text-zinc-500">
                Created {formatDate(supplierData.createdAt)}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-4 border-y border-zinc-200/70 dark:border-zinc-800 py-4 text-sm">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Inventory Action
                </dt>
                <dd className="mt-1 text-zinc-900 dark:text-zinc-100">
                  {supplierData.bypassInventory
                    ? 'Bypassed (no stock deduction)'
                    : 'Deducts from Inventory on approval'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Reviewed By
                </dt>
                <dd className="mt-1 text-zinc-900 dark:text-zinc-100">
                  {supplierData.approvedByName || '—'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Reason
                </dt>
                <dd className="mt-1 text-zinc-800 dark:text-zinc-200">
                  {supplierData.reason || '—'}
                </dd>
              </div>
            </dl>

            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-zinc-50 dark:bg-zinc-900/90 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="px-3.5 py-2">Product</th>
                    <th className="px-3.5 py-2 text-right">Quantity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80">
                  {supplierData.items.map((item) => (
                    <tr key={item.itemId}>
                      <td className="px-3.5 py-2.5">
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">
                          {item.productName}
                        </p>
                        <p className="text-[11px] text-zinc-500 tabular-nums">
                          {item.sku}
                        </p>
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-medium tabular-nums">
                        {item.quantity} {item.unitOfMeasurement}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : customerData ? (
          <>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
                    {customerData.rmaNumber}
                  </h3>
                  <span
                    className={cn(
                      'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
                      getStatusBadgeClass(customerData.status)
                    )}
                  >
                    {customerData.status}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                  Invoice: {customerData.invoiceNumber} ·{' '}
                  {customerData.returnType}
                </p>
              </div>
              <span className="text-xs text-zinc-500">
                {formatDate(customerData.returnDate)}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-4 border-y border-zinc-200/70 dark:border-zinc-800 py-4 text-sm">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Refund Amount
                </dt>
                <dd className="mt-1 font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                  {formatPeso(customerData.refundAmount)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Total Items
                </dt>
                <dd className="mt-1 text-zinc-900 dark:text-zinc-100 tabular-nums">
                  {customerData.totalItems}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Reason
                </dt>
                <dd className="mt-1 text-zinc-800 dark:text-zinc-200">
                  {customerData.reason || '—'}
                </dd>
              </div>
            </dl>

            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-zinc-50 dark:bg-zinc-900/90 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="px-3.5 py-2">Product</th>
                    <th className="px-3.5 py-2 text-center">Condition</th>
                    <th className="px-3.5 py-2 text-right">Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80">
                  {customerData.items.map((item) => (
                    <tr key={item.itemId}>
                      <td className="px-3.5 py-2.5">
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">
                          {item.productName}
                        </p>
                        <p className="text-[11px] text-zinc-500 tabular-nums">
                          {item.sku}
                        </p>
                      </td>
                      <td className="px-3.5 py-2.5 text-center text-zinc-600 dark:text-zinc-400">
                        {item.isDamaged || item.isDefective
                          ? [
                              item.isDefective ? 'Defective' : null,
                              item.isDamaged ? 'Damaged' : null,
                            ]
                              .filter(Boolean)
                              .join(', ')
                          : 'Good (Restocks)'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-medium tabular-nums">
                        {item.quantity}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}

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
            className="h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-50"
          >
            Close
          </button>

          {isPending && !loading && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleDecision('reject')}
                disabled={processing}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-3.5 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-100/80 transition-colors cursor-pointer disabled:opacity-50"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>Reject</span>
              </button>
              <button
                type="button"
                onClick={() => void handleDecision('approve')}
                disabled={processing}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                {processing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                <span>Approve Return</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </BaseModal>
  );
}
