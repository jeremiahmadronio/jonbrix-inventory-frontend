import { CheckCircle2, Printer } from 'lucide-react';
import { BaseModal } from '../../../components/ui';
import type { PosCheckoutReceipt } from '../../../config/api/pos.api';

interface PosReceiptModalProps {
  receipt: PosCheckoutReceipt | null;
  onClose: () => void;
}

function formatCurrency(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function PosReceiptModal({ receipt, onClose }: PosReceiptModalProps) {
  return (
    <BaseModal
      isOpen={Boolean(receipt)}
      onClose={onClose}
      title="Sale Completed"
      maxWidth="md"
    >
      {receipt && (
        <div className="space-y-4">
          <div className="flex flex-col items-center text-center pb-3 border-b border-border">
            <CheckCircle2 className="h-10 w-10 text-emerald-600 dark:text-emerald-400 mb-2" />
            <p className="text-base font-bold text-foreground">
              JONBRIX Motorcycle Parts & Accessories
            </p>
            <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
              {receipt.invoiceCode} • {receipt.paymentMethod}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-muted-foreground">Customer:</span>{' '}
              <span className="font-medium text-foreground">
                {receipt.customerName}
              </span>
            </div>
            <div className="text-right">
              <span className="text-muted-foreground">Cashier:</span>{' '}
              <span className="font-medium text-foreground">
                {receipt.cashierName}
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-border divide-y divide-border text-xs">
            {receipt.items.map((item, idx) => (
              <div
                key={`${item.sku}-${idx}`}
                className="flex items-start justify-between gap-2 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="font-medium text-foreground truncate">
                    {item.productName}
                  </p>
                  <p className="text-muted-foreground tabular-nums">
                    {item.quantity} × {formatCurrency(item.unitPrice)}
                    {item.mechanicName ? ` • ${item.mechanicName}` : ''}
                  </p>
                </div>
                <span className="font-semibold tabular-nums text-foreground shrink-0">
                  {formatCurrency(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/50 p-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="tabular-nums text-foreground">
                {formatCurrency(receipt.subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Tax</span>
              <span className="tabular-nums text-foreground">
                {formatCurrency(receipt.taxAmount)}
              </span>
            </div>
            <div className="flex justify-between pt-1.5 mt-1 border-t border-border text-sm font-bold text-foreground">
              <span>Grand Total</span>
              <span className="tabular-nums">
                {formatCurrency(receipt.totalAmount)}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground pt-1">
              <span>Amount Tendered</span>
              <span className="tabular-nums text-foreground">
                {formatCurrency(receipt.amountTendered)}
              </span>
            </div>
            <div className="flex justify-between font-semibold text-emerald-600 dark:text-emerald-400">
              <span>Change</span>
              <span className="tabular-nums">
                {formatCurrency(receipt.changeAmount)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
            >
              New Sale
            </button>
          </div>
        </div>
      )}
    </BaseModal>
  );
}

export default PosReceiptModal;
