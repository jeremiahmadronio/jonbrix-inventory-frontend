import { useState, type FormEvent } from 'react';
import { ChevronDown, Wrench } from 'lucide-react';
import { BaseModal } from '../../../components/ui';
import type {
  PosCatalogItem,
  PosMechanicOption,
} from '../../../config/api/pos.api';

interface AssignServiceModalProps {
  service: PosCatalogItem | null;
  mechanics: PosMechanicOption[];
  onClose: () => void;
  onConfirm: (
    service: PosCatalogItem,
    mechanicId: number,
    customPrice: number
  ) => void;
}

function AssignServiceModal({
  service,
  mechanics,
  onClose,
  onConfirm,
}: AssignServiceModalProps) {
  const [mechanicId, setMechanicId] = useState<string>(
    mechanics.length > 0 ? String(mechanics[0].mechanicId) : ''
  );
  const [priceInput, setPriceInput] = useState<string>(
    service ? String(Number(service.posPrice || 0)) : ''
  );

  const parsedPrice = priceInput.trim() === '' ? NaN : Number(priceInput);
  const isValid =
    Boolean(service) &&
    mechanicId !== '' &&
    Number.isFinite(parsedPrice) &&
    parsedPrice >= 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!service || !isValid) return;
    onConfirm(service, Number(mechanicId), parsedPrice);
    onClose();
  };

  return (
    <BaseModal
      isOpen={Boolean(service)}
      onClose={onClose}
      title="Assign Service Job"
      maxWidth="md"
    >
      {service && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-3 rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/50 p-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-white dark:bg-zinc-900 shrink-0">
              <Wrench className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">
                {service.productName}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {service.sku}
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="pos-assign-mechanic"
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5"
            >
              Assigned Mechanic <span className="text-red-500">*</span>
            </label>
            {mechanics.length === 0 ? (
              <p className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                No active mechanics available. Please add an active mechanic in
                the Services page first.
              </p>
            ) : (
              <div className="relative">
                <select
                  id="pos-assign-mechanic"
                  value={mechanicId}
                  onChange={(e) => setMechanicId(e.target.value)}
                  required
                  className="h-10 w-full appearance-none rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-9 text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors cursor-pointer"
                >
                  {mechanics.map((m) => (
                    <option key={m.mechanicId} value={m.mechanicId}>
                      {m.fullName}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="pos-service-price"
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5"
            >
              Service Fee (₱) <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">
                ₱
              </span>
              <input
                id="pos-service-price"
                type="number"
                min={0}
                step="0.01"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                autoFocus
                required
                className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 pl-8 pr-3 text-sm font-semibold tabular-nums text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-border bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isValid}
              className="h-9 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              Add to Cart
            </button>
          </div>
        </form>
      )}
    </BaseModal>
  );
}

export default AssignServiceModal;
