import { useState, type FormEvent } from 'react';
import { ArrowRight, ChevronDown, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import {
  inventoryApi,
  type InventoryAdjustmentType,
  type InventoryItem,
} from '../../../config/api/inventory.api';
import { cn } from '../../../utils/cn';

const MAX_QTY_DIGITS = 7;
const MAX_NOTE_LENGTH = 120;

const REASON_PRESETS: Record<
  Exclude<InventoryAdjustmentType, 'NONE'>,
  string[]
> = {
  RESTOCK: [
    'Supplier Delivery',
    'Manual Restock',
    'Customer Return',
    'Inventory Recount',
    'Other',
  ],
  DEDUCT: [
    'Damaged',
    'Lost / Missing',
    'Expired',
    'Defective',
    'Internal Use',
    'Other',
  ],
  SET_ACTUAL: [
    'Physical Recount',
    'Audit Correction',
    'Damaged / Shrinkage',
    'Other',
  ],
};

interface InventoryAdjustModalProps {
  isOpen: boolean;
  item: InventoryItem;
  onClose: () => void;
  onSuccess: () => void;
}

export function InventoryAdjustModal({
  isOpen,
  item,
  onClose,
  onSuccess,
}: InventoryAdjustModalProps) {
  const [adjustmentType, setAdjustmentType] =
    useState<InventoryAdjustmentType>('DEDUCT');
  const [quantityInput, setQuantityInput] = useState('');
  const [reorderLevelInput, setReorderLevelInput] = useState(() =>
    String(item.reorderLevel)
  );
  const [reasonPreset, setReasonPreset] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTypeChange = (next: InventoryAdjustmentType) => {
    setAdjustmentType(next);
    setQuantityInput(next === 'SET_ACTUAL' ? String(item.quantity) : '');
    setReasonPreset('');
    setCustomNote('');
    setError(null);
  };

  const parsedQty = Number.parseInt(quantityInput, 10);
  const safeQty = Number.isNaN(parsedQty) ? 0 : parsedQty;

  const previewQuantity =
    adjustmentType === 'RESTOCK'
      ? item.quantity + safeQty
      : adjustmentType === 'DEDUCT'
        ? Math.max(0, item.quantity - safeQty)
        : adjustmentType === 'SET_ACTUAL'
          ? quantityInput === ''
            ? item.quantity
            : safeQty
          : item.quantity;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsedReorder = Number.parseInt(reorderLevelInput, 10);
    if (Number.isNaN(parsedReorder) || parsedReorder < 0) {
      setError('Reorder level must be 0 or greater.');
      return;
    }

    let finalReason: string | undefined;
    if (adjustmentType !== 'NONE') {
      if (adjustmentType === 'RESTOCK' && safeQty <= 0) {
        setError('Enter a restock quantity greater than 0.');
        return;
      }
      if (adjustmentType === 'DEDUCT') {
        if (safeQty <= 0) {
          setError('Enter a quantity to deduct greater than 0.');
          return;
        }
        if (safeQty > item.quantity) {
          setError(
            `Quantity to deduct cannot exceed current stock (${item.quantity}).`
          );
          return;
        }
      }
      if (
        adjustmentType === 'SET_ACTUAL' &&
        (quantityInput.trim() === '' || safeQty < 0)
      ) {
        setError('Enter a valid physical count (0 or greater).');
        return;
      }

      if (!reasonPreset) {
        setError('Please select a reason for adjustment.');
        return;
      }
      const trimmedNote = customNote.trim();
      if (reasonPreset === 'Other' && !trimmedNote) {
        setError('Please enter a short reason note.');
        return;
      }
      finalReason =
        reasonPreset === 'Other'
          ? trimmedNote
          : trimmedNote
            ? `${reasonPreset} — ${trimmedNote}`
            : reasonPreset;
    }

    setError(null);
    setSubmitting(true);
    try {
      await inventoryApi.adjust(item.inventoryId, {
        adjustmentType,
        quantity: adjustmentType === 'NONE' ? undefined : safeQty,
        reorderLevel: parsedReorder,
        reason: finalReason,
      });
      toast.success(`Updated inventory for "${item.productName}".`);
      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to adjust inventory.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const presetOptions =
    adjustmentType === 'NONE' ? [] : REASON_PRESETS[adjustmentType];

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Adjust Stock & Reorder Level"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Item Context Header */}
        <div className="flex items-center justify-between gap-3 border-b border-zinc-200/70 dark:border-zinc-800 pb-3.5">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 truncate">
              {item.productName}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              {item.sku} · {item.categoryName}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Current Stock
            </p>
            <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums flex items-center justify-end gap-1.5">
              <span>{item.quantity}</span>
              {adjustmentType !== 'NONE' && previewQuantity !== item.quantity && (
                <>
                  <ArrowRight className="h-3.5 w-3.5 text-zinc-400" />
                  <span
                    className={
                      previewQuantity > item.quantity
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }
                  >
                    {previewQuantity}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Adjustment Type */}
        <div>
          <span className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
            Action
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {(
              [
                { value: 'DEDUCT', label: 'Deduct' },
                { value: 'RESTOCK', label: 'Restock' },
                { value: 'SET_ACTUAL', label: 'Physical Count' },
                { value: 'NONE', label: 'Reorder Only' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={submitting}
                onClick={() => handleTypeChange(opt.value)}
                className={cn(
                  'h-9 rounded-lg border px-2.5 text-center font-medium transition-colors cursor-pointer disabled:opacity-50',
                  adjustmentType === opt.value
                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950 font-semibold shadow-xs'
                    : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quantity & Reorder Level */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {adjustmentType !== 'NONE' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="adjust-quantity-input"
                  className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                >
                  {adjustmentType === 'RESTOCK'
                    ? 'Quantity to Add'
                    : adjustmentType === 'DEDUCT'
                      ? 'Quantity to Deduct'
                      : 'Actual Physical Count'}{' '}
                  <span className="text-red-500">*</span>
                </label>
                {adjustmentType === 'DEDUCT' && (
                  <span className="text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                    Max {item.quantity}
                  </span>
                )}
              </div>
              <input
                id="adjust-quantity-input"
                type="text"
                inputMode="numeric"
                value={quantityInput}
                onChange={(e) =>
                  setQuantityInput(
                    e.target.value.replace(/\D/g, '').slice(0, MAX_QTY_DIGITS)
                  )
                }
                placeholder="0"
                disabled={submitting}
                autoFocus
                className="h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm tabular-nums text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60"
              />
            </div>
          )}

          <div className={adjustmentType === 'NONE' ? 'sm:col-span-2' : ''}>
            <label
              htmlFor="adjust-reorder-input"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Reorder Level <span className="text-red-500">*</span>
            </label>
            <input
              id="adjust-reorder-input"
              type="text"
              inputMode="numeric"
              value={reorderLevelInput}
              onChange={(e) =>
                setReorderLevelInput(
                  e.target.value.replace(/\D/g, '').slice(0, MAX_QTY_DIGITS)
                )
              }
              placeholder="10"
              disabled={submitting}
              className="h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm tabular-nums text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60"
            />
          </div>
        </div>

        {/* Reason & Optional Notes */}
        {adjustmentType !== 'NONE' && (
          <div className="space-y-3.5">
            <div>
              <label
                htmlFor="adjust-reason-select"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
              >
                Reason for Adjustment <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <select
                  id="adjust-reason-select"
                  value={reasonPreset}
                  onChange={(e) => setReasonPreset(e.target.value)}
                  disabled={submitting}
                  className="h-10 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-zinc-950 dark:text-zinc-100 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60 cursor-pointer"
                >
                  <option value="">Select reason...</option>
                  {presetOptions.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="adjust-note-input"
                  className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                >
                  Notes{' '}
                  {reasonPreset === 'Other' ? (
                    <span className="text-red-500">*</span>
                  ) : (
                    <span className="font-normal text-zinc-400">(optional)</span>
                  )}
                </label>
                <span className="text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                  {customNote.length}/{MAX_NOTE_LENGTH}
                </span>
              </div>
              <input
                id="adjust-note-input"
                type="text"
                maxLength={MAX_NOTE_LENGTH}
                value={customNote}
                onChange={(e) =>
                  setCustomNote(e.target.value.slice(0, MAX_NOTE_LENGTH))
                }
                placeholder="Add reference or short explanation..."
                disabled={submitting}
                className="h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60"
              />
            </div>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="text-xs font-medium text-red-600 dark:text-red-400"
          >
            {error}
          </p>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-zinc-200/70 dark:border-zinc-800 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Save Changes</span>
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
