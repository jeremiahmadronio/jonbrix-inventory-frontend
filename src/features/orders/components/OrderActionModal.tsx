import { useState } from 'react';
import { Archive, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import { orderApi } from '../../../config/api/order.api';

export type OrderEntityKind = 'order' | 'supplier-return' | 'customer-return';

interface OrderActionModalProps {
  isOpen: boolean;
  mode: 'archive' | 'trash';
  entityKind: OrderEntityKind;
  entityId: number;
  entityCode: string;
  entitySubtitle: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function OrderActionModal({
  isOpen,
  mode,
  entityKind,
  entityId,
  entityCode,
  entitySubtitle,
  onClose,
  onSuccess,
}: OrderActionModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isTrash = mode === 'trash';
  const label =
    entityKind === 'order'
      ? 'Purchase Order'
      : entityKind === 'supplier-return'
        ? 'Supplier Return'
        : 'Customer Return';

  const handleConfirm = async () => {
    setError(null);
    setSubmitting(true);
    try {
      if (entityKind === 'order') {
        if (isTrash) await orderApi.moveOrderToTrash(entityId);
        else await orderApi.archiveOrder(entityId);
      } else if (entityKind === 'supplier-return') {
        if (isTrash) await orderApi.moveSupplierReturnToTrash(entityId);
        else await orderApi.archiveSupplierReturn(entityId);
      } else {
        if (isTrash) await orderApi.moveCustomerReturnToTrash(entityId);
        else await orderApi.archiveCustomerReturn(entityId);
      }

      toast.success(
        isTrash ? `Moved ${entityCode} to trash.` : `Archived ${entityCode}.`
      );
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
      title={isTrash ? `Move ${label} to Trash` : `Archive ${label}`}
      maxWidth="sm"
    >
      <div className="space-y-5">
        <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          {isTrash ? (
            <>
              Move{' '}
              <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                {entityCode}
              </span>{' '}
              ({entitySubtitle}) to trash?
            </>
          ) : (
            <>
              Archive{' '}
              <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                {entityCode}
              </span>{' '}
              ({entitySubtitle})?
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
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isTrash ? (
              <Trash2 className="h-3.5 w-3.5" />
            ) : (
              <Archive className="h-3.5 w-3.5" />
            )}
            <span>{isTrash ? 'Move to Trash' : 'Archive'}</span>
          </button>
        </div>
      </div>
    </BaseModal>
  );
}
