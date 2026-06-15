import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import {
  mechanicApi,
  type MechanicSummary,
} from '../../../config/api/mechanic.api';

interface ServiceSplitSettingsModalProps {
  isOpen: boolean;
  currentMechanicSharePercent: number;
  onClose: () => void;
  onSaved: (updatedSummary: MechanicSummary) => void;
}

function ServiceSplitSettingsModal({
  isOpen,
  currentMechanicSharePercent,
  onClose,
  onSaved,
}: ServiceSplitSettingsModalProps) {
  const [shareInput, setShareInput] = useState(
    String(currentMechanicSharePercent)
  );
  const [submitting, setSubmitting] = useState(false);

  const parsed = shareInput.trim() === '' ? NaN : Number(shareInput);
  const isValid =
    Number.isInteger(parsed) && parsed >= 0 && parsed <= 100;
  const storeSharePreview = isValid ? 100 - parsed : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValid || submitting) return;

    setSubmitting(true);
    try {
      const res = await mechanicApi.updateServiceSplit(parsed);
      toast.success(
        `Service split updated to ${parsed}% mechanic / ${100 - parsed}% store.`
      );
      if (res.data) {
        onSaved(res.data);
      }
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to update service split settings.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Commission Split Settings"
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Configure the revenue split percentage between the mechanic and the
          store.
        </p>
        <div>
          <label
            htmlFor="mechanic-share-percent"
            className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5"
          >
            Mechanic Share (%)
          </label>
          <input
            id="mechanic-share-percent"
            type="number"
            min={0}
            max={100}
            step={1}
            value={shareInput}
            onChange={(e) => setShareInput(e.target.value)}
            autoFocus
            required
            className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-sm tabular-nums text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
          />
          {!isValid && shareInput.trim() !== '' ? (
            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
              Enter a whole number between 0 and 100.
            </p>
          ) : (
            <div className="mt-2.5 flex items-center justify-between rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/50 px-3 py-2 text-xs">
              <span className="text-muted-foreground">
                Mechanic Share:{' '}
                <strong className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {isValid ? `${parsed}%` : '—'}
                </strong>
              </span>
              <span className="text-muted-foreground">
                Store Share:{' '}
                <strong className="text-foreground tabular-nums">
                  {storeSharePreview !== null ? `${storeSharePreview}%` : '—'}
                </strong>
              </span>
            </div>
          )}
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
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Save Settings</span>
          </button>
        </div>
      </form>
    </BaseModal>
  );
}

export default ServiceSplitSettingsModal;
