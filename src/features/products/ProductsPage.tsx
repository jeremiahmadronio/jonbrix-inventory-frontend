import { useCallback, useEffect, useState } from 'react';
import {
  LayoutGrid,
  Loader2,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  categoryApi,
  type CategoryItem,
} from '../../config/api/category.api';
import { cn } from '../../utils/cn';
import { CategoryFormModal } from './components/CategoryFormModal';
import { DeleteCategoryModal } from './components/DeleteCategoryModal';

export function ProductsPage() {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'all'>(
    'all'
  );
  const [loading, setLoading] = useState(true);

  const [formModal, setFormModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    category: CategoryItem | null;
  }>({ open: false, mode: 'create', category: null });

  const [categoryToDelete, setCategoryToDelete] = useState<CategoryItem | null>(
    null
  );

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await categoryApi.getAll();
      setCategories(res.data ?? []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load categories.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    categoryApi
      .getAll()
      .then((res) => {
        if (!cancelled) {
          setCategories(res.data ?? []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : 'Failed to load categories.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const totalProducts = categories.reduce((sum, c) => sum + c.productCount, 0);
  const selectedCategory =
    selectedCategoryId === 'all'
      ? null
      : categories.find((c) => c.categoryId === selectedCategoryId) ?? null;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Products &amp; Categories
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage product categories and master catalog items
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchCategories()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted/60 transition-colors cursor-pointer disabled:opacity-50"
            title="Refresh categories"
          >
            <RefreshCw
              className={cn('h-3.5 w-3.5', loading && 'animate-spin')}
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setFormModal({ open: true, mode: 'create', category: null })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 px-4 py-2 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="h-4 w-4" />
            <span>Add Category</span>
          </button>
        </div>
      </div>

      {/* Product Categories Grid */}
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <LayoutGrid className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold text-foreground">
              Product Categories
            </h2>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              {categories.length}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10 text-sm text-muted-foreground gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading categories...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {/* All Categories Card */}
            <button
              type="button"
              onClick={() => setSelectedCategoryId('all')}
              className={cn(
                'flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition-all cursor-pointer',
                selectedCategoryId === 'all'
                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950 shadow-sm'
                  : 'border-border bg-background/60 text-foreground hover:bg-muted/50'
              )}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">All Categories</p>
                <p
                  className={cn(
                    'text-xs mt-0.5',
                    selectedCategoryId === 'all'
                      ? 'text-zinc-300 dark:text-zinc-600'
                      : 'text-muted-foreground'
                  )}
                >
                  {totalProducts} {totalProducts === 1 ? 'item' : 'items'}
                </p>
              </div>
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-xs font-semibold shrink-0',
                  selectedCategoryId === 'all'
                    ? 'bg-white/15 text-white dark:bg-zinc-900/10 dark:text-zinc-950'
                    : 'bg-muted text-muted-foreground'
                )}
              >
                {totalProducts}
              </span>
            </button>

            {/* Individual Category Cards */}
            {categories.map((cat) => {
              const isSelected = selectedCategoryId === cat.categoryId;
              return (
                <div
                  key={cat.categoryId}
                  onClick={() => setSelectedCategoryId(cat.categoryId)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedCategoryId(cat.categoryId);
                    }
                  }}
                  className={cn(
                    'group flex items-start justify-between gap-2 rounded-xl border px-3.5 py-3 text-left transition-all cursor-pointer',
                    isSelected
                      ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950 shadow-sm'
                      : 'border-border bg-background/60 text-foreground hover:bg-muted/50'
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className="text-sm font-semibold truncate"
                      title={cat.categoryName}
                    >
                      {cat.categoryName}
                    </p>
                    <p
                      className={cn(
                        'text-xs mt-0.5',
                        isSelected
                          ? 'text-zinc-300 dark:text-zinc-600'
                          : 'text-muted-foreground'
                      )}
                    >
                      {cat.productCount}{' '}
                      {cat.productCount === 1 ? 'item' : 'items'}
                      {cat.specificCategories.length > 0 &&
                        ` · ${cat.specificCategories.length} sub`}
                    </p>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFormModal({
                          open: true,
                          mode: 'edit',
                          category: cat,
                        });
                      }}
                      className={cn(
                        'rounded-md p-1.5 transition-colors cursor-pointer',
                        isSelected
                          ? 'text-zinc-300 hover:bg-white/15 hover:text-white dark:text-zinc-600 dark:hover:bg-zinc-900/10 dark:hover:text-zinc-950'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                      )}
                      title={`Edit ${cat.categoryName}`}
                      aria-label={`Edit ${cat.categoryName}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCategoryToDelete(cat);
                      }}
                      className={cn(
                        'rounded-md p-1.5 transition-colors cursor-pointer',
                        isSelected
                          ? 'text-zinc-300 hover:bg-red-500/25 hover:text-red-200 dark:text-zinc-600 dark:hover:bg-red-500/15 dark:hover:text-red-600'
                          : 'text-muted-foreground hover:bg-red-500/10 hover:text-red-600'
                      )}
                      title={`Delete ${cat.categoryName}`}
                      aria-label={`Delete ${cat.categoryName}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!loading && categories.length === 0 && (
          <div className="mt-4 rounded-xl border border-dashed border-border p-6 text-center">
            <p className="text-sm font-medium text-foreground">
              No categories yet
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Click &ldquo;Add Category&rdquo; to create your first product
              category.
            </p>
          </div>
        )}
      </section>

      {/* Products List Placeholder (Next Step) */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex items-center gap-2.5">
          <Package className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-foreground">
            {selectedCategory
              ? `Products in ${selectedCategory.categoryName}`
              : 'All Products'}
          </h2>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Product Master List table, Add/Edit Product modals, and CSV import
          will connect here next.
        </p>
      </section>

      {/* Create / Edit Category Modal */}
      {formModal.open && (
        <CategoryFormModal
          key={
            formModal.mode === 'edit' && formModal.category
              ? `edit-${formModal.category.categoryId}`
              : 'create'
          }
          isOpen={formModal.open}
          mode={formModal.mode}
          initialCategory={formModal.category}
          onClose={() =>
            setFormModal({ open: false, mode: 'create', category: null })
          }
          onSuccess={() => void fetchCategories()}
        />
      )}

      {/* Delete Category Modal (with product reassignment if needed) */}
      {categoryToDelete && (
        <DeleteCategoryModal
          key={`delete-${categoryToDelete.categoryId}`}
          isOpen={Boolean(categoryToDelete)}
          category={categoryToDelete}
          availableTargets={categories}
          onClose={() => setCategoryToDelete(null)}
          onSuccess={(deletedId) => {
            if (selectedCategoryId === deletedId) {
              setSelectedCategoryId('all');
            }
            void fetchCategories();
          }}
        />
      )}
    </div>
  );
}

export default ProductsPage;
