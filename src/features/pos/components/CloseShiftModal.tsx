import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import { posApi } from '../../../config/api/pos.api';
import type { CashierShiftRow } from '../../../config/api/sales.api';

const MAX_NOTES_LENGTH = 300;

interface CloseShiftModalProps {
  shift: CashierShiftRow | null;
  isOpen: boolean;
  onClose: () => void;
  onClosed: () => void;
}

function formatCurrency(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function CloseShiftModal({
  shift,
  isOpen,
  onClose,
  onClosed,
}: CloseShiftModalProps) {
  const [actualCount, setActualCount] = useState(
    shift ? String(Number(shift.totalExpected || 0).toFixed(2)) : '0.00'
  );
  const [shiftNotes, setShiftNotes] = useState(shift?.shiftNotes ?? '');
  const [submitting, setSubmitting] = useState(false);

  const DEFAULT_CLOSE_NOTE = 'Cash count matched expected drawer balance.';

  // Sync the pre-filled cash count & notes every time the modal opens
  // so sales completed after shift start are always reflected.
  useEffect(() => {
    if (!isOpen || !shift) return;
    setActualCount(Number(shift.totalExpected || 0).toFixed(2));
    const existing = shift.shiftNotes?.trim() ?? '';
    const isOpeningDefault = existing === 'Opening cash drawer — regular shift.';
    setShiftNotes(!existing || isOpeningDefault ? DEFAULT_CLOSE_NOTE : existing);
  }, [isOpen, shift]);

  const parsedActual = Number(actualCount);
  const isValid =
    actualCount.trim() !== '' &&
    Number.isFinite(parsedActual) &&
    parsedActual >= 0;

  const expectedCash = Number(shift?.totalExpected || 0);
  const diff = isValid ? parsedActual - expectedCash : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!shift || !isValid || submitting) return;

    setSubmitting(true);
    try {
      await posApi.closeShift(shift.shiftId, {
        actualCount: parsedActual,
        shiftNotes: shiftNotes.trim() || undefined,
      });
      toast.success('Cashier shift closed.');
      onClosed();
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to close shift.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen && Boolean(shift)}
      onClose={onClose}
      title="Close Cashier Shift"
      maxWidth="md"
    >
      {shift && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5 rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/50 p-3 text-xs">
            <div>
              <p className="text-muted-foreground">Starting Cash</p>
              <p className="mt-0.5 font-semibold tabular-nums text-foreground">
                {formatCurrency(shift.startingCash)}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Cash Sales</p>
              <p className="mt-0.5 font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatCurrency(shift.cashSales)}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Expected Cash</p>
              <p className="mt-0.5 font-bold tabular-nums text-foreground">
                {formatCurrency(expectedCash)}
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="pos-actual-count"
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5"
            >
              Actual Cash Count (₱) <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">
                ₱
              </span>
              <input
                id="pos-actual-count"
                type="number"
                min={0}
                step="0.01"
                value={actualCount}
                onChange={(e) => setActualCount(e.target.value)}
                autoFocus
                required
                className="h-11 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 pl-8 pr-3 text-base font-semibold tabular-nums text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
              />
            </div>

            {isValid && (
              <p
                className={`mt-1.5 text-xs font-medium tabular-nums ${
                  diff === 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : diff > 0
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-red-600 dark:text-red-400'
                }`}
              >
                {diff === 0
                  ? 'Exact match with expected drawer cash.'
                  : diff > 0
                    ? `Over by ${formatCurrency(diff)}`
                    : `Short by ${formatCurrency(Math.abs(diff))}`}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="pos-close-notes"
                className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Closing Notes (Optional)
              </label>
              <span className="text-[11px] tabular-nums text-muted-foreground">
                {shiftNotes.length}/{MAX_NOTES_LENGTH}
              </span>
            </div>
            <input
              id="pos-close-notes"
              type="text"
              value={shiftNotes}
              maxLength={MAX_NOTES_LENGTH}
              onChange={(e) => setShiftNotes(e.target.value)}
              placeholder="Optional handover or discrepancy notes..."
              className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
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
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 px-4 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              <span>Close Shift</span>
            </button>
          </div>
        </form>
      )}
    </BaseModal>
  );
}

export default CloseShiftModal;
