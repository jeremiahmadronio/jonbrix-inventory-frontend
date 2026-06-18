import { CheckCircle2, Loader2 } from 'lucide-react';
import { BaseModal } from '../../../components/ui';

export interface ReviewSaleItem {
  cartId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  mechanicName: string | null;
}

interface ConfirmSaleModalProps {
  isOpen: boolean;
  submitting: boolean;
  customerName: string;
  contactNumber: string;
  paymentMethod: 'Cash' | 'GCash' | 'PayMaya';
  items: ReviewSaleItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
  amountTendered: number;
  changeAmount: number;
  onClose: () => void;
  onConfirm: () => void;
}

function formatCurrency(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function ConfirmSaleModal({
  isOpen,
  submitting,
  customerName,
  contactNumber,
  paymentMethod,
  items,
  subtotal,
  taxRate,
  taxAmount,
  grandTotal,
  amountTendered,
  changeAmount,
  onClose,
  onConfirm,
}: ConfirmSaleModalProps) {
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={submitting ? () => {} : onClose}
      title="Review & Confirm Sale"
      maxWidth="lg"
    >
      <div className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Please review the transaction details carefully before confirming.
          Stock will be deducted immediately upon confirmation.
        </p>

        {/* Customer & Payment Meta */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/50 p-3 text-xs">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Customer
            </p>
            <p className="mt-0.5 font-semibold text-foreground truncate">
              {customerName || 'Walk-in Customer'}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Contact
            </p>
            <p className="mt-0.5 font-medium tabular-nums text-foreground">
              {contactNumber || '—'}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Payment Method
            </p>
            <p className="mt-0.5 font-semibold text-foreground">
              {paymentMethod}
            </p>
          </div>
        </div>

        {/* Items List */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
            Items ({items.reduce((sum, i) => sum + i.quantity, 0)})
          </p>
          <div className="rounded-lg border border-border overflow-hidden max-h-56 overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-zinc-50/70 dark:bg-zinc-900/50 border-b border-border sticky top-0">
                <tr className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="py-2 px-3">Item</th>
                  <th className="py-2 px-3 text-right">Qty</th>
                  <th className="py-2 px-3 text-right">Price</th>
                  <th className="py-2 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr key={item.cartId}>
                    <td className="py-2 px-3">
                      <p className="font-medium text-foreground">
                        {item.productName}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {item.sku}
                        {item.mechanicName
                          ? ` • Mechanic: ${item.mechanicName}`
                          : ''}
                      </p>
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums text-foreground">
                      {item.quantity}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums text-muted-foreground">
                      {formatCurrency(item.unitPrice)}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-semibold text-foreground">
                      {formatCurrency(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Payment Totals */}
        <div className="rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/50 p-3.5 space-y-1.5 text-xs">
          <div className="flex justify-between text-muted-foreground">
            <span>Subtotal</span>
            <span className="tabular-nums text-foreground">
              {formatCurrency(subtotal)}
            </span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>Tax ({taxRate}%)</span>
            <span className="tabular-nums text-foreground">
              {formatCurrency(taxAmount)}
            </span>
          </div>
          <div className="flex justify-between items-baseline pt-2 mt-1 border-t border-border text-sm font-bold text-foreground">
            <span>Grand Total</span>
            <span className="tabular-nums">{formatCurrency(grandTotal)}</span>
          </div>
          <div className="flex justify-between text-muted-foreground pt-1">
            <span>Amount Tendered</span>
            <span className="tabular-nums font-medium text-foreground">
              {formatCurrency(amountTendered)}
            </span>
          </div>
          <div className="flex justify-between font-semibold text-emerald-600 dark:text-emerald-400">
            <span>Change</span>
            <span className="tabular-nums">{formatCurrency(changeAmount)}</span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-9 rounded-lg border border-border bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            Back to Cart
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            <span>Confirm & Complete Sale</span>
          </button>
        </div>
      </div>
    </BaseModal>
  );
}

export default ConfirmSaleModal;
