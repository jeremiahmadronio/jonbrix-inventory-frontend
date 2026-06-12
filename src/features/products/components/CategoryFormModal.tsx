import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import {
  categoryApi,
  type CategoryItem,
  type SpecificCategoryItem,
} from '../../../config/api/category.api';

const MAX_NAME_LENGTH = 40;
const MAX_SPECIFIC_CATEGORIES = 30;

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
  const [specificCategories, setSpecificCategories] = useState<
    SpecificCategoryItem[]
  >(() =>
    (initialCategory?.specificCategories ?? []).map((sc) => ({
      specificCategoryId: sc.specificCategoryId,
      name: sc.name,
    }))
  );
  const [newSpecificName, setNewSpecificName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddSpecific = () => {
    const trimmed = newSpecificName.trim();
    if (!trimmed) return;

    const exists = specificCategories.some(
      (sc) => sc.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setError(`"${trimmed}" is already in the list.`);
      return;
    }
    if (specificCategories.length >= MAX_SPECIFIC_CATEGORIES) {
      setError(
        `You can add up to ${MAX_SPECIFIC_CATEGORIES} specific categories per category.`
      );
      return;
    }

    setError(null);
    setSpecificCategories((prev) => [...prev, { name: trimmed }]);
    setNewSpecificName('');
  };

  const handleSpecificKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddSpecific();
    }
  };

  const handleRemoveSpecific = (index: number) => {
    setSpecificCategories((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = categoryName.trim();
    if (!trimmed) {
      setError('Category name is required.');
      return;
    }

    let finalSpecifics = [...specificCategories];
    const pendingSpecific = newSpecificName.trim();
    if (pendingSpecific) {
      const exists = finalSpecifics.some(
        (sc) => sc.name.trim().toLowerCase() === pendingSpecific.toLowerCase()
      );
      if (exists) {
        setError(`"${pendingSpecific}" is already in the list.`);
        return;
      }
      finalSpecifics = [...finalSpecifics, { name: pendingSpecific }];
    }

    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        categoryName: trimmed,
        specificCategories: finalSpecifics,
      };

      if (mode === 'edit' && initialCategory) {
        await categoryApi.update(initialCategory.categoryId, payload);
        toast.success(`Updated category "${trimmed}".`);
      } else {
        await categoryApi.create(payload);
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
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Category Name */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="category-name-input"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Category Name
            </label>
            <span className="text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
              {categoryName.length}/{MAX_NAME_LENGTH}
            </span>
          </div>
          <input
            id="category-name-input"
            type="text"
            maxLength={MAX_NAME_LENGTH}
            value={categoryName}
            onChange={(e) =>
              setCategoryName(e.target.value.slice(0, MAX_NAME_LENGTH))
            }
            placeholder="e.g. Brake System, Engine Parts, Oils"
            disabled={submitting}
            autoFocus
            className="h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60"
            required
          />
        </div>

        {/* Specific Categories */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="specific-category-input"
              className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Specific Categories
              <span className="ml-1 font-normal text-zinc-400 dark:text-zinc-500">
                (Optional)
              </span>
            </label>
            <span className="text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
              {newSpecificName.length}/{MAX_NAME_LENGTH} ·{' '}
              {specificCategories.length}/{MAX_SPECIFIC_CATEGORIES}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              id="specific-category-input"
              type="text"
              maxLength={MAX_NAME_LENGTH}
              value={newSpecificName}
              onChange={(e) =>
                setNewSpecificName(e.target.value.slice(0, MAX_NAME_LENGTH))
              }
              onKeyDown={handleSpecificKeyDown}
              placeholder="Add specific category (e.g. Brake Pad)"
              disabled={
                submitting ||
                specificCategories.length >= MAX_SPECIFIC_CATEGORIES
              }
              className="h-9 flex-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60"
            />
            <button
              type="button"
              onClick={handleAddSpecific}
              disabled={
                submitting ||
                !newSpecificName.trim() ||
                specificCategories.length >= MAX_SPECIFIC_CATEGORIES
              }
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>

          {specificCategories.length > 0 ? (
            <div className="rounded-lg border border-zinc-200/90 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/40 divide-y divide-zinc-200/70 dark:divide-zinc-800/80 max-h-44 overflow-y-auto">
              {specificCategories.map((sc, idx) => (
                <div
                  key={sc.specificCategoryId ?? `${sc.name}-${idx}`}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-sm text-zinc-800 dark:text-zinc-200"
                >
                  <span className="truncate font-medium">{sc.name}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveSpecific(idx)}
                    disabled={submitting}
                    className="rounded-md p-1 text-zinc-400 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer disabled:opacity-50"
                    aria-label={`Remove ${sc.name}`}
                    title={`Remove ${sc.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 px-3 py-3 text-center text-xs text-zinc-400 dark:text-zinc-500">
              No specific categories yet. Type a name above and press Enter.
            </div>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400"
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
            <span>
              {mode === 'edit' ? 'Save Changes' : 'Create Category'}
            </span>
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
