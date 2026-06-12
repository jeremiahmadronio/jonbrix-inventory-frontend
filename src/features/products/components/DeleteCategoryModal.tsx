import { useState } from 'react';
import { AlertTriangle, ArrowRightLeft, Loader2, Trash2 } from 'lucide-react';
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
      setError('Select a destination category for existing products first.');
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
          : `Deleted category "${category.categoryName}".`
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
      title={needsReassignment ? 'Move Products & Delete Category' : 'Delete Category'}
      maxWidth="md"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-muted/30 p-3.5">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
              needsReassignment
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : 'bg-red-500/15 text-red-600 dark:text-red-400'
            }`}
          >
            {needsReassignment ? (
              <ArrowRightLeft className="h-5 w-5" />
            ) : (
              <AlertTriangle className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">
              {category.categoryName}
            </p>
            {needsReassignment ? (
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                This category currently has{' '}
                <span className="font-semibold text-foreground">
                  {category.totalProductCount} product
                  {category.totalProductCount === 1 ? '' : 's'}
                </span>{' '}
                assigned to it. Choose another category to transfer those
                products before deleting.
              </p>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                No products are assigned to this category. Deleting it will
                permanently remove it from the catalog.
              </p>
            )}
          </div>
        </div>

        {needsReassignment && (
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1.5">
              Move products to category
            </label>
            {targetOptions.length > 0 ? (
              <SearchableSelect
                options={targetOptions}
                value={targetCategoryId}
                onValueChange={(val) => {
                  setTargetCategoryId(val);
                  setError(null);
                }}
                placeholder="Select replacement category..."
                emptyMessage="No other categories found."
                disabled={deleting}
              />
            ) : (
              <p className="rounded-xl border border-amber-300/70 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-300">
                Create another category first before deleting this one.
              </p>
            )}
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400"
          >
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer disabled:opacity-50"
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            {deleting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            <span>
              {deleting
                ? 'Deleting...'
                : needsReassignment
                  ? 'Move & Delete'
                  : 'Delete Category'}
            </span>
          </button>
        </div>
      </div>
    </BaseModal>
  );
}
