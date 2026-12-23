import { useEffect, useState } from 'react';
import {
  Archive,
  Eye,
  FileSpreadsheet,
  LayoutGrid,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  CardGridSkeleton,
  TablePagination,
  TableSkeleton,
  type TableSkeletonColumn,
} from '../../components/ui';
import {
  categoryApi,
  type CategoryItem,
} from '../../config/api/category.api';
import {
  productApi,
  type ProductItem,
} from '../../config/api/product.api';
import { supplierApi } from '../../config/api/supplier.api';
import { usePermissions } from '../../hooks/usePermissions';
import { cn } from '../../utils/cn';
import { downloadProductExcelTemplate } from '../../utils/productTemplate';
import { CategoryFormModal } from './components/CategoryFormModal';
import { DeleteCategoryModal } from './components/DeleteCategoryModal';
import { ImportProductsModal } from './components/ImportProductsModal';
import { ProductActionModal } from './components/ProductActionModal';
import { ProductDetailsModal } from './components/ProductDetailsModal';
import { ProductFormModal } from './components/ProductFormModal';

const PRODUCT_TABLE_SKELETON_COLUMNS: TableSkeletonColumn[] = [
  { header: 'SKU', widthClass: 'w-28' },
  { header: 'Product', widthClass: 'w-36' },
  { header: 'Category', widthClass: 'w-24' },
  { header: 'Supplier', widthClass: 'w-28' },
  { header: 'Unit Cost', align: 'right', widthClass: 'w-20' },
  { header: 'Stock', align: 'center', widthClass: 'w-10' },
  { header: 'Status', align: 'center', widthClass: 'w-16' },
  { header: 'Actions', align: 'right', widthClass: 'w-24' },
];

function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ProductsPage() {
  const { can } = usePermissions();
  const canCreateProduct = can('products', 'create-product');
  const canEditProduct = can('products', 'edit-product');
  const canImportProducts = can('products', 'import-products');
  const canArchiveProduct = can('products', 'archive-product');
  const canTrashProduct = can('products', 'trash-product');

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'all'>(
    'all'
  );

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [productsLoading, setProductsLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'Active' | 'Inactive'
  >('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [refreshTick, setRefreshTick] = useState(0);

  const [categoryModal, setCategoryModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    category: CategoryItem | null;
  }>({ open: false, mode: 'create', category: null });

  const [categoryToDelete, setCategoryToDelete] = useState<CategoryItem | null>(
    null
  );

  const [productModal, setProductModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    product: ProductItem | null;
  }>({ open: false, mode: 'create', product: null });

  const [viewingProduct, setViewingProduct] = useState<ProductItem | null>(
    null
  );

  const [productActionModal, setProductActionModal] = useState<{
    open: boolean;
    mode: 'archive' | 'trash';
    product: ProductItem | null;
  }>({ open: false, mode: 'archive', product: null });

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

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
          setCategoriesLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  useEffect(() => {
    let cancelled = false;
    productApi
      .getAll({
        page: currentPage,
        size: itemsPerPage,
        categoryId: selectedCategoryId === 'all' ? null : selectedCategoryId,
        status: statusFilter,
        search: debouncedSearch,
      })
      .then((res) => {
        if (cancelled) return;
        const payload = res.data;
        if (payload) {
          setProducts(payload.items ?? []);
          setTotalItems(payload.totalItems ?? 0);
          if (payload.page && payload.page !== currentPage) {
            setCurrentPage(payload.page);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : 'Failed to load products.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setProductsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    currentPage,
    itemsPerPage,
    selectedCategoryId,
    statusFilter,
    debouncedSearch,
    refreshTick,
  ]);

  const triggerReloadAll = () => {
    setCategoriesLoading(true);
    setProductsLoading(true);
    setRefreshTick((n) => n + 1);
  };

  const handleSelectCategory = (next: number | 'all') => {
    if (next === selectedCategoryId) return;
    setProductsLoading(true);
    setSelectedCategoryId(next);
    setCurrentPage(1);
  };

  const handleStatusChange = (next: 'ALL' | 'Active' | 'Inactive') => {
    if (next === statusFilter) return;
    setProductsLoading(true);
    setStatusFilter(next);
    setCurrentPage(1);
  };

  const handlePageChange = (nextPage: number) => {
    setProductsLoading(true);
    setCurrentPage(nextPage);
  };

  const handlePageSizeChange = (nextSize: number) => {
    setProductsLoading(true);
    setItemsPerPage(nextSize);
    setCurrentPage(1);
  };

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      const supRes = await supplierApi.getOptions();
      await downloadProductExcelTemplate(categories, supRes.data ?? []);
      toast.success('Downloaded Excel template.');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to download template.'
      );
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const totalCategoryProducts = categories.reduce(
    (sum, c) => sum + c.productCount,
    0
  );
  const selectedCategory =
    selectedCategoryId === 'all'
      ? null
      : (categories.find((c) => c.categoryId === selectedCategoryId) ?? null);
  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    statusFilter !== 'ALL' ||
    selectedCategoryId !== 'all';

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
          {canImportProducts && (
            <>
              <button
                type="button"
                onClick={() => void handleDownloadTemplate()}
                disabled={downloadingTemplate}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-300/80 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 px-3.5 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-200/80 dark:hover:bg-zinc-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                {downloadingTemplate ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-4 w-4" />
                )}
                <span>Template</span>
              </button>

              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer shadow-xs"
              >
                <Upload className="h-4 w-4" />
                <span>Import</span>
              </button>
            </>
          )}

          {canCreateProduct && (
            <>
              <button
                type="button"
                onClick={() =>
                  setCategoryModal({
                    open: true,
                    mode: 'create',
                    category: null,
                  })
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add Category</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setProductModal({ open: true, mode: 'create', product: null })
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer shadow-xs"
              >
                <Plus className="h-4 w-4" />
                <span>Add Product</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Product Categories Grid */}
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <LayoutGrid className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold text-foreground">
              Product Categories
            </h2>
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              ({categories.length})
            </span>
          </div>
        </div>

        {categoriesLoading ? (
          <CardGridSkeleton count={5} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {/* All Categories Card */}
            <button
              type="button"
              onClick={() => handleSelectCategory('all')}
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
                    'text-xs mt-0.5 tabular-nums',
                    selectedCategoryId === 'all'
                      ? 'text-zinc-300 dark:text-zinc-600'
                      : 'text-muted-foreground'
                  )}
                >
                  {totalCategoryProducts}{' '}
                  {totalCategoryProducts === 1 ? 'item' : 'items'}
                </p>
              </div>
              <span
                className={cn(
                  'text-xs font-semibold tabular-nums shrink-0',
                  selectedCategoryId === 'all'
                    ? 'text-zinc-200 dark:text-zinc-800'
                    : 'text-muted-foreground'
                )}
              >
                {totalCategoryProducts}
              </span>
            </button>

            {/* Individual Category Cards */}
            {categories.map((cat, idx) => {
              const isSelected = selectedCategoryId === cat.categoryId;
              return (
                <div
                  key={cat.categoryId}
                  onClick={() => handleSelectCategory(cat.categoryId)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectCategory(cat.categoryId);
                    }
                  }}
                  className={cn(
                    'group flex items-start justify-between gap-2 rounded-xl border px-3.5 py-3 text-left transition-all cursor-pointer',
                    !showAllCategories && idx >= 3 && 'hidden sm:flex',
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
                        'text-xs mt-0.5 tabular-nums',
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
                        setCategoryModal({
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

        {!categoriesLoading && categories.length > 3 && (
          <button
            type="button"
            onClick={() => setShowAllCategories((prev) => !prev)}
            className="sm:hidden mt-3 flex h-9 w-full items-center justify-center rounded-lg border border-border bg-background text-xs font-semibold text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
          >
            {showAllCategories
              ? 'Show less'
              : `See more (${categories.length - 3} more)`}
          </button>
        )}

        {!categoriesLoading && categories.length === 0 && (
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

      {/* Products Master List Table Card */}
      <section className="rounded-xl border border-border bg-card overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border px-5 py-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center w-full sm:w-auto">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search by product name or SKU..."
                className="h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600"
              />
            </div>

            <div className="inline-flex items-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900 p-0.5 text-xs">
              {(['ALL', 'Active', 'Inactive'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => handleStatusChange(option)}
                  className={cn(
                    'rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer',
                    statusFilter === option
                      ? 'bg-white dark:bg-zinc-800 text-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {option === 'ALL' ? 'All' : option}
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs font-medium text-muted-foreground tabular-nums">
            {selectedCategory ? `${selectedCategory.categoryName} · ` : ''}
            {totalItems} {totalItems === 1 ? 'product' : 'products'}
          </p>
        </div>

        {productsLoading ? (
          <TableSkeleton columns={PRODUCT_TABLE_SKELETON_COLUMNS} rows={5} />
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground mb-3">
              <Package className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-foreground">
              {hasActiveFilters
                ? 'No matching products found'
                : 'No products yet'}
            </p>
            <p className="mt-1 text-xs text-muted-foreground max-w-sm">
              {hasActiveFilters
                ? 'Try adjusting your category, search query, or status filter.'
                : 'Click "Add Product" to create your first catalog item.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-border md:hidden">
              {products.map((product) => {
                const isLowStock =
                  !product.isService &&
                  product.stockQuantity <= product.reorderLevel;
                return (
                  <div key={product.productId} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground leading-snug">
                          {product.productName}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums truncate">
                          {product.sku} · {product.categoryName}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'shrink-0 inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
                          product.status === 'Inactive'
                            ? 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                        )}
                      >
                        {product.status || 'Active'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/60">
                      <div className="flex items-center gap-3 text-xs tabular-nums">
                        <span className="font-bold text-foreground">
                          {formatPeso(product.unitPrice)}
                        </span>
                        {!product.isService && (
                          <span
                            className={cn(
                              'text-muted-foreground',
                              isLowStock && 'text-amber-600 dark:text-amber-400 font-medium'
                            )}
                          >
                            Stock: {product.stockQuantity}
                          </span>
                        )}
                      </div>

                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingProduct(product)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                          title={`View ${product.productName}`}
                          aria-label={`View ${product.productName}`}
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {canEditProduct && (
                          <button
                            type="button"
                            onClick={() =>
                              setProductModal({
                                open: true,
                                mode: 'edit',
                                product,
                              })
                            }
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                            title={`Edit ${product.productName}`}
                            aria-label={`Edit ${product.productName}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                        {canArchiveProduct && (
                          <button
                            type="button"
                            onClick={() =>
                              setProductActionModal({
                                open: true,
                                mode: 'archive',
                                product,
                              })
                            }
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                            title={`Archive ${product.productName}`}
                            aria-label={`Archive ${product.productName}`}
                          >
                            <Archive className="h-4 w-4" />
                          </button>
                        )}
                        {canTrashProduct && (
                          <button
                            type="button"
                            onClick={() =>
                              setProductActionModal({
                                open: true,
                                mode: 'trash',
                                product,
                              })
                            }
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                            title={`Move ${product.productName} to trash`}
                            aria-label={`Move ${product.productName} to trash`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-muted/30 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-3">SKU</th>
                    <th className="px-5 py-3">Product</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Supplier</th>
                    <th className="px-5 py-3 text-right">Unit Cost</th>
                    <th className="px-5 py-3 text-center">Stock</th>
                    <th className="px-5 py-3 text-center">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70 text-sm">
                  {products.map((product) => {
                    const isLowStock =
                      !product.isService &&
                      product.stockQuantity <= product.reorderLevel;
                    return (
                      <tr
                        key={product.productId}
                        className="hover:bg-muted/30 transition-colors"
                      >
                        <td className="whitespace-nowrap px-5 py-3.5 text-sm font-medium tabular-nums text-foreground">
                          {product.sku}
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="text-sm font-medium text-foreground">
                            {product.productName}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-sm text-foreground">
                          {product.categoryName}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-muted-foreground">
                          {product.supplierName || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap text-sm font-medium text-foreground tabular-nums">
                          {formatPeso(product.unitPrice)}
                        </td>
                        <td className="px-5 py-3.5 text-center whitespace-nowrap">
                          <span
                            className={cn(
                              'text-sm font-medium tabular-nums',
                              product.isService
                                ? 'text-muted-foreground'
                                : isLowStock
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-foreground'
                            )}
                          >
                            {product.isService ? '—' : product.stockQuantity}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-center whitespace-nowrap">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
                              product.status === 'Inactive'
                                ? 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                            )}
                          >
                            {product.status || 'Active'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingProduct(product)}
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                              title={`View ${product.productName}`}
                              aria-label={`View ${product.productName}`}
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            {canEditProduct && (
                              <button
                                type="button"
                                onClick={() =>
                                  setProductModal({
                                    open: true,
                                    mode: 'edit',
                                    product,
                                  })
                                }
                                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                                title={`Edit ${product.productName}`}
                                aria-label={`Edit ${product.productName}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                            )}
                            {canArchiveProduct && (
                              <button
                                type="button"
                                onClick={() =>
                                  setProductActionModal({
                                    open: true,
                                    mode: 'archive',
                                    product,
                                  })
                                }
                                className="rounded-md p-1.5 text-muted-foreground hover:bg-amber-500/10 hover:text-amber-600 transition-colors cursor-pointer"
                                title={`Archive ${product.productName}`}
                                aria-label={`Archive ${product.productName}`}
                              >
                                <Archive className="h-4 w-4" />
                              </button>
                            )}
                            {canTrashProduct && (
                              <button
                                type="button"
                                onClick={() =>
                                  setProductActionModal({
                                    open: true,
                                    mode: 'trash',
                                    product,
                                  })
                                }
                                className="rounded-md p-1.5 text-muted-foreground hover:bg-red-500/10 hover:text-red-600 transition-colors cursor-pointer"
                                title={`Move ${product.productName} to trash`}
                                aria-label={`Move ${product.productName} to trash`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <TablePagination
              itemCount={totalItems}
              currentPage={currentPage}
              itemsPerPage={itemsPerPage}
              onPageChange={handlePageChange}
              onItemsPerPageChange={handlePageSizeChange}
              pageSizeOptions={[5, 10, 25, 50]}
            />
          </>
        )}
      </section>

      {/* Create / Edit Category Modal */}
      {categoryModal.open && (
        <CategoryFormModal
          key={
            categoryModal.mode === 'edit' && categoryModal.category
              ? `edit-cat-${categoryModal.category.categoryId}`
              : 'create-cat'
          }
          isOpen={categoryModal.open}
          mode={categoryModal.mode}
          initialCategory={categoryModal.category}
          onClose={() =>
            setCategoryModal({ open: false, mode: 'create', category: null })
          }
          onSuccess={triggerReloadAll}
        />
      )}

      {/* Delete Category Modal */}
      {categoryToDelete && (
        <DeleteCategoryModal
          key={`delete-cat-${categoryToDelete.categoryId}`}
          isOpen={Boolean(categoryToDelete)}
          category={categoryToDelete}
          availableTargets={categories}
          onClose={() => setCategoryToDelete(null)}
          onSuccess={(deletedId) => {
            if (selectedCategoryId === deletedId) {
              setSelectedCategoryId('all');
            }
            triggerReloadAll();
          }}
        />
      )}

      {/* Add / Edit Product Modal */}
      {productModal.open && (
        <ProductFormModal
          key={
            productModal.mode === 'edit' && productModal.product
              ? `edit-prod-${productModal.product.productId}`
              : `create-prod-${selectedCategoryId}`
          }
          isOpen={productModal.open}
          mode={productModal.mode}
          categories={categories}
          defaultCategoryId={
            selectedCategoryId === 'all' ? null : selectedCategoryId
          }
          initialProduct={productModal.product}
          onClose={() =>
            setProductModal({ open: false, mode: 'create', product: null })
          }
          onSuccess={triggerReloadAll}
        />
      )}

      {/* View Product Details Modal */}
      {viewingProduct && (
        <ProductDetailsModal
          key={`view-prod-${viewingProduct.productId}`}
          isOpen={true}
          product={viewingProduct}
          onClose={() => setViewingProduct(null)}
          onEdit={(p) =>
            setProductModal({ open: true, mode: 'edit', product: p })
          }
        />
      )}

      {/* Bulk Import CSV Modal */}
      {importModalOpen && (
        <ImportProductsModal
          isOpen={importModalOpen}
          onClose={() => setImportModalOpen(false)}
          onSuccess={triggerReloadAll}
          onDownloadTemplate={handleDownloadTemplate}
        />
      )}

      {/* Archive / Trash Product Modal */}
      {productActionModal.open && productActionModal.product && (
        <ProductActionModal
          key={`${productActionModal.mode}-prod-${productActionModal.product.productId}`}
          isOpen={productActionModal.open}
          mode={productActionModal.mode}
          product={productActionModal.product}
          onClose={() =>
            setProductActionModal({
              open: false,
              mode: 'archive',
              product: null,
            })
          }
          onSuccess={triggerReloadAll}
        />
      )}
    </div>
  );
}

export default ProductsPage;
