import { useState, type FormEvent } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import {
  mechanicApi,
  type MechanicRow,
} from '../../../config/api/mechanic.api';

const MAX_NAME_LENGTH = 80;

interface MechanicFormModalProps {
  isOpen: boolean;
  mechanic: MechanicRow | null;
  onClose: () => void;
  onSaved: () => void;
}

function MechanicFormModal({
  isOpen,
  mechanic,
  onClose,
  onSaved,
}: MechanicFormModalProps) {
  const isEdit = Boolean(mechanic);
  const [fullName, setFullName] = useState(mechanic?.fullName ?? '');
  const [status, setStatus] = useState<'Active' | 'Inactive'>(
    mechanic?.status === 'Inactive' ? 'Inactive' : 'Active'
  );
  const [submitting, setSubmitting] = useState(false);

  const trimmedName = fullName.trim();
  const isValid =
    trimmedName.length > 0 && trimmedName.length <= MAX_NAME_LENGTH;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValid || submitting) return;

    setSubmitting(true);
    try {
      if (isEdit && mechanic) {
        await mechanicApi.updateMechanic(mechanic.mechanicId, {
          fullName: trimmedName,
          status,
        });
        toast.success(`Mechanic "${trimmedName}" updated.`);
      } else {
        await mechanicApi.createMechanic({
          fullName: trimmedName,
          status,
        });
        toast.success(`Mechanic "${trimmedName}" added.`);
      }
      onSaved();
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to save mechanic.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Mechanic' : 'Add Mechanic'}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="mechanic-full-name"
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Mechanic Name <span className="text-red-500">*</span>
            </label>
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {fullName.length}/{MAX_NAME_LENGTH}
            </span>
          </div>
          <input
            id="mechanic-full-name"
            type="text"
            value={fullName}
            maxLength={MAX_NAME_LENGTH}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Enter mechanic name (e.g. Rovhic)"
            autoFocus
            required
            className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
          />
        </div>

        <div>
          <label
            htmlFor="mechanic-status"
            className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5"
          >
            Status
          </label>
          <div className="relative">
            <select
              id="mechanic-status"
              value={status}
              onChange={(e) =>
                setStatus(
                  e.target.value === 'Inactive' ? 'Inactive' : 'Active'
                )
              }
              className="h-10 w-full appearance-none rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-9 text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors cursor-pointer"
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          </div>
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
            <span>{isEdit ? 'Save Changes' : 'Add Mechanic'}</span>
          </button>
        </div>
      </form>
    </BaseModal>
  );
}

export default MechanicFormModal;
