import { useEffect, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { History, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import {
  mechanicApi,
  type MechanicPayoutHistory,
  type MechanicRow,
} from '../../../config/api/mechanic.api';

function formatCurrency(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateTime(iso: string): string {
  try {
    return format(parseISO(iso), 'MMM d, yyyy, h:mm a');
  } catch {
    return iso;
  }
}

interface PayoutHistoryModalProps {
  isOpen: boolean;
  mechanic: MechanicRow | null;
  onClose: () => void;
}

function PayoutHistoryModal({
  isOpen,
  mechanic,
  onClose,
}: PayoutHistoryModalProps) {
  const [history, setHistory] = useState<MechanicPayoutHistory | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen || !mechanic) return;
    let cancelled = false;
    setLoading(true);
    setHistory(null);

    const loadHistory = async () => {
      try {
        const res = await mechanicApi.getPayoutHistory(mechanic.mechanicId);
        if (!cancelled && res.data) {
          setHistory(res.data);
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error
              ? err.message
              : 'Failed to load payout history.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadHistory();
    return () => {
      cancelled = true;
    };
  }, [isOpen, mechanic]);

  const payouts = history?.payouts ?? [];

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={
        mechanic ? `Payout History — ${mechanic.fullName}` : 'Payout History'
      }
      maxWidth="lg"
    >
      {loading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading payout history...</span>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="flex flex-col justify-between rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/50 p-2.5 sm:p-3">
              <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-muted-foreground leading-tight">
                Total Earnings
              </p>
              <p className="mt-1.5 text-sm sm:text-base font-bold tabular-nums text-foreground truncate">
                {formatCurrency(history?.totalEarnings ?? 0)}
              </p>
            </div>
            <div className="flex flex-col justify-between rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/50 p-2.5 sm:p-3">
              <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-muted-foreground leading-tight">
                Total Paid Out
              </p>
              <p className="mt-1.5 text-sm sm:text-base font-bold tabular-nums text-foreground truncate">
                {formatCurrency(history?.totalPaidOut ?? 0)}
              </p>
            </div>
            <div className="flex flex-col justify-between rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/50 p-2.5 sm:p-3">
              <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-muted-foreground leading-tight">
                Remaining
              </p>
              <p className="mt-1.5 text-sm sm:text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400 truncate">
                {formatCurrency(history?.remainingBalance ?? 0)}
              </p>
            </div>
          </div>

          {payouts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border py-12 text-center">
              <History className="mx-auto h-8 w-8 text-muted-foreground opacity-40" />
              <p className="mt-2 text-sm font-medium text-foreground">
                No payouts recorded yet
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Recorded payouts for {mechanic?.fullName} will appear here.
              </p>
            </div>
          ) : (
            <div className="max-h-72 overflow-auto rounded-lg border border-border">
              {/* Mobile Card List */}
              <div className="divide-y divide-border sm:hidden">
                {payouts.map((p) => (
                  <div key={p.payoutId} className="space-y-1 px-3.5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-foreground tabular-nums">
                        {formatDateTime(p.payoutDate)}
                      </p>
                      <span className="shrink-0 text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(p.amount)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      By {p.processedByName}
                    </p>
                    {p.notes && (
                      <p className="text-xs text-muted-foreground italic">
                        {p.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <table className="hidden w-full text-left border-collapse text-sm sm:table">
                <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-900 border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="py-2.5 px-3">Date &amp; Time</th>
                    <th className="py-2.5 px-3">Processed By</th>
                    <th className="py-2.5 px-3">Notes</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {payouts.map((p) => (
                    <tr
                      key={p.payoutId}
                      className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40"
                    >
                      <td className="py-2.5 px-3 whitespace-nowrap text-xs text-foreground">
                        {formatDateTime(p.payoutDate)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-xs text-muted-foreground">
                        {p.processedByName}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-muted-foreground">
                        {p.notes || '—'}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-right font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(p.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex justify-end pt-2 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="h-10 sm:h-9 w-full sm:w-auto rounded-lg border border-border bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </BaseModal>
  );
}

export default PayoutHistoryModal;
