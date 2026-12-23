import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronDown,
  Eye,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  KpiCard,
  KpiRowSkeleton,
  TablePagination,
  TableSkeleton,
  type TableSkeletonColumn,
} from '../../components/ui';
import {
  categoryApi,
  type CategoryItem,
} from '../../config/api/category.api';
import {
  inventoryApi,
  type InventoryItem,
  type InventoryPageSummary,
  type StockStatusFilter,
} from '../../config/api/inventory.api';
import { cn } from '../../utils/cn';
import { BulkAdjustInventoryModal } from './components/BulkAdjustInventoryModal';
import { usePermissions } from '../../hooks/usePermissions';
import { InventoryActionModal } from './components/InventoryActionModal';
import { InventoryAdjustModal } from './components/InventoryAdjustModal';
import { InventoryDetailsModal } from './components/InventoryDetailsModal';

const EMPTY_SUMMARY: InventoryPageSummary = {
  totalItems: 0,
  normalStock: 0,
  lowStock: 0,
  outOfStock: 0,
};

const INVENTORY_TABLE_SKELETON_COLUMNS: TableSkeletonColumn[] = [
  { header: 'SKU', widthClass: 'w-28' },
  { header: 'Product', widthClass: 'w-40' },
  { header: 'Category', widthClass: 'w-28' },
  { header: 'Stock', align: 'center', widthClass: 'w-12' },
  { header: 'Reorder Level', align: 'center', widthClass: 'w-12' },
  { header: 'Status', align: 'center', widthClass: 'w-24' },
  { header: 'Actions', align: 'right', widthClass: 'w-24' },
];

function getStockBadgeClass(status: string): string {
  if (status === 'Out of Stock') {
    return 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400';
  }
  if (status === 'Low Stock') {
    return 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400';
  }
  return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400';
}

export function InventoryPage() {
  const { can } = usePermissions();
  const canAdjustStock = can('inventory', 'adjust-stock');
  const canArchiveInventory = can('inventory', 'archive-inventory');
  const canTrashInventory = can('inventory', 'trash-inventory');

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [summary, setSummary] = useState<InventoryPageSummary>(EMPTY_SUMMARY);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [initialLoaded, setInitialLoaded] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [stockStatus, setStockStatus] = useState<StockStatusFilter>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [refreshTick, setRefreshTick] = useState(0);

  const [viewingItem, setViewingItem] = useState<InventoryItem | null>(null);
  const [adjustingItem, setAdjustingItem] = useState<InventoryItem | null>(
    null
  );
  const [actionModal, setActionModal] = useState<{
    open: boolean;
    mode: 'archive' | 'trash';
    item: InventoryItem | null;
  }>({ open: false, mode: 'archive', item: null });
  const [bulkModalOpen, setBulkModalOpen] = useState(false);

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
      .catch(() => {
        if (!cancelled) {
          setCategories([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    inventoryApi
      .getAll({
        page: currentPage,
        size: itemsPerPage,
        categoryId: selectedCategoryId ? Number(selectedCategoryId) : null,
        stockStatus,
        search: debouncedSearch,
      })
      .then((res) => {
        if (cancelled) return;
        const payload = res.data;
        if (payload) {
          setItems(payload.items ?? []);
          setTotalItems(payload.totalItems ?? 0);
          setSummary(payload.summary ?? EMPTY_SUMMARY);
          if (payload.page && payload.page !== currentPage) {
            setCurrentPage(payload.page);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : 'Failed to load inventory.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setInitialLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    currentPage,
    itemsPerPage,
    selectedCategoryId,
    stockStatus,
    debouncedSearch,
    refreshTick,
  ]);

  const triggerReload = () => {
    setLoading(true);
    setRefreshTick((n) => n + 1);
  };

  const handleStatusChange = (next: StockStatusFilter) => {
    if (next === stockStatus) return;
    setLoading(true);
    setStockStatus(next);
    setCurrentPage(1);
  };

  const handleCategoryChange = (next: string) => {
    if (next === selectedCategoryId) return;
    setLoading(true);
    setSelectedCategoryId(next);
    setCurrentPage(1);
  };

  const handlePageChange = (nextPage: number) => {
    setLoading(true);
    setCurrentPage(nextPage);
  };

  const handlePageSizeChange = (nextSize: number) => {
    setLoading(true);
    setItemsPerPage(nextSize);
    setCurrentPage(1);
  };

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    Boolean(selectedCategoryId) ||
    stockStatus !== 'ALL';

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Inventory Management
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor stock levels, reorder thresholds, and adjustment history
          </p>
        </div>

        {canAdjustStock && (
          <button
            type="button"
            onClick={() => setBulkModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer shadow-xs self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Bulk Adjust / Restock</span>
          </button>
        )}
      </div>

      {/* Stock Alert Banners */}
      {initialLoaded && (summary.outOfStock > 0 || summary.lowStock > 0) && (
        <div className="space-y-2.5">
          {summary.outOfStock > 0 && (
            <button
              type="button"
              onClick={() =>
                handleStatusChange(stockStatus === 'OUT' ? 'ALL' : 'OUT')
              }
              className="w-full text-left flex items-start gap-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/30 px-4 py-3.5 transition-colors hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
            >
              <AlertTriangle className="h-4.5 w-4.5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-red-800 dark:text-red-300">
                  Out of Stock Alert
                </p>
                <p className="text-xs text-red-700/90 dark:text-red-400/90 mt-0.5">
                  You have{' '}
                  <span className="font-bold text-red-800 dark:text-red-300">
                    {summary.outOfStock}
                  </span>{' '}
                  {summary.outOfStock === 1 ? 'product' : 'products'} that{' '}
                  {summary.outOfStock === 1 ? 'is' : 'are'} currently out of
                  stock.
                </p>
              </div>
              <span className="text-xs font-medium text-red-700 dark:text-red-400 shrink-0 self-center hidden sm:inline">
                {stockStatus === 'OUT' ? 'Clear filter' : 'View items'}
              </span>
            </button>
          )}

          {summary.lowStock > 0 && (
            <button
              type="button"
              onClick={() =>
                handleStatusChange(stockStatus === 'LOW' ? 'ALL' : 'LOW')
              }
              className="w-full text-left flex items-start gap-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 px-4 py-3.5 transition-colors hover:bg-amber-50 dark:hover:bg-amber-950/50 cursor-pointer"
            >
              <AlertTriangle className="h-4.5 w-4.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                  Low Stock Alert
                </p>
                <p className="text-xs text-amber-700/90 dark:text-amber-400/90 mt-0.5">
                  You have{' '}
                  <span className="font-bold text-amber-800 dark:text-amber-300">
                    {summary.lowStock}
                  </span>{' '}
                  {summary.lowStock === 1 ? 'product' : 'products'} at or below
                  reorder level.
                </p>
              </div>
              <span className="text-xs font-medium text-amber-700 dark:text-amber-400 shrink-0 self-center hidden sm:inline">
                {stockStatus === 'LOW' ? 'Clear filter' : 'View items'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* KPI Summary Cards */}
      {!initialLoaded ? (
        <KpiRowSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <KpiCard
            label="Total Items"
            value={summary.totalItems}
            subtitle="Tracked stock items"
            icon={<Package className="h-4 w-4" />}
            active={stockStatus === 'ALL'}
            onClick={() => handleStatusChange('ALL')}
          />
          <KpiCard
            label="Normal Stock"
            value={summary.normalStock}
            subtitle="Above reorder level"
            icon={<CheckCircle2 className="h-4 w-4" />}
            tone="success"
            active={stockStatus === 'NORMAL'}
            onClick={() =>
              handleStatusChange(stockStatus === 'NORMAL' ? 'ALL' : 'NORMAL')
            }
          />
          <KpiCard
            label="Low Stock"
            value={summary.lowStock}
            subtitle="At or below reorder level"
            icon={<AlertTriangle className="h-4 w-4" />}
            tone={summary.lowStock > 0 ? 'warning' : 'default'}
            active={stockStatus === 'LOW'}
            onClick={() =>
              handleStatusChange(stockStatus === 'LOW' ? 'ALL' : 'LOW')
            }
          />
          <KpiCard
            label="Out of Stock"
            value={summary.outOfStock}
            subtitle="Requires restocking"
            icon={<XCircle className="h-4 w-4" />}
            tone={summary.outOfStock > 0 ? 'danger' : 'default'}
            active={stockStatus === 'OUT'}
            onClick={() =>
              handleStatusChange(stockStatus === 'OUT' ? 'ALL' : 'OUT')
            }
          />
        </div>
      )}

      {/* Inventory Table Card */}
      <section className="rounded-xl border border-border bg-card overflow-hidden">
        {/* Search & Filter Toolbar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-border px-5 py-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center w-full lg:w-auto">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search by product or SKU..."
                className="h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600"
              />
            </div>

            <div className="relative w-full sm:w-48">
              <select
                value={selectedCategoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                aria-label="Filter by category"
                className="h-9 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-xs font-medium text-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 cursor-pointer"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.categoryId} value={cat.categoryId}>
                    {cat.categoryName}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            </div>

            <div className="relative w-full sm:w-40">
              <select
                value={stockStatus}
                onChange={(e) =>
                  handleStatusChange(e.target.value as StockStatusFilter)
                }
                aria-label="Filter by stock status"
                className="h-9 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-xs font-medium text-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="NORMAL">Normal Stock</option>
                <option value="LOW">Low Stock</option>
                <option value="OUT">Out of Stock</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            </div>
          </div>

          <p className="text-xs font-medium text-muted-foreground tabular-nums">
            {totalItems} {totalItems === 1 ? 'item' : 'items'}
          </p>
        </div>

        {loading ? (
          <TableSkeleton columns={INVENTORY_TABLE_SKELETON_COLUMNS} rows={5} />
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground mb-3">
              <Package className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-foreground">
              {hasActiveFilters
                ? 'No matching inventory items found'
                : 'No inventory items yet'}
            </p>
            <p className="mt-1 text-xs text-muted-foreground max-w-sm">
              {hasActiveFilters
                ? 'Try adjusting your search query, category, or stock status filter.'
                : 'Add products in Products (Master List) to start tracking stock levels.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-border md:hidden">
              {items.map((item) => (
                <div key={item.inventoryId} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground leading-snug">
                        {item.productName}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums truncate">
                        {item.sku} · {item.categoryName}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'shrink-0 inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
                        getStockBadgeClass(item.stockStatus)
                      )}
                    >
                      {item.stockStatus}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/60">
                    <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
                      <span>
                        Stock:{' '}
                        <strong
                          className={cn(
                            'font-semibold',
                            item.stockStatus === 'Out of Stock'
                              ? 'text-red-600 dark:text-red-400'
                              : item.stockStatus === 'Low Stock'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-foreground'
                          )}
                        >
                          {item.quantity}
                        </strong>
                      </span>
                      <span>Reorder: {item.reorderLevel}</span>
                    </div>

                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setViewingItem(item)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                        title={`View details for ${item.productName}`}
                        aria-label={`View details for ${item.productName}`}
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {canAdjustStock && (
                        <button
                          type="button"
                          onClick={() => setAdjustingItem(item)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                          title={`Adjust stock for ${item.productName}`}
                          aria-label={`Adjust stock for ${item.productName}`}
                        >
                          <SlidersHorizontal className="h-4 w-4" />
                        </button>
                      )}
                      {canArchiveInventory && (
                        <button
                          type="button"
                          onClick={() =>
                            setActionModal({
                              open: true,
                              mode: 'archive',
                              item,
                            })
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                          title={`Archive ${item.productName}`}
                          aria-label={`Archive ${item.productName}`}
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                      )}
                      {canTrashInventory && (
                        <button
                          type="button"
                          onClick={() =>
                            setActionModal({
                              open: true,
                              mode: 'trash',
                              item,
                            })
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                          title={`Move ${item.productName} to trash`}
                          aria-label={`Move ${item.productName} to trash`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-muted/30 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-3">SKU</th>
                    <th className="px-5 py-3">Product</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3 text-center">Stock</th>
                    <th className="px-5 py-3 text-center">Reorder Level</th>
                    <th className="px-5 py-3 text-center">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70 text-sm">
                  {items.map((item) => (
                    <tr
                      key={item.inventoryId}
                      className="hover:bg-muted/30 transition-colors"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 text-sm font-medium tabular-nums text-foreground">
                        {item.sku}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-sm font-medium text-foreground">
                          {item.productName}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-sm text-foreground">
                        {item.categoryName}
                      </td>
                      <td className="px-5 py-3.5 text-center whitespace-nowrap">
                        <span
                          className={cn(
                            'text-sm font-medium tabular-nums',
                            item.stockStatus === 'Out of Stock'
                              ? 'text-red-600 dark:text-red-400'
                              : item.stockStatus === 'Low Stock'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-foreground'
                          )}
                        >
                          {item.quantity}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-center whitespace-nowrap text-sm text-muted-foreground tabular-nums">
                        {item.reorderLevel}
                      </td>
                      <td className="px-5 py-3.5 text-center whitespace-nowrap">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
                            getStockBadgeClass(item.stockStatus)
                          )}
                        >
                          {item.stockStatus}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingItem(item)}
                            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                            title={`View details for ${item.productName}`}
                            aria-label={`View details for ${item.productName}`}
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {canAdjustStock && (
                            <button
                              type="button"
                              onClick={() => setAdjustingItem(item)}
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                              title={`Adjust stock for ${item.productName}`}
                              aria-label={`Adjust stock for ${item.productName}`}
                            >
                              <SlidersHorizontal className="h-4 w-4" />
                            </button>
                          )}
                          {canArchiveInventory && (
                            <button
                              type="button"
                              onClick={() =>
                                setActionModal({
                                  open: true,
                                  mode: 'archive',
                                  item,
                                })
                              }
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-amber-500/10 hover:text-amber-600 transition-colors cursor-pointer"
                              title={`Archive ${item.productName}`}
                              aria-label={`Archive ${item.productName}`}
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          )}
                          {canTrashInventory && (
                            <button
                              type="button"
                              onClick={() =>
                                setActionModal({
                                  open: true,
                                  mode: 'trash',
                                  item,
                                })
                              }
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-red-500/10 hover:text-red-600 transition-colors cursor-pointer"
                              title={`Move ${item.productName} to trash`}
                              aria-label={`Move ${item.productName} to trash`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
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

      {/* View Full Inventory Details & Stock Movement History */}
      {viewingItem && (
        <InventoryDetailsModal
          key={`view-inv-${viewingItem.inventoryId}`}
          isOpen={true}
          item={viewingItem}
          onClose={() => setViewingItem(null)}
          onAdjust={(it) => setAdjustingItem(it)}
        />
      )}

      {/* Adjust Stock & Reorder Level Modal */}
      {adjustingItem && (
        <InventoryAdjustModal
          key={`adjust-inv-${adjustingItem.inventoryId}`}
          isOpen={true}
          item={adjustingItem}
          onClose={() => setAdjustingItem(null)}
          onSuccess={triggerReload}
        />
      )}

      {/* Bulk Adjust / Restock Modal */}
      {bulkModalOpen && (
        <BulkAdjustInventoryModal
          isOpen={bulkModalOpen}
          onClose={() => setBulkModalOpen(false)}
          onSuccess={triggerReload}
        />
      )}

      {/* Archive / Trash Inventory Modal */}
      {actionModal.open && actionModal.item && (
        <InventoryActionModal
          key={`${actionModal.mode}-inv-${actionModal.item.inventoryId}`}
          isOpen={actionModal.open}
          mode={actionModal.mode}
          item={actionModal.item}
          onClose={() =>
            setActionModal({ open: false, mode: 'archive', item: null })
          }
          onSuccess={triggerReload}
        />
      )}
    </div>
  );
}

export default InventoryPage;
