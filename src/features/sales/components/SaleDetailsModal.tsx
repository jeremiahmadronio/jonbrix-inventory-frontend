import { useEffect, useState } from 'react';
import { Loader2, Receipt } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import { salesApi, type SaleDetails } from '../../../config/api/sales.api';

interface SaleDetailsModalProps {
  invoiceId: number | null;
  onClose: () => void;
}

function formatCurrency(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateTime(value: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function SaleDetailsModal({ invoiceId, onClose }: SaleDetailsModalProps) {
  const [details, setDetails] = useState<SaleDetails | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!invoiceId) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const res = await salesApi.getSaleDetails(invoiceId);
        if (!cancelled && res.data) {
          setDetails(res.data);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load invoice details.');
          onClose();
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [invoiceId, onClose]);

  const statusBadgeClass = (status: string) => {
    const s = status.toLowerCase();
    if (s === 'completed') {
      return 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-400';
    }
    if (s === 'refunded') {
      return 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-900/60 text-amber-700 dark:text-amber-400';
    }
    return 'bg-red-50 dark:bg-red-950/50 border-red-200/80 dark:border-red-900/60 text-red-700 dark:text-red-400';
  };

  return (
    <BaseModal
      isOpen={Boolean(invoiceId)}
      onClose={onClose}
      title={details ? `Invoice ${details.invoiceCode}` : 'Invoice Details'}
      maxWidth="xl"
    >
      {loading || !details ? (
        <div className="py-12 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading invoice details...</span>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Header Meta */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-zinc-50 dark:bg-zinc-900">
                <Receipt className="h-4 w-4 text-muted-foreground" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-semibold text-foreground tabular-nums">
                    {details.invoiceCode}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(
                      details.status
                    )}`}
                  >
                    {details.status}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {formatDateTime(details.createdAt)}
                </p>
              </div>
            </div>

            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Grand Total
              </p>
              <p className="text-xl font-bold tabular-nums text-foreground">
                {formatCurrency(details.totalAmount)}
              </p>
            </div>
          </div>

          {/* Key Info Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 rounded-lg bg-muted/30 p-3.5 text-sm sm:rounded-none sm:bg-transparent sm:p-0">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Customer
              </p>
              <p className="mt-0.5 font-medium text-foreground truncate">
                {details.customerName}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Cashier
              </p>
              <p className="mt-0.5 font-medium text-foreground truncate">
                {details.cashierName}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                POS Terminal
              </p>
              <p className="mt-0.5 font-medium text-foreground truncate">
                {details.terminalName}
              </p>
            </div>
          </div>

          {/* Line Items */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Items ({details.items.length})
            </p>
            <div className="rounded-lg border border-border overflow-hidden">
              {/* Mobile stacked rows */}
              <div className="divide-y divide-border sm:hidden">
                {details.items.map((item) => (
                  <div key={item.soldItemId} className="space-y-1 px-3.5 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 flex-1 text-sm font-medium leading-snug text-foreground">
                        {item.productName}
                      </p>
                      <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                        {formatCurrency(item.lineTotal)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate">
                        {item.sku}
                        {item.mechanicName ? ` • ${item.mechanicName}` : ''}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {item.quantity} × {formatCurrency(item.unitPrice)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <table className="hidden w-full text-left border-collapse text-sm sm:table">
                <thead>
                  <tr className="border-b border-border bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="py-2.5 px-3">Item</th>
                    <th className="py-2.5 px-3 text-right">Qty</th>
                    <th className="py-2.5 px-3 text-right">Unit Price</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {details.items.map((item) => (
                    <tr key={item.soldItemId}>
                      <td className="py-2.5 px-3">
                        <p className="font-medium text-foreground">
                          {item.productName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.sku}
                          {item.mechanicName
                            ? ` • Mechanic: ${item.mechanicName}`
                            : ''}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-foreground">
                        {item.quantity}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">
                        {formatCurrency(item.unitPrice)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums font-medium text-foreground">
                        {formatCurrency(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals & Payments */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="rounded-lg border border-border bg-zinc-50/60 dark:bg-zinc-900/40 p-3.5 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Payment Breakdown
              </p>
              {details.payments.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No payment records.
                </p>
              ) : (
                details.payments.map((p) => (
                  <div
                    key={p.paymentId}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="text-foreground font-medium">
                      {p.paymentMethod} ({p.paymentStatus})
                    </span>
                    <span className="tabular-nums font-semibold text-foreground">
                      {formatCurrency(p.amountPaid)}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-lg border border-border bg-zinc-50/60 dark:bg-zinc-900/40 p-3.5 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="tabular-nums text-foreground">
                  {formatCurrency(details.subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Tax</span>
                <span className="tabular-nums text-foreground">
                  {formatCurrency(details.taxAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Service Charge</span>
                <span className="tabular-nums text-foreground">
                  {formatCurrency(details.serviceCharge)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 mt-1 border-t border-border text-sm font-semibold text-foreground">
                <span>Total</span>
                <span className="tabular-nums">
                  {formatCurrency(details.totalAmount)}
                </span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end pt-3 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="h-10 sm:h-9 w-full sm:w-auto rounded-lg bg-zinc-900 dark:bg-zinc-100 px-5 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </BaseModal>
  );
}

export default SaleDetailsModal;
