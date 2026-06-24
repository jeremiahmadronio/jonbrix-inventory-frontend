import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ChevronDown, Loader2, Minus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import { orderApi } from '../../../config/api/order.api';
import { salesApi, type SaleDetails } from '../../../config/api/sales.api';

type ItemCondition = 'good' | 'defective' | 'damaged';

interface ReturnItemRow {
  productId: number;
  productName: string;
  sku: string;
  purchasedQty: number;
  unitPrice: number;
  selected: boolean;
  returnQty: number;
  returnQtyInput: string;
  condition: ItemCondition;
}

interface ProcessReturnModalProps {
  invoiceId: number | null;
  onClose: () => void;
  onCompleted: () => void;
}

const MAX_REASON_LENGTH = 300;

function formatCurrency(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function ProcessReturnModal({
  invoiceId,
  onClose,
  onCompleted,
}: ProcessReturnModalProps) {
  const [sale, setSale] = useState<SaleDetails | null>(null);
  const [rows, setRows] = useState<ReturnItemRow[]>([]);
  const [returnType, setReturnType] = useState<'Refund' | 'Exchange'>('Refund');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!invoiceId) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setSale(null);
      setRows([]);
      setReason('');
      setReturnType('Refund');
      try {
        const res = await salesApi.getSaleDetails(invoiceId);
        if (!cancelled && res.data) {
          setSale(res.data);
          const byProduct = new Map<number, ReturnItemRow>();
          for (const item of res.data.items) {
            if (item.isService || item.productId === null) continue;
            const existing = byProduct.get(item.productId);
            if (existing) {
              existing.purchasedQty += item.quantity;
            } else {
              byProduct.set(item.productId, {
                productId: item.productId,
                productName: item.productName,
                sku: item.sku,
                purchasedQty: item.quantity,
                unitPrice: Number(item.unitPrice || 0),
                selected: true,
                returnQty: item.quantity,
                returnQtyInput: String(item.quantity),
                condition: 'good',
              });
            }
          }
          setRows(Array.from(byProduct.values()));
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load invoice items.');
          onClose();
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [invoiceId, onClose]);

  const selectedRows = useMemo(
    () => rows.filter((r) => r.selected && r.returnQty > 0),
    [rows]
  );

  const totalRefund = useMemo(() => {
    if (returnType === 'Exchange') return 0;
    return selectedRows.reduce(
      (sum, r) => sum + r.unitPrice * r.returnQty,
      0
    );
  }, [returnType, selectedRows]);

  const isValid =
    Boolean(sale) &&
    selectedRows.length > 0 &&
    reason.trim().length > 0 &&
    reason.trim().length <= MAX_REASON_LENGTH;

  const updateRow = (productId: number, patch: Partial<ReturnItemRow>) => {
    setRows((prev) =>
      prev.map((r) => (r.productId === productId ? { ...r, ...patch } : r))
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!sale || !isValid || submitting) return;

    setSubmitting(true);
    try {
      await orderApi.createCustomerReturn({
        invoiceId: sale.invoiceId,
        returnType,
        reason: reason.trim(),
        refundAmount: Number(totalRefund.toFixed(2)),
        autoApprove: true,
        items: selectedRows.map((r) => ({
          productId: r.productId,
          quantity: r.returnQty,
          isDefective: r.condition === 'defective',
          isDamaged: r.condition === 'damaged',
        })),
      });
      toast.success(
        returnType === 'Refund'
          ? `Refund processed for ${sale.invoiceCode}.`
          : `Product exchange processed for ${sale.invoiceCode}.`
      );
      onCompleted();
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to process return.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={Boolean(invoiceId)}
      onClose={submitting ? () => {} : onClose}
      title="Process Product Return"
      maxWidth="lg"
    >
      {loading || !sale ? (
        <div className="py-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading invoice items...</span>
        </div>
      ) : rows.length === 0 ? (
        <div className="py-8 text-center space-y-3">
          <p className="text-sm font-medium text-foreground">
            No returnable physical products on {sale.invoiceCode}
          </p>
          <p className="text-xs text-muted-foreground">
            Only physical products can be returned or exchanged.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-900 cursor-pointer"
          >
            Close
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Invoice Meta */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-border text-sm">
            <div>
              <p className="font-semibold text-foreground tabular-nums">
                {sale.invoiceCode}
              </p>
              <p className="text-xs text-muted-foreground">
                {sale.customerName}
              </p>
            </div>

            {/* Clean Segmented Toggle */}
            <div className="inline-flex items-center rounded-lg border border-border bg-zinc-100/80 dark:bg-zinc-900 p-0.5">
              <button
                type="button"
                onClick={() => setReturnType('Refund')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  returnType === 'Refund'
                    ? 'bg-white dark:bg-zinc-800 text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Cash Refund
              </button>
              <button
                type="button"
                onClick={() => setReturnType('Exchange')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  returnType === 'Exchange'
                    ? 'bg-white dark:bg-zinc-800 text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Product Exchange
              </button>
            </div>
          </div>

          {/* Items List */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted-foreground">
              Items to Return
            </label>
            <div className="rounded-lg border border-border divide-y divide-border max-h-56 overflow-y-auto">
              {rows.map((row) => (
                <div key={row.productId} className="p-3 space-y-2.5">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={row.selected}
                        onChange={(e) =>
                          updateRow(row.productId, {
                            selected: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded border-border accent-zinc-900 dark:accent-zinc-100 cursor-pointer shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {row.productName}
                        </p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          Purchased: {row.purchasedQty} ·{' '}
                          {formatCurrency(row.unitPrice)} each
                        </p>
                      </div>
                    </div>
                  </label>

                  {row.selected && (
                    <div className="grid grid-cols-12 gap-2 pl-6">
                      <div className="col-span-4 flex items-center h-9 rounded-lg border border-border bg-white dark:bg-zinc-900 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => {
                            const next = Math.max(1, row.returnQty - 1);
                            updateRow(row.productId, {
                              returnQty: next,
                              returnQtyInput: String(next),
                            });
                          }}
                          disabled={row.returnQty <= 1}
                          aria-label={`Decrease quantity for ${row.productName}`}
                          className="h-full px-2 text-muted-foreground hover:text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={row.returnQtyInput}
                          aria-label={`Return quantity for ${row.productName}`}
                          onChange={(e) => {
                            const raw = e.target.value.replace(/\D/g, '');
                            if (raw === '') {
                              updateRow(row.productId, {
                                returnQtyInput: '',
                                returnQty: 0,
                              });
                              return;
                            }
                            const clamped = Math.min(
                              row.purchasedQty,
                              Number(raw)
                            );
                            updateRow(row.productId, {
                              returnQtyInput: String(clamped),
                              returnQty: clamped,
                            });
                          }}
                          onBlur={() => {
                            const clamped = Math.max(
                              1,
                              Math.min(row.purchasedQty, row.returnQty || 1)
                            );
                            updateRow(row.productId, {
                              returnQty: clamped,
                              returnQtyInput: String(clamped),
                            });
                          }}
                          className="h-full w-full min-w-0 bg-transparent text-center text-sm font-medium tabular-nums text-foreground focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = Math.min(
                              row.purchasedQty,
                              row.returnQty + 1
                            );
                            updateRow(row.productId, {
                              returnQty: next,
                              returnQtyInput: String(next),
                            });
                          }}
                          disabled={row.returnQty >= row.purchasedQty}
                          aria-label={`Increase quantity for ${row.productName}`}
                          className="h-full px-2 text-muted-foreground hover:text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="col-span-8 relative">
                        <select
                          value={row.condition}
                          aria-label={`Condition for ${row.productName}`}
                          onChange={(e) =>
                            updateRow(row.productId, {
                              condition: e.target.value as ItemCondition,
                            })
                          }
                          className="h-9 w-full appearance-none rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 cursor-pointer"
                        >
                          <option value="good">
                            Good Condition (Restockable)
                          </option>
                          <option value="defective">
                            Defective (Non-Sellable)
                          </option>
                          <option value="damaged">
                            Damaged (Physical Damage)
                          </option>
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Return Reason */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="return-reason"
                className="block text-xs font-medium text-muted-foreground"
              >
                Reason <span className="text-red-500">*</span>
              </label>
              <span className="text-[11px] tabular-nums text-muted-foreground">
                {reason.length}/{MAX_REASON_LENGTH}
              </span>
            </div>
            <textarea
              id="return-reason"
              rows={3}
              maxLength={MAX_REASON_LENGTH}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter reason for return..."
              required
              className="w-full rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors resize-none"
            />
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-border">
            <div>
              <p className="text-xs text-muted-foreground">
                {returnType === 'Refund' ? 'Total Refund' : 'Product Exchange'}
              </p>
              <p className="text-base font-semibold tabular-nums text-foreground">
                {returnType === 'Refund'
                  ? formatCurrency(totalRefund)
                  : 'No cash refund'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="h-9 rounded-lg border border-border bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isValid || submitting}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>
                  {returnType === 'Refund'
                    ? 'Confirm Refund'
                    : 'Confirm Exchange'}
                </span>
              </button>
            </div>
          </div>
        </form>
      )}
    </BaseModal>
  );
}

export default ProcessReturnModal;
