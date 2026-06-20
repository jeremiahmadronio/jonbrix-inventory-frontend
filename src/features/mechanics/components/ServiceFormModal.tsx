import { useState, type FormEvent } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import {
  serviceCatalogApi,
  type ServiceCatalogItem,
} from '../../../config/api/serviceCatalog.api';

const MAX_NAME_LENGTH = 80;

interface ServiceFormModalProps {
  isOpen: boolean;
  service: ServiceCatalogItem | null;
  onClose: () => void;
  onSaved: () => void;
}

function ServiceFormModal({
  isOpen,
  service,
  onClose,
  onSaved,
}: ServiceFormModalProps) {
  const isEdit = Boolean(service);
  const [serviceName, setServiceName] = useState(service?.serviceName ?? '');
  const [defaultFee, setDefaultFee] = useState(
    service ? String(Number(service.defaultFee || 0)) : ''
  );
  const [status, setStatus] = useState<'Active' | 'Inactive'>(
    service?.status === 'Inactive' ? 'Inactive' : 'Active'
  );
  const [submitting, setSubmitting] = useState(false);

  const trimmedName = serviceName.trim();
  const parsedFee = defaultFee.trim() === '' ? NaN : Number(defaultFee);
  const isValid =
    trimmedName.length > 0 &&
    trimmedName.length <= MAX_NAME_LENGTH &&
    Number.isFinite(parsedFee) &&
    parsedFee >= 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValid || submitting) return;

    setSubmitting(true);
    try {
      const payload = {
        serviceName: trimmedName,
        defaultFee: parsedFee,
        status,
      };
      if (isEdit && service) {
        await serviceCatalogApi.updateService(service.serviceId, payload);
        toast.success(`Service "${trimmedName}" updated.`);
      } else {
        await serviceCatalogApi.createService(payload);
        toast.success(`Service "${trimmedName}" added.`);
      }
      onSaved();
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to save service.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Service' : 'Add Service'}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="service-name"
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Service Name <span className="text-red-500">*</span>
            </label>
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {serviceName.length}/{MAX_NAME_LENGTH}
            </span>
          </div>
          <input
            id="service-name"
            type="text"
            value={serviceName}
            maxLength={MAX_NAME_LENGTH}
            onChange={(e) => setServiceName(e.target.value)}
            placeholder="e.g. Change Oil, CVT Cleaning, Brake Service"
            autoFocus
            required
            className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
          />
        </div>

        <div>
          <label
            htmlFor="service-default-fee"
            className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5"
          >
            Default Service Fee (₱) <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">
              ₱
            </span>
            <input
              id="service-default-fee"
              type="number"
              min={0}
              step="0.01"
              value={defaultFee}
              onChange={(e) => setDefaultFee(e.target.value)}
              placeholder="0.00"
              required
              className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 pl-8 pr-3 text-sm tabular-nums text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
            />
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Can be adjusted per job in the POS Terminal.
          </p>
        </div>

        <div>
          <label
            htmlFor="service-status"
            className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5"
          >
            Status
          </label>
          <div className="relative">
            <select
              id="service-status"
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
            <span>{isEdit ? 'Save Changes' : 'Add Service'}</span>
          </button>
        </div>
      </form>
    </BaseModal>
  );
}

export default ServiceFormModal;
