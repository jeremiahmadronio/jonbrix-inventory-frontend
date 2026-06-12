import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal, SearchableSelect } from '../../../components/ui';
import {
  categoryApi,
  type CategoryItem,
} from '../../../config/api/category.api';

interface DeleteCategoryModalProps {
  isOpen: boolean;
  category: CategoryItem | null;
  availableTargets: CategoryItem[];
  onClose: () => void;
  onSuccess: (deletedId: number) => void;
}

export function DeleteCategoryModal({
  isOpen,
  category,
  availableTargets,
  onClose,
  onSuccess,
}: DeleteCategoryModalProps) {
  const [targetCategoryId, setTargetCategoryId] = useState<string | number>('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!category) return null;

  const needsReassignment = category.totalProductCount > 0;
  const targetOptions = availableTargets
    .filter((c) => c.categoryId !== category.categoryId)
    .map((c) => ({
      value: c.categoryId,
      label: `${c.categoryName} (${c.productCount} ${c.productCount === 1 ? 'item' : 'items'})`,
    }));

  const handleConfirm = async () => {
    setError(null);

    if (needsReassignment && !targetCategoryId) {
      setError('Select a destination category first.');
      return;
    }

    setDeleting(true);
    try {
      await categoryApi.remove(
        category.categoryId,
        needsReassignment ? Number(targetCategoryId) : null
      );
      toast.success(
        needsReassignment
          ? `Moved ${category.totalProductCount} product(s) and deleted "${category.categoryName}".`
          : `Deleted "${category.categoryName}".`
      );
      onSuccess(category.categoryId);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to delete category.'
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={
        needsReassignment
          ? `Move products & delete "${category.categoryName}"`
          : `Delete "${category.categoryName}"`
      }
      maxWidth="sm"
    >
      <div className="space-y-4">
        {needsReassignment ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {category.totalProductCount} product
              {category.totalProductCount === 1 ? '' : 's'}
            </span>{' '}
            currently use this category. Pick another category to move them to
            before deleting.
          </p>
        ) : (
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            This will permanently remove{' '}
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {category.categoryName}
            </span>{' '}
            from your catalog. This action cannot be undone.
          </p>
        )}

        {needsReassignment && (
          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Move products to
            </label>
            {targetOptions.length > 0 ? (
              <SearchableSelect
                options={targetOptions}
                value={targetCategoryId}
                onValueChange={(val) => {
                  setTargetCategoryId(val);
                  setError(null);
                }}
                placeholder="Select replacement category"
                emptyMessage="No other categories found."
                disabled={deleting}
              />
            ) : (
              <p className="rounded-lg border border-amber-300/70 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                Create another category first before deleting this one.
              </p>
            )}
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

        <div className="flex items-center justify-end gap-2 border-t border-zinc-200/70 dark:border-zinc-800 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={
              deleting ||
              (needsReassignment &&
                (targetOptions.length === 0 || !targetCategoryId))
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>
              {deleting
                ? 'Deleting...'
                : needsReassignment
                  ? 'Move & Delete'
                  : 'Delete'}
            </span>
          </button>
        </div>
      </div>
    </BaseModal>
  );
}
