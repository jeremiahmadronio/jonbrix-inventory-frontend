import { useEffect, useState } from 'react';
import {
  Archive,
  Ban,
  CheckCircle2,
  Eye,
  Mail,
  MapPin,
  Package,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Truck,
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
  supplierApi,
  type SupplierItem,
  type SupplierPageSummary,
} from '../../config/api/supplier.api';
import { cn } from '../../utils/cn';
import { SupplierActionModal } from './components/SupplierActionModal';
import { SupplierDetailsModal } from './components/SupplierDetailsModal';
import { usePermissions } from '../../hooks/usePermissions';
import { SupplierFormModal } from './components/SupplierFormModal';

const EMPTY_SUMMARY: SupplierPageSummary = {
  totalSuppliers: 0,
  activeSuppliers: 0,
  inactiveSuppliers: 0,
  totalLinkedProducts: 0,
};

const SUPPLIER_TABLE_SKELETON_COLUMNS: TableSkeletonColumn[] = [
  { header: 'Supplier', widthClass: 'w-36' },
  { header: 'Contact', widthClass: 'w-28', twoLines: true },
  { header: 'Address', widthClass: 'w-44' },
  { header: 'Products', align: 'center', widthClass: 'w-10' },
  { header: 'Status', align: 'center', widthClass: 'w-16' },
  { header: 'Actions', align: 'right', widthClass: 'w-24' },
];

export function SuppliersPage() {
  const { can } = usePermissions();
  const canCreateSupplier = can('suppliers', 'create-supplier');
  const canEditSupplier = can('suppliers', 'edit-supplier');
  const canArchiveSupplier = can('suppliers', 'archive-supplier');
  const canTrashSupplier = can('suppliers', 'trash-supplier');

  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [summary, setSummary] = useState<SupplierPageSummary>(EMPTY_SUMMARY);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'Active' | 'Inactive'
  >('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [refreshTick, setRefreshTick] = useState(0);

  const [formModal, setFormModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    supplier: SupplierItem | null;
  }>({ open: false, mode: 'create', supplier: null });

  const [actionModal, setActionModal] = useState<{
    open: boolean;
    mode: 'archive' | 'trash';
    supplier: SupplierItem | null;
  }>({ open: false, mode: 'archive', supplier: null });

  const [viewingSupplier, setViewingSupplier] = useState<SupplierItem | null>(
    null
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    let cancelled = false;
    supplierApi
      .getAll({
        page: currentPage,
        size: itemsPerPage,
        status: statusFilter,
        search: debouncedSearch,
      })
      .then((res) => {
        if (cancelled) return;
        const payload = res.data;
        if (payload) {
          setSuppliers(payload.items ?? []);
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
            err instanceof Error ? err.message : 'Failed to load suppliers.'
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
  }, [currentPage, itemsPerPage, statusFilter, debouncedSearch, refreshTick]);

  const triggerReload = () => {
    setLoading(true);
    setRefreshTick((n) => n + 1);
  };

  const handleStatusChange = (next: 'ALL' | 'Active' | 'Inactive') => {
    if (next === statusFilter) return;
    setLoading(true);
    setStatusFilter(next);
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

  const hasActiveFilters = Boolean(debouncedSearch) || statusFilter !== 'ALL';

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Suppliers
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage parts vendors and supplier contact records
          </p>
        </div>

        {canCreateSupplier && (
          <button
            type="button"
            onClick={() =>
              setFormModal({ open: true, mode: 'create', supplier: null })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer shadow-xs self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Add Supplier</span>
          </button>
        )}
      </div>

      {/* KPI Summary Cards */}
      {!initialLoaded ? (
        <KpiRowSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <KpiCard
            label="Total Suppliers"
            value={summary.totalSuppliers}
            subtitle="All registered vendors"
            icon={<Truck className="h-4 w-4" />}
            active={statusFilter === 'ALL'}
            onClick={() => handleStatusChange('ALL')}
          />
          <KpiCard
            label="Active Suppliers"
            value={summary.activeSuppliers}
            subtitle="Available for orders"
            icon={<CheckCircle2 className="h-4 w-4" />}
            tone="success"
            active={statusFilter === 'Active'}
            onClick={() =>
              handleStatusChange(statusFilter === 'Active' ? 'ALL' : 'Active')
            }
          />
          <KpiCard
            label="Inactive Suppliers"
            value={summary.inactiveSuppliers}
            subtitle="Currently disabled"
            icon={<Ban className="h-4 w-4" />}
            active={statusFilter === 'Inactive'}
            onClick={() =>
              handleStatusChange(
                statusFilter === 'Inactive' ? 'ALL' : 'Inactive'
              )
            }
          />
          <KpiCard
            label="Linked Products"
            value={summary.totalLinkedProducts}
            subtitle="Catalog items supplied"
            icon={<Package className="h-4 w-4" />}
          />
        </div>
      )}

      {/* Suppliers Table Card */}
      <section className="rounded-xl border border-border bg-card overflow-hidden">
        {/* Search & Filter Toolbar */}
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
                placeholder="Search suppliers..."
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
            {totalItems} {totalItems === 1 ? 'supplier' : 'suppliers'}
          </p>
        </div>

        {loading ? (
          <TableSkeleton columns={SUPPLIER_TABLE_SKELETON_COLUMNS} rows={5} />
        ) : suppliers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground mb-3">
              <Truck className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-foreground">
              {hasActiveFilters
                ? 'No matching suppliers found'
                : 'No suppliers yet'}
            </p>
            <p className="mt-1 text-xs text-muted-foreground max-w-sm">
              {hasActiveFilters
                ? 'Try adjusting your search or status filter.'
                : 'Add your first supplier so you can assign vendors when creating products.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-border md:hidden">
              {suppliers.map((supplier) => (
                <div key={supplier.supplierId} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground leading-snug">
                      {supplier.supplierName}
                    </p>
                    <span
                      className={cn(
                        'shrink-0 inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
                        supplier.status === 'Inactive'
                          ? 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                      )}
                    >
                      {supplier.status || 'Active'}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs text-muted-foreground">
                    {supplier.contactNumber && (
                      <p className="flex items-center gap-1.5 tabular-nums text-foreground">
                        <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <span>{supplier.contactNumber}</span>
                      </p>
                    )}
                    {supplier.email && (
                      <p className="flex items-center gap-1.5 truncate">
                        <Mail className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{supplier.email}</span>
                      </p>
                    )}
                    {supplier.address && (
                      <p className="flex items-start gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{supplier.address}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/60">
                    <button
                      type="button"
                      onClick={() => setViewingSupplier(supplier)}
                      className="text-xs font-medium text-muted-foreground hover:text-foreground tabular-nums cursor-pointer"
                    >
                      {supplier.productCount}{' '}
                      {supplier.productCount === 1 ? 'product' : 'products'}
                    </button>

                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setViewingSupplier(supplier)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                        title={`View ${supplier.supplierName}`}
                        aria-label={`View ${supplier.supplierName}`}
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {canEditSupplier && (
                        <button
                          type="button"
                          onClick={() =>
                            setFormModal({
                              open: true,
                              mode: 'edit',
                              supplier,
                            })
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                          title={`Edit ${supplier.supplierName}`}
                          aria-label={`Edit ${supplier.supplierName}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      {canArchiveSupplier && (
                        <button
                          type="button"
                          onClick={() =>
                            setActionModal({
                              open: true,
                              mode: 'archive',
                              supplier,
                            })
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                          title={`Archive ${supplier.supplierName}`}
                          aria-label={`Archive ${supplier.supplierName}`}
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                      )}
                      {canTrashSupplier && (
                        <button
                          type="button"
                          onClick={() =>
                            setActionModal({
                              open: true,
                              mode: 'trash',
                              supplier,
                            })
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                          title={`Move ${supplier.supplierName} to trash`}
                          aria-label={`Move ${supplier.supplierName} to trash`}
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
                    <th className="px-5 py-3">Supplier</th>
                    <th className="px-5 py-3">Contact</th>
                    <th className="px-5 py-3">Address</th>
                    <th className="px-5 py-3 text-center">Products</th>
                    <th className="px-5 py-3 text-center">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70 text-sm">
                  {suppliers.map((supplier) => (
                    <tr
                      key={supplier.supplierId}
                      className="hover:bg-muted/30 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <p className="text-sm font-medium text-foreground">
                          {supplier.supplierName}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="space-y-0.5">
                          {supplier.contactNumber ? (
                            <p className="flex items-center gap-1.5 text-sm text-foreground whitespace-nowrap tabular-nums">
                              <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              <span>{supplier.contactNumber}</span>
                            </p>
                          ) : null}
                          {supplier.email ? (
                            <p
                              className="flex items-center gap-1.5 text-xs text-muted-foreground"
                              title={supplier.email}
                            >
                              <Mail className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate max-w-[260px]">
                                {supplier.email}
                              </span>
                            </p>
                          ) : null}
                          {!supplier.contactNumber && !supplier.email && (
                            <span className="text-sm text-muted-foreground">—</span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        {supplier.address ? (
                          <p className="flex items-center gap-1.5 text-sm text-muted-foreground max-w-[280px]">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate" title={supplier.address}>
                              {supplier.address}
                            </span>
                          </p>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setViewingSupplier(supplier)}
                          className="text-sm font-medium text-foreground tabular-nums hover:underline cursor-pointer"
                          title={`View products for ${supplier.supplierName}`}
                        >
                          {supplier.productCount}
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-center whitespace-nowrap">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
                            supplier.status === 'Inactive'
                              ? 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                          )}
                        >
                          {supplier.status || 'Active'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingSupplier(supplier)}
                            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                            title={`View ${supplier.supplierName}`}
                            aria-label={`View ${supplier.supplierName}`}
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {canEditSupplier && (
                            <button
                              type="button"
                              onClick={() =>
                                setFormModal({
                                  open: true,
                                  mode: 'edit',
                                  supplier,
                                })
                              }
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                              title={`Edit ${supplier.supplierName}`}
                              aria-label={`Edit ${supplier.supplierName}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          )}
                          {canArchiveSupplier && (
                            <button
                              type="button"
                              onClick={() =>
                                setActionModal({
                                  open: true,
                                  mode: 'archive',
                                  supplier,
                                })
                              }
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-amber-500/10 hover:text-amber-600 transition-colors cursor-pointer"
                              title={`Archive ${supplier.supplierName}`}
                              aria-label={`Archive ${supplier.supplierName}`}
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          )}
                          {canTrashSupplier && (
                            <button
                              type="button"
                              onClick={() =>
                                setActionModal({
                                  open: true,
                                  mode: 'trash',
                                  supplier,
                                })
                              }
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-red-500/10 hover:text-red-600 transition-colors cursor-pointer"
                              title={`Move ${supplier.supplierName} to trash`}
                              aria-label={`Move ${supplier.supplierName} to trash`}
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

      {/* Add / Edit Supplier Modal */}
      {formModal.open && (
        <SupplierFormModal
          key={
            formModal.mode === 'edit' && formModal.supplier
              ? `edit-${formModal.supplier.supplierId}`
              : 'create'
          }
          isOpen={formModal.open}
          mode={formModal.mode}
          initialSupplier={formModal.supplier}
          onClose={() =>
            setFormModal({ open: false, mode: 'create', supplier: null })
          }
          onSuccess={triggerReload}
        />
      )}

      {/* View Supplier Details Modal */}
      {viewingSupplier && (
        <SupplierDetailsModal
          key={`view-${viewingSupplier.supplierId}`}
          isOpen={true}
          supplier={viewingSupplier}
          onClose={() => setViewingSupplier(null)}
          onEdit={(s) => setFormModal({ open: true, mode: 'edit', supplier: s })}
        />
      )}

      {/* Archive / Trash Confirmation Modal */}
      {actionModal.open && actionModal.supplier && (
        <SupplierActionModal
          key={`${actionModal.mode}-${actionModal.supplier.supplierId}`}
          isOpen={actionModal.open}
          mode={actionModal.mode}
          supplier={actionModal.supplier}
          onClose={() =>
            setActionModal({ open: false, mode: 'archive', supplier: null })
          }
          onSuccess={triggerReload}
        />
      )}
    </div>
  );
}

export default SuppliersPage;
