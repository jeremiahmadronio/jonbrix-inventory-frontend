import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import {
  inventoryApi,
  type InventoryItem,
} from '../../../config/api/inventory.api';

interface InventoryActionModalProps {
  isOpen: boolean;
  mode: 'archive' | 'trash';
  item: InventoryItem;
  onClose: () => void;
  onSuccess: () => void;
}

export function InventoryActionModal({
  isOpen,
  mode,
  item,
  onClose,
  onSuccess,
}: InventoryActionModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isTrash = mode === 'trash';

  const handleConfirm = async () => {
    setError(null);
    setSubmitting(true);
    try {
      if (isTrash) {
        await inventoryApi.moveToTrash(item.inventoryId);
        toast.success(`Moved "${item.productName}" to trash.`);
      } else {
        await inventoryApi.archive(item.inventoryId);
        toast.success(`Archived "${item.productName}".`);
      }
      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to complete action.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={isTrash ? 'Move Item to Trash' : 'Archive Item'}
      maxWidth="sm"
    >
      <div className="space-y-5">
        <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          {isTrash ? (
            <>
              Move{' '}
              <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                {item.productName}
              </span>{' '}
              ({item.sku}) to trash? It will be hidden from Inventory, Products,
              and POS until restored.
            </>
          ) : (
            <>
              Archive{' '}
              <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                {item.productName}
              </span>{' '}
              ({item.sku})? It will no longer appear in active inventory or
              catalog lists.
            </>
          )}
        </p>

        {error && (
          <p
            role="alert"
            className="text-xs font-medium text-red-600 dark:text-red-400"
          >
            {error}
          </p>
        )}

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
            type="button"
            onClick={() => void handleConfirm()}
            disabled={submitting}
            className={
              isTrash
                ? 'inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-50'
                : 'inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-600 px-4 text-xs font-semibold text-white hover:bg-amber-700 transition-colors cursor-pointer disabled:opacity-50'
            }
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{isTrash ? 'Move to Trash' : 'Archive'}</span>
          </button>
        </div>
      </div>
    </BaseModal>
  );
}
