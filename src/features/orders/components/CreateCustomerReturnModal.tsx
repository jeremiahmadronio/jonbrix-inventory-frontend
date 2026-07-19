import { useEffect, useState, type FormEvent } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import {
  orderApi,
  type ReturnableInvoiceOption,
} from '../../../config/api/order.api';

const MAX_REASON_LENGTH = 300;

interface DraftCustomerLine {
  productId: number;
  sku: string;
  productName: string;
  unitOfMeasurement: string;
  maxQty: number;
  unitPrice: number;
  selected: boolean;
  quantity: string;
  isDefective: boolean;
  isDamaged: boolean;
}

interface CreateCustomerReturnModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function CreateCustomerReturnModal({
  isOpen,
  onClose,
  onSuccess,
}: CreateCustomerReturnModalProps) {
  const [invoices, setInvoices] = useState<ReturnableInvoiceOption[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(true);

  const [invoiceId, setInvoiceId] = useState('');
  const [returnType, setReturnType] = useState<'Refund' | 'Exchange'>('Refund');
  const [reason, setReason] = useState('Item returned by customer.');
  const [lines, setLines] = useState<DraftCustomerLine[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    orderApi
      .getReturnableInvoices()
      .then((res) => {
        if (!cancelled) setInvoices(res.data ?? []);
      })
      .catch(() => {
        if (!cancelled) setInvoices([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingInvoices(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleInvoiceChange = (nextId: string) => {
    setInvoiceId(nextId);
    const inv = invoices.find((i) => String(i.invoiceId) === nextId);
    setLines(
      inv
        ? inv.items.map((it) => ({
            productId: it.productId,
            sku: it.sku,
            productName: it.productName,
            unitOfMeasurement: it.unitOfMeasurement,
            maxQty: it.quantity,
            unitPrice: it.unitPrice,
            selected: false,
            quantity: '1',
            isDefective: false,
            isDamaged: false,
          }))
        : []
    );
    setError(null);
  };

  const computedRefund = lines.reduce((sum, line) => {
    if (!line.selected) return sum;
    const qty = Number.parseInt(line.quantity, 10) || 0;
    return sum + qty * line.unitPrice;
  }, 0);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!invoiceId) {
      setError('Please select a sales invoice.');
      return;
    }
    const chosen = lines.filter((l) => l.selected);
    if (chosen.length === 0) {
      setError('Select at least one item from the invoice to return.');
      return;
    }
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setError('Please enter a reason for the customer return.');
      return;
    }

    const payloadItems = [];
    for (const line of chosen) {
      const qty = Number.parseInt(line.quantity, 10);
      if (Number.isNaN(qty) || qty < 1 || qty > line.maxQty) {
        setError(
          `Return quantity for "${line.productName}" must be between 1 and ${line.maxQty}.`
        );
        return;
      }
      payloadItems.push({
        productId: line.productId,
        quantity: qty,
        isDefective: line.isDefective,
        isDamaged: line.isDamaged,
      });
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await orderApi.createCustomerReturn({
        invoiceId: Number(invoiceId),
        returnType,
        reason: trimmedReason,
        refundAmount: returnType === 'Refund' ? computedRefund : 0,
        items: payloadItems,
      });
      toast.success(
        `Created customer return ${res.data?.rmaNumber ?? ''} successfully.`
      );
      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create customer return.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="New Customer Return"
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Invoice & Return Type */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="cr-invoice-select"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Sales Invoice <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <select
                id="cr-invoice-select"
                value={invoiceId}
                onChange={(e) => handleInvoiceChange(e.target.value)}
                disabled={submitting || loadingInvoices}
                className="h-10 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-zinc-950 dark:text-zinc-100 outline-none focus:border-zinc-400 dark:focus:border-zinc-600 cursor-pointer"
              >
                <option value="">
                  {loadingInvoices
                    ? 'Loading invoices...'
                    : invoices.length === 0
                      ? 'No sales invoices recorded yet'
                      : 'Select Invoice'}
                </option>
                {invoices.map((inv) => (
                  <option key={inv.invoiceId} value={inv.invoiceId}>
                    {inv.invoiceNumber} ({inv.invoiceDate})
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            </div>
          </div>

          <div>
            <label
              htmlFor="cr-type-select"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Return Type
            </label>
            <div className="relative">
              <select
                id="cr-type-select"
                value={returnType}
                onChange={(e) =>
                  setReturnType(
                    e.target.value === 'Exchange' ? 'Exchange' : 'Refund'
                  )
                }
                disabled={submitting}
                className="h-10 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-zinc-950 dark:text-zinc-100 outline-none focus:border-zinc-400 dark:focus:border-zinc-600 cursor-pointer"
              >
                <option value="Refund">Refund</option>
                <option value="Exchange">Exchange</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            </div>
          </div>
        </div>

        {/* Invoice Items */}
        {lines.length > 0 && (
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-zinc-50 dark:bg-zinc-900/90 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="px-3 py-2 w-10" />
                  <th className="px-3 py-2">Product</th>
                  <th className="px-3 py-2 text-center w-24">Qty</th>
                  <th className="px-3 py-2 text-center">Condition</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80">
                {lines.map((line) => (
                  <tr key={line.productId}>
                    <td className="px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={line.selected}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l) =>
                              l.productId === line.productId
                                ? { ...l, selected: e.target.checked }
                                : l
                            )
                          )
                        }
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-zinc-900 dark:text-zinc-100">
                        {line.productName}
                      </p>
                      <p className="text-[11px] text-zinc-500 tabular-nums">
                        Purchased: {line.maxQty} · {formatPeso(line.unitPrice)}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={line.quantity}
                        disabled={!line.selected || submitting}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l) =>
                              l.productId === line.productId
                                ? {
                                    ...l,
                                    quantity: e.target.value
                                      .replace(/\D/g, '')
                                      .slice(0, 5),
                                  }
                                : l
                            )
                          )
                        }
                        className="h-8 w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-center tabular-nums outline-none disabled:opacity-40"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-center gap-3">
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={!line.selected || submitting}
                            checked={line.isDefective}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((l) =>
                                  l.productId === line.productId
                                    ? { ...l, isDefective: e.target.checked }
                                    : l
                                )
                              )
                            }
                          />
                          <span>Defective</span>
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={!line.selected || submitting}
                            checked={line.isDamaged}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((l) =>
                                  l.productId === line.productId
                                    ? { ...l, isDamaged: e.target.checked }
                                    : l
                                )
                              )
                            }
                          />
                          <span>Damaged</span>
                        </label>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {returnType === 'Refund' && lines.some((l) => l.selected) && (
          <div className="flex items-center justify-between rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 px-3.5 py-2.5 text-xs">
            <span className="text-zinc-600 dark:text-zinc-400">
              Estimated Refund Amount
            </span>
            <strong className="text-sm font-bold text-zinc-950 dark:text-zinc-100 tabular-nums">
              {formatPeso(computedRefund)}
            </strong>
          </div>
        )}

        {/* Reason */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="cr-reason-input"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Reason <span className="text-red-500">*</span>
            </label>
            <span className="text-[11px] tabular-nums text-zinc-400">
              {reason.length}/{MAX_REASON_LENGTH}
            </span>
          </div>
          <textarea
            id="cr-reason-input"
            rows={2}
            maxLength={MAX_REASON_LENGTH}
            value={reason}
            onChange={(e) =>
              setReason(e.target.value.slice(0, MAX_REASON_LENGTH))
            }
            placeholder="e.g. Wrong fitment, defective part, or customer exchange..."
            disabled={submitting}
            className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 outline-none focus:border-zinc-400 dark:focus:border-zinc-600 resize-none"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="text-xs font-medium text-red-600 dark:text-red-400"
          >
            {error}
          </p>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-zinc-200/70 dark:border-zinc-800 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || invoices.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 cursor-pointer disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Submit Return</span>
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
