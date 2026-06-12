import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import {
  categoryApi,
  type CategoryItem,
} from '../../../config/api/category.api';

interface CategoryFormModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialCategory?: CategoryItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function CategoryFormModal({
  isOpen,
  mode,
  initialCategory,
  onClose,
  onSuccess,
}: CategoryFormModalProps) {
  const [categoryName, setCategoryName] = useState(
    () => initialCategory?.categoryName ?? ''
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = categoryName.trim();
    if (!trimmed) {
      setError('Category name is required.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'edit' && initialCategory) {
        await categoryApi.update(initialCategory.categoryId, {
          categoryName: trimmed,
        });
        toast.success(`Updated category "${trimmed}".`);
      } else {
        await categoryApi.create({
          categoryName: trimmed,
        });
        toast.success(`Added category "${trimmed}".`);
      }
      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save category.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={mode === 'edit' ? 'Edit Category' : 'Add Category'}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="category-name-input"
            className="block text-xs font-semibold text-foreground mb-1.5"
          >
            Category Name
          </label>
          <input
            id="category-name-input"
            type="text"
            maxLength={100}
            value={categoryName}
            onChange={(e) => setCategoryName(e.target.value)}
            placeholder="e.g. Brake System, Engine Parts, Oils"
            disabled={submitting}
            autoFocus
            className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-500 disabled:opacity-60"
            required
          />
        </div>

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
            disabled={submitting}
            className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>
              {mode === 'edit' ? 'Save Changes' : 'Create Category'}
            </span>
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
