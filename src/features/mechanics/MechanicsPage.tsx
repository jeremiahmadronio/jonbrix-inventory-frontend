import { useEffect, useState } from 'react';
import {
  Archive,
  Banknote,
  History,
  Pencil,
  Percent,
  Plus,
  Search,
  Trash2,
  Users,
  Wallet,
  Wrench,
  X,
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
  mechanicApi,
  type MechanicRow,
  type MechanicSummary,
} from '../../config/api/mechanic.api';
import MechanicActionModal from './components/MechanicActionModal';
import MechanicFormModal from './components/MechanicFormModal';
import ServiceSplitSettingsModal from './components/ServiceSplitSettingsModal';

const EMPTY_SUMMARY: MechanicSummary = {
  totalServiceRevenue: 0,
  mechanicPayouts: 0,
  storeRevenue: 0,
  activeMechanics: 0,
  mechanicSharePercent: 80,
  storeSharePercent: 20,
};

const buildSkeletonColumns = (
  mechanicSharePercent: number,
  storeSharePercent: number
): TableSkeletonColumn[] => [
  { header: 'Mechanic Name', widthClass: 'w-32' },
  { header: 'Total Sales', align: 'right', widthClass: 'w-20' },
  {
    header: `Mechanic Share (${mechanicSharePercent}%)`,
    align: 'right',
    widthClass: 'w-20',
  },
  {
    header: `Store Share (${storeSharePercent}%)`,
    align: 'right',
    widthClass: 'w-20',
  },
  { header: 'Adjustment', align: 'right', widthClass: 'w-20' },
  { header: 'Total Earnings', align: 'right', widthClass: 'w-20' },
  { header: 'Status', align: 'center', widthClass: 'w-16' },
  { header: 'Actions', align: 'right', widthClass: 'w-28' },
];

function formatCurrency(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatAdjustment(amount: number): string {
  const value = Number(amount || 0);
  const absFormatted = formatCurrency(Math.abs(value));
  return value < 0 ? `-${absFormatted}` : `+${absFormatted}`;
}

function MechanicsPage() {
  const [summary, setSummary] = useState<MechanicSummary>(EMPTY_SUMMARY);
  const [mechanics, setMechanics] = useState<MechanicRow[]>([]);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalItems, setTotalItems] = useState(0);

  // Modals state
  const [formOpen, setFormOpen] = useState(false);
  const [editingMechanic, setEditingMechanic] = useState<MechanicRow | null>(
    null
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [actionTarget, setActionTarget] = useState<{
    mechanic: MechanicRow;
    mode: 'archive' | 'trash';
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
      setCurrentPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    let cancelled = false;
    const loadSummary = async () => {
      try {
        const res = await mechanicApi.getSummary();
        if (!cancelled && res.data) {
          setSummary(res.data);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load service summary.');
        }
      }
    };
    void loadSummary();
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  useEffect(() => {
    let cancelled = false;
    const loadMechanics = async () => {
      try {
        const res = await mechanicApi.listMechanics({
          page: currentPage,
          size: itemsPerPage,
          includeInactive,
          search: debouncedSearch,
        });
        if (!cancelled && res.data) {
          setMechanics(res.data.items);
          setTotalItems(res.data.totalItems);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load mechanics.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setInitialLoaded(true);
        }
      }
    };
    void loadMechanics();
    return () => {
      cancelled = true;
    };
  }, [currentPage, itemsPerPage, includeInactive, debouncedSearch, refreshTick]);

  const triggerReload = () => {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  };

  const handleToggleInactive = (checked: boolean) => {
    if (checked === includeInactive) return;
    setLoading(true);
    setIncludeInactive(checked);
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

  const openAddModal = () => {
    setEditingMechanic(null);
    setFormOpen(true);
  };

  const openEditModal = (mechanic: MechanicRow) => {
    setEditingMechanic(mechanic);
    setFormOpen(true);
  };

  const hasActiveFilters = Boolean(debouncedSearch) || includeInactive;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Services
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage mechanics, assign service jobs in POS, and track service
            earnings
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white dark:bg-zinc-900 px-3.5 text-xs font-semibold text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Percent className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Commission Split</span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="h-4 w-4" />
            <span>Add Mechanic</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      {!initialLoaded ? (
        <KpiRowSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <KpiCard
            label="Total Service Revenue"
            value={formatCurrency(summary.totalServiceRevenue)}
            subtitle="All completed service jobs"
            icon={<Banknote className="h-4 w-4" />}
          />
          <KpiCard
            label={`Mechanic Payouts (${summary.mechanicSharePercent}%)`}
            value={formatCurrency(summary.mechanicPayouts)}
            subtitle="Total mechanic commission share"
            icon={<Wallet className="h-4 w-4" />}
            tone="success"
          />
          <KpiCard
            label={`Store Revenue (${summary.storeSharePercent}%)`}
            value={formatCurrency(summary.storeRevenue)}
            subtitle="Store share from services"
            icon={<Wrench className="h-4 w-4" />}
          />
          <KpiCard
            label="Active Mechanics"
            value={summary.activeMechanics}
            subtitle="Available for service jobs"
            icon={<Users className="h-4 w-4" />}
            active={!includeInactive}
            onClick={() => handleToggleInactive(false)}
          />
        </div>
      )}

      {/* Mechanics Table Card */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-border flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search mechanic..."
              className="h-9 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 pl-9 pr-8 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground select-none cursor-pointer">
              <input
                type="checkbox"
                checked={includeInactive}
                onChange={(e) => handleToggleInactive(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-zinc-900 dark:accent-zinc-100 cursor-pointer"
              />
              <span className="uppercase tracking-wide">
                Show Inactive Mechanics
              </span>
            </label>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <TableSkeleton
            rows={6}
            columns={buildSkeletonColumns(
              summary.mechanicSharePercent,
              summary.storeSharePercent
            )}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="py-3 px-4">Mechanic Name</th>
                  <th className="py-3 px-4 text-right">Total Sales</th>
                  <th className="py-3 px-4 text-right">
                    Mechanic Share ({summary.mechanicSharePercent}%)
                  </th>
                  <th className="py-3 px-4 text-right">
                    Store Share ({summary.storeSharePercent}%)
                  </th>
                  <th className="py-3 px-4 text-right">Adjustment</th>
                  <th className="py-3 px-4 text-right">Total Earnings</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>

              {mechanics.length === 0 ? (
                <tbody>
                  <tr>
                    <td colSpan={8} className="py-14 px-4 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                        <Wrench className="h-8 w-8 opacity-40" />
                        <p className="text-sm font-medium text-foreground">
                          {hasActiveFilters
                            ? 'No matching mechanics found'
                            : 'No mechanics yet'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {hasActiveFilters
                            ? 'Try adjusting your search or filter.'
                            : 'Click "Add Mechanic" to register your first mechanic.'}
                        </p>
                      </div>
                    </td>
                  </tr>
                </tbody>
              ) : (
                <tbody className="divide-y divide-border text-sm">
                  {mechanics.map((mechanic) => {
                    const isActive = mechanic.status === 'Active';
                    return (
                      <tr
                        key={mechanic.mechanicId}
                        className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 transition-colors"
                      >
                        <td className="py-3.5 px-4 font-medium text-foreground">
                          {mechanic.fullName}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-foreground">
                          {formatCurrency(mechanic.totalSales)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-foreground">
                          {formatCurrency(mechanic.mechanicShare)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-muted-foreground">
                          {formatCurrency(mechanic.storeShare)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-muted-foreground">
                          {formatAdjustment(mechanic.adjustment)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(mechanic.totalEarnings)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={
                              isActive
                                ? 'inline-flex items-center rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-900/60 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400'
                                : 'inline-flex items-center rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-2.5 py-0.5 text-xs font-medium text-zinc-600 dark:text-zinc-400'
                            }
                          >
                            {mechanic.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              title="Edit mechanic"
                              onClick={() => openEditModal(mechanic)}
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title="Record payout"
                              onClick={() =>
                                toast.info('Payout modal coming next.')
                              }
                              className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                            >
                              <Banknote className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title="Payout history"
                              onClick={() =>
                                toast.info('Payout history modal coming next.')
                              }
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                            >
                              <History className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title="Archive mechanic"
                              onClick={() =>
                                setActionTarget({ mechanic, mode: 'archive' })
                              }
                              className="p-1.5 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title="Move to trash"
                              onClick={() =>
                                setActionTarget({ mechanic, mode: 'trash' })
                              }
                              className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              )}
            </table>
          </div>
        )}

        {/* Pagination */}
        <TablePagination
          itemCount={totalItems}
          currentPage={currentPage}
          itemsPerPage={itemsPerPage}
          onPageChange={handlePageChange}
          onItemsPerPageChange={handlePageSizeChange}
        />
      </div>

      {/* Add / Edit Mechanic Modal */}
      {formOpen && (
        <MechanicFormModal
          key={editingMechanic?.mechanicId ?? 'new'}
          isOpen={formOpen}
          mechanic={editingMechanic}
          onClose={() => {
            setFormOpen(false);
            setEditingMechanic(null);
          }}
          onSaved={triggerReload}
        />
      )}

      {/* Service Split Settings Modal */}
      {settingsOpen && (
        <ServiceSplitSettingsModal
          key={summary.mechanicSharePercent}
          isOpen={settingsOpen}
          currentMechanicSharePercent={summary.mechanicSharePercent}
          onClose={() => setSettingsOpen(false)}
          onSaved={(updatedSummary) => {
            setSummary(updatedSummary);
            triggerReload();
          }}
        />
      )}

      {/* Archive / Trash Mechanic Modal */}
      <MechanicActionModal
        mechanic={actionTarget?.mechanic ?? null}
        mode={actionTarget?.mode ?? null}
        onClose={() => setActionTarget(null)}
        onCompleted={triggerReload}
      />
    </div>
  );
}

export default MechanicsPage;
