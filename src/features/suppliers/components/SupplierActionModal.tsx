import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import {
  supplierApi,
  type SupplierItem,
} from '../../../config/api/supplier.api';

interface SupplierActionModalProps {
  isOpen: boolean;
  mode: 'archive' | 'trash';
  supplier: SupplierItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function SupplierActionModal({
  isOpen,
  mode,
  supplier,
  onClose,
  onSuccess,
}: SupplierActionModalProps) {
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!supplier) return null;

  const isTrash = mode === 'trash';

  const handleConfirm = async () => {
    setError(null);
    setProcessing(true);
    try {
      if (isTrash) {
        await supplierApi.moveToTrash(supplier.supplierId);
        toast.success(`Moved "${supplier.supplierName}" to trash.`);
      } else {
        await supplierApi.archive(supplier.supplierId);
        toast.success(`Archived "${supplier.supplierName}".`);
      }
      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to complete action.'
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isTrash
          ? `Move "${supplier.supplierName}" to trash`
          : `Archive "${supplier.supplierName}"`
      }
      maxWidth="sm"
    >
      <div className="space-y-4">
        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
          {isTrash ? (
            <>
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {supplier.supplierName}
              </span>{' '}
              will be moved to the Deleted folder and hidden from active
              suppliers.
            </>
          ) : (
            <>
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {supplier.supplierName}
              </span>{' '}
              will be archived and hidden from new product selections. You can
              restore it later from Archive.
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
            disabled={processing}
            className="h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={processing}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50 ${
              isTrash
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            {processing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>
              {processing
                ? isTrash
                  ? 'Moving...'
                  : 'Archiving...'
                : isTrash
                  ? 'Move to Trash'
                  : 'Archive'}
            </span>
          </button>
        </div>
      </div>
    </BaseModal>
  );
}
