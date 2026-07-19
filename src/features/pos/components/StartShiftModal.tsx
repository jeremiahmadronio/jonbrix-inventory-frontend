import { useState, type FormEvent } from 'react';
import { ArrowLeft, Loader2, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import { posApi } from '../../../config/api/pos.api';
import type { CashierShiftRow } from '../../../config/api/sales.api';

const QUICK_PRESETS = [200, 500, 1000, 2000];
const MAX_NOTES_LENGTH = 300;

interface StartShiftModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBack: () => void;
  onStarted: (shift: CashierShiftRow) => void;
}

const DEFAULT_START_SHIFT_NOTE = 'Opening cash drawer — regular shift.';

function StartShiftModal({
  isOpen,
  onClose,
  onBack,
  onStarted,
}: StartShiftModalProps) {
  const [startingCash, setStartingCash] = useState('0.00');
  const [shiftNotes, setShiftNotes] = useState(DEFAULT_START_SHIFT_NOTE);
  const [submitting, setSubmitting] = useState(false);

  const parsedAmount = Number(startingCash);
  const isValid =
    startingCash.trim() !== '' &&
    Number.isFinite(parsedAmount) &&
    parsedAmount >= 0;

  const handleQuickAdd = (increment: number) => {
    const current = Number.isFinite(parsedAmount) ? parsedAmount : 0;
    setStartingCash((current + increment).toFixed(2));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValid || submitting) return;

    setSubmitting(true);
    try {
      const res = await posApi.startShift({
        startingCash: parsedAmount,
        shiftNotes: shiftNotes.trim() || undefined,
      });
      toast.success('Cashier shift started.');
      if (res.data) {
        onStarted(res.data);
      }
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to start shift.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Start Shift"
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-3 pb-3 border-b border-border">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 shrink-0">
            <Wallet className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Open Cash Drawer
            </p>
            <p className="text-xs text-muted-foreground">
              Enter the starting cash placed in the drawer.
            </p>
          </div>
        </div>

        {/* Starting Cash */}
        <div>
          <label
            htmlFor="pos-starting-cash"
            className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5"
          >
            Starting Cash (₱) <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">
              ₱
            </span>
            <input
              id="pos-starting-cash"
              type="number"
              min={0}
              step="0.01"
              value={startingCash}
              onChange={(e) => setStartingCash(e.target.value)}
              autoFocus
              required
              className="h-11 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 pl-8 pr-3 text-base font-semibold tabular-nums text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
            />
          </div>
        </div>

        {/* Quick Add Presets */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Quick Add Presets
            </span>
            <button
              type="button"
              onClick={() => setStartingCash('0.00')}
              className="text-[11px] font-semibold uppercase tracking-wider text-red-600 dark:text-red-400 hover:underline cursor-pointer"
            >
              Clear Amount
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {QUICK_PRESETS.map((amount) => (
              <button
                key={amount}
                type="button"
                onClick={() => handleQuickAdd(amount)}
                className="h-9 rounded-lg border border-border bg-white dark:bg-zinc-900 text-xs font-semibold tabular-nums text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                +₱{amount}
              </button>
            ))}
          </div>
        </div>

        {/* Shift Notes */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="pos-shift-notes"
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Shift Notes (Optional)
            </label>
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {shiftNotes.length}/{MAX_NOTES_LENGTH}
            </span>
          </div>
          <input
            id="pos-shift-notes"
            type="text"
            value={shiftNotes}
            maxLength={MAX_NOTES_LENGTH}
            onChange={(e) => setShiftNotes(e.target.value)}
            placeholder="e.g. Received change from morning shift"
            className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
          />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2.5 pt-3 border-t border-border">
          <button
            type="button"
            onClick={onBack}
            disabled={submitting}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>

          <button
            type="submit"
            disabled={!isValid || submitting}
            className="inline-flex flex-1 h-10 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 text-xs font-semibold uppercase tracking-wider text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Open Register & Start Shift</span>
          </button>
        </div>
      </form>
    </BaseModal>
  );
}

export default StartShiftModal;
