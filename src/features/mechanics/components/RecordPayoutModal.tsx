import { useEffect, useState, type FormEvent } from 'react';
import { format } from 'date-fns';
import { Banknote, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import {
  mechanicApi,
  type MechanicPayoutHistory,
  type MechanicRow,
} from '../../../config/api/mechanic.api';

const MAX_NOTES_LENGTH = 500;

function formatCurrency(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

interface RecordPayoutModalProps {
  isOpen: boolean;
  mechanic: MechanicRow | null;
  onClose: () => void;
  onSaved: () => void;
}

function RecordPayoutModal({
  isOpen,
  mechanic,
  onClose,
  onSaved,
}: RecordPayoutModalProps) {
  const [balance, setBalance] = useState<MechanicPayoutHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [amountInput, setAmountInput] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen || !mechanic) return;
    let cancelled = false;
    setLoading(true);
    setBalance(null);
    setAmountInput('');
    const defaultNote = `Commission payout (${format(new Date(), 'MMM d, yyyy')})`;
    setNotes(defaultNote);

    const loadBalance = async () => {
      try {
        const res = await mechanicApi.getPayoutHistory(mechanic.mechanicId);
        if (!cancelled && res.data) {
          setBalance(res.data);
          if (res.data.remainingBalance > 0) {
            setAmountInput(res.data.remainingBalance.toFixed(2));
          }
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error
              ? err.message
              : 'Failed to load mechanic balance.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadBalance();
    return () => {
      cancelled = true;
    };
  }, [isOpen, mechanic]);

  const remainingBalance = balance?.remainingBalance ?? 0;
  const parsedAmount = Number(amountInput);
  const hasValidAmount =
    amountInput.trim() !== '' &&
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    parsedAmount <= remainingBalance;

  const exceedsBalance =
    amountInput.trim() !== '' &&
    Number.isFinite(parsedAmount) &&
    parsedAmount > remainingBalance;

  const handleSetRatio = (ratio: number) => {
    if (remainingBalance > 0) {
      const value = Math.round(remainingBalance * ratio * 100) / 100;
      setAmountInput(value.toFixed(2));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!mechanic || !hasValidAmount || submitting) return;

    setSubmitting(true);
    try {
      await mechanicApi.recordPayout(mechanic.mechanicId, {
        amount: Math.round(parsedAmount * 100) / 100,
        notes: notes.trim() || undefined,
      });
      toast.success(
        `Payout of ${formatCurrency(parsedAmount)} recorded for ${mechanic.fullName}.`
      );
      onSaved();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to record payout.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Record Mechanic Payout"
      maxWidth="md"
    >
      {loading ? (
        <div className="flex items-center justify-center py-10 text-muted-foreground gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading balance...</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/50 p-3.5 space-y-2.5">
            <p className="text-sm font-semibold text-foreground">
              {mechanic?.fullName}
            </p>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <p className="text-muted-foreground">Total Earnings</p>
                <p className="mt-0.5 font-semibold tabular-nums text-foreground">
                  {formatCurrency(balance?.totalEarnings ?? 0)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Already Paid</p>
                <p className="mt-0.5 font-semibold tabular-nums text-foreground">
                  {formatCurrency(balance?.totalPaidOut ?? 0)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Remaining</p>
                <p className="mt-0.5 font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(remainingBalance)}
                </p>
              </div>
            </div>
          </div>

          {remainingBalance <= 0 && (
            <p className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
              No remaining balance available for payout.
            </p>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="payout-amount"
                className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Payout Amount (₱) <span className="text-red-500">*</span>
              </label>
              {remainingBalance > 0 && (
                <div className="flex items-center gap-1">
                  {[
                    { label: '25%', ratio: 0.25 },
                    { label: '50%', ratio: 0.5 },
                    { label: 'Full', ratio: 1 },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => handleSetRatio(opt.ratio)}
                      className="rounded border border-border px-2 py-0.5 text-[11px] font-semibold text-foreground hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <input
              id="payout-amount"
              type="number"
              step="0.01"
              min="0.01"
              max={remainingBalance > 0 ? remainingBalance : undefined}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="0.00"
              disabled={remainingBalance <= 0}
              autoFocus
              required
              className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-sm tabular-nums text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors disabled:opacity-50"
            />
            {exceedsBalance && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                Amount exceeds remaining balance of{' '}
                {formatCurrency(remainingBalance)}.
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="payout-notes"
                className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Notes
              </label>
              <span className="text-[11px] tabular-nums text-muted-foreground">
                {notes.length}/{MAX_NOTES_LENGTH}
              </span>
            </div>
            <textarea
              id="payout-notes"
              rows={3}
              maxLength={MAX_NOTES_LENGTH}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Weekly payout via cash or GCash reference..."
              disabled={remainingBalance <= 0}
              className="w-full resize-none rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors disabled:opacity-50"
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
              disabled={!hasValidAmount || submitting}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Banknote className="h-3.5 w-3.5" />
              )}
              <span>Record Payout</span>
            </button>
          </div>
        </form>
      )}
    </BaseModal>
  );
}

export default RecordPayoutModal;
