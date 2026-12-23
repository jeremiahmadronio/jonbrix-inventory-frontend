import { useEffect, useState } from 'react';
import {
  Archive,
  Banknote,
  ClipboardList,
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
import {
  serviceCatalogApi,
  type ServiceCatalogItem,
} from '../../config/api/serviceCatalog.api';
import { usePermissions } from '../../hooks/usePermissions';
import MechanicActionModal from './components/MechanicActionModal';
import MechanicFormModal from './components/MechanicFormModal';
import PayoutHistoryModal from './components/PayoutHistoryModal';
import RecordPayoutModal from './components/RecordPayoutModal';
import ServiceActionModal from './components/ServiceActionModal';
import ServiceFormModal from './components/ServiceFormModal';
import ServiceSplitSettingsModal from './components/ServiceSplitSettingsModal';

type ServicesTab = 'mechanics' | 'catalog';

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
  { header: 'Remaining', align: 'right', widthClass: 'w-20' },
  { header: 'Status', align: 'center', widthClass: 'w-16' },
  { header: 'Actions', align: 'right', widthClass: 'w-28' },
];

const SERVICE_CATALOG_SKELETON_COLUMNS: TableSkeletonColumn[] = [
  { header: 'Service Name', widthClass: 'w-44' },
  { header: 'Code', widthClass: 'w-28' },
  { header: 'Default Fee', align: 'right', widthClass: 'w-24' },
  { header: 'Status', align: 'center', widthClass: 'w-16' },
  { header: 'Actions', align: 'right', widthClass: 'w-24' },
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
  const { can } = usePermissions();
  const canManageMechanics = can('services', 'manage-mechanics');
  const canManageServiceCatalog = can('services', 'manage-service-catalog');
  const canManageCommission = can('services', 'manage-commission');

  const [activeTab, setActiveTab] = useState<ServicesTab>('mechanics');

  // Mechanics state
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

  // Service Catalog state
  const [services, setServices] = useState<ServiceCatalogItem[]>([]);
  const [servicesLoading, setServicesLoading] = useState(false);
  const [serviceRefreshTick, setServiceRefreshTick] = useState(0);
  const [serviceSearch, setServiceSearch] = useState('');
  const [debouncedServiceSearch, setDebouncedServiceSearch] = useState('');
  const [includeInactiveServices, setIncludeInactiveServices] = useState(false);
  const [servicePage, setServicePage] = useState(1);
  const [servicePageSize, setServicePageSize] = useState(10);
  const [serviceTotalItems, setServiceTotalItems] = useState(0);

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
  const [payoutTarget, setPayoutTarget] = useState<MechanicRow | null>(null);
  const [historyTarget, setHistoryTarget] = useState<MechanicRow | null>(null);

  const [serviceFormOpen, setServiceFormOpen] = useState(false);
  const [editingService, setEditingService] =
    useState<ServiceCatalogItem | null>(null);
  const [serviceActionTarget, setServiceActionTarget] = useState<{
    service: ServiceCatalogItem;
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
    const timer = window.setTimeout(() => {
      setDebouncedServiceSearch(serviceSearch.trim());
      setServicePage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [serviceSearch]);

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
    if (activeTab !== 'mechanics') return;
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
  }, [
    activeTab,
    currentPage,
    itemsPerPage,
    includeInactive,
    debouncedSearch,
    refreshTick,
  ]);

  useEffect(() => {
    if (activeTab !== 'catalog') return;
    let cancelled = false;
    const loadServices = async () => {
      try {
        const res = await serviceCatalogApi.listServices({
          page: servicePage,
          size: servicePageSize,
          includeInactive: includeInactiveServices,
          search: debouncedServiceSearch,
        });
        if (!cancelled && res.data) {
          setServices(res.data.items);
          setServiceTotalItems(res.data.totalItems);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load service catalog.');
        }
      } finally {
        if (!cancelled) {
          setServicesLoading(false);
        }
      }
    };
    void loadServices();
    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    servicePage,
    servicePageSize,
    includeInactiveServices,
    debouncedServiceSearch,
    serviceRefreshTick,
  ]);

  const triggerReload = () => {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  };

  const triggerServiceReload = () => {
    setServicesLoading(true);
    setServiceRefreshTick((t) => t + 1);
  };

  const handleTabChange = (next: ServicesTab) => {
    if (next === activeTab) return;
    if (next === 'mechanics') setLoading(true);
    if (next === 'catalog') setServicesLoading(true);
    setActiveTab(next);
  };

  const handleToggleInactive = (checked: boolean) => {
    if (checked === includeInactive) return;
    setLoading(true);
    setIncludeInactive(checked);
    setCurrentPage(1);
  };

  const handleToggleInactiveServices = (checked: boolean) => {
    if (checked === includeInactiveServices) return;
    setServicesLoading(true);
    setIncludeInactiveServices(checked);
    setServicePage(1);
  };

  const openAddModal = () => {
    setEditingMechanic(null);
    setFormOpen(true);
  };

  const openEditModal = (mechanic: MechanicRow) => {
    setEditingMechanic(mechanic);
    setFormOpen(true);
  };

  const openAddServiceModal = () => {
    setEditingService(null);
    setServiceFormOpen(true);
  };

  const openEditServiceModal = (service: ServiceCatalogItem) => {
    setEditingService(service);
    setServiceFormOpen(true);
  };

  const hasActiveFilters = Boolean(debouncedSearch) || includeInactive;
  const hasServiceFilters =
    Boolean(debouncedServiceSearch) || includeInactiveServices;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Services
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage mechanics, service catalog items, and service revenue split
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {canManageCommission && (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white dark:bg-zinc-900 px-3.5 text-xs font-semibold text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <Percent className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Commission Split</span>
            </button>
          )}

          {activeTab === 'mechanics'
            ? canManageMechanics && (
                <button
                  type="button"
                  onClick={openAddModal}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer shadow-xs"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Mechanic</span>
                </button>
              )
            : canManageServiceCatalog && (
                <button
                  type="button"
                  onClick={openAddServiceModal}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer shadow-xs"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Service</span>
                </button>
              )}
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
            active={activeTab === 'mechanics' && !includeInactive}
            onClick={() => {
              setActiveTab('mechanics');
              handleToggleInactive(false);
            }}
          />
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-border flex items-center gap-6">
        <button
          type="button"
          onClick={() => handleTabChange('mechanics')}
          className={`inline-flex items-center gap-2 pb-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
            activeTab === 'mechanics'
              ? 'border-zinc-900 dark:border-zinc-100 text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>Mechanics</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('catalog')}
          className={`inline-flex items-center gap-2 pb-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
            activeTab === 'catalog'
              ? 'border-zinc-900 dark:border-zinc-100 text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <ClipboardList className="h-3.5 w-3.5" />
          <span>Service Catalog</span>
        </button>
      </div>

      {activeTab === 'mechanics' ? (
        /* Mechanics Table Card */
        <div className="rounded-xl border border-border bg-card overflow-hidden">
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

          {loading ? (
            <TableSkeleton
              rows={6}
              columns={buildSkeletonColumns(
                summary.mechanicSharePercent,
                summary.storeSharePercent
              )}
            />
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="divide-y divide-border md:hidden">
                {mechanics.length === 0 ? (
                  <div className="py-14 px-4 text-center">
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
                  </div>
                ) : (
                  mechanics.map((mechanic) => {
                    const isActive = mechanic.status === 'Active';
                    return (
                      <div key={mechanic.mechanicId} className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground">
                            {mechanic.fullName}
                          </p>
                          <span
                            className={
                              isActive
                                ? 'inline-flex items-center rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-900/60 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400'
                                : 'inline-flex items-center rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-2.5 py-0.5 text-xs font-medium text-zinc-600 dark:text-zinc-400'
                            }
                          >
                            {mechanic.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/30 p-3 text-xs">
                          <div>
                            <p className="text-muted-foreground">Total Sales</p>
                            <p className="mt-0.5 font-medium tabular-nums text-foreground">
                              {formatCurrency(mechanic.totalSales)}
                            </p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">
                              Share ({summary.mechanicSharePercent}%)
                            </p>
                            <p className="mt-0.5 font-medium tabular-nums text-foreground">
                              {formatCurrency(mechanic.mechanicShare)}
                            </p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Total Earnings</p>
                            <p className="mt-0.5 font-semibold tabular-nums text-foreground">
                              {formatCurrency(mechanic.totalEarnings)}
                            </p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Remaining</p>
                            <p
                              className={`mt-0.5 font-semibold tabular-nums ${
                                mechanic.remainingBalance > 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-muted-foreground'
                              }`}
                            >
                              {formatCurrency(mechanic.remainingBalance)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-1.5 pt-0.5">
                          {canManageMechanics && (
                            <button
                              type="button"
                              title="Edit mechanic"
                              onClick={() => openEditModal(mechanic)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          )}
                          {canManageCommission && (
                            <button
                              type="button"
                              title="Record payout"
                              onClick={() => setPayoutTarget(mechanic)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                            >
                              <Banknote className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            title="Payout history"
                            onClick={() => setHistoryTarget(mechanic)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                          >
                            <History className="h-4 w-4" />
                          </button>
                          {canManageMechanics && (
                            <>
                              <button
                                type="button"
                                title="Archive mechanic"
                                onClick={() =>
                                  setActionTarget({ mechanic, mode: 'archive' })
                                }
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                              >
                                <Archive className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                title="Move to trash"
                                onClick={() =>
                                  setActionTarget({ mechanic, mode: 'trash' })
                                }
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="py-3 px-3 whitespace-nowrap">Mechanic Name</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Total Sales</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">
                      Mechanic Share ({summary.mechanicSharePercent}%)
                    </th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">
                      Store Share ({summary.storeSharePercent}%)
                    </th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Adjustment</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Total Earnings</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Remaining</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Status</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>

                {mechanics.length === 0 ? (
                  <tbody>
                    <tr>
                      <td colSpan={9} className="py-14 px-4 text-center">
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
                          <td className="py-3.5 px-3 font-medium text-foreground whitespace-nowrap">
                            {mechanic.fullName}
                          </td>
                          <td className="py-3.5 px-3 text-right tabular-nums text-foreground whitespace-nowrap">
                            {formatCurrency(mechanic.totalSales)}
                          </td>
                          <td className="py-3.5 px-3 text-right tabular-nums text-foreground whitespace-nowrap">
                            {formatCurrency(mechanic.mechanicShare)}
                          </td>
                          <td className="py-3.5 px-3 text-right tabular-nums text-muted-foreground whitespace-nowrap">
                            {formatCurrency(mechanic.storeShare)}
                          </td>
                          <td className="py-3.5 px-3 text-right tabular-nums text-muted-foreground whitespace-nowrap">
                            {formatAdjustment(mechanic.adjustment)}
                          </td>
                          <td className="py-3.5 px-3 text-right tabular-nums font-medium text-foreground whitespace-nowrap">
                            {formatCurrency(mechanic.totalEarnings)}
                          </td>
                          <td
                            className={`py-3.5 px-3 text-right tabular-nums font-semibold whitespace-nowrap ${
                              mechanic.remainingBalance > 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-muted-foreground'
                            }`}
                          >
                            {formatCurrency(mechanic.remainingBalance)}
                          </td>
                          <td className="py-3.5 px-3 text-center whitespace-nowrap">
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
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1">
                              {canManageMechanics && (
                                <button
                                  type="button"
                                  title="Edit mechanic"
                                  onClick={() => openEditModal(mechanic)}
                                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                              )}
                              {canManageCommission && (
                                <button
                                  type="button"
                                  title="Record payout"
                                  onClick={() => setPayoutTarget(mechanic)}
                                  className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                                >
                                  <Banknote className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                title="Payout history"
                                onClick={() => setHistoryTarget(mechanic)}
                                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                              >
                                <History className="h-4 w-4" />
                              </button>
                              {canManageMechanics && (
                                <>
                                  <button
                                    type="button"
                                    title="Archive mechanic"
                                    onClick={() =>
                                      setActionTarget({
                                        mechanic,
                                        mode: 'archive',
                                      })
                                    }
                                    className="p-1.5 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                                  >
                                    <Archive className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Move to trash"
                                    onClick={() =>
                                      setActionTarget({
                                        mechanic,
                                        mode: 'trash',
                                      })
                                    }
                                    className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                )}
              </table>
            </div>
            </>
          )}

          <TablePagination
            itemCount={totalItems}
            currentPage={currentPage}
            itemsPerPage={itemsPerPage}
            onPageChange={(nextPage) => {
              setLoading(true);
              setCurrentPage(nextPage);
            }}
            onItemsPerPageChange={(nextSize) => {
              setLoading(true);
              setItemsPerPage(nextSize);
              setCurrentPage(1);
            }}
          />
        </div>
      ) : (
        /* Service Catalog Table Card */
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="p-4 border-b border-border flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={serviceSearch}
                onChange={(e) => setServiceSearch(e.target.value)}
                placeholder="Search service or code..."
                className="h-9 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 pl-9 pr-8 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
              />
              {serviceSearch && (
                <button
                  type="button"
                  onClick={() => setServiceSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground select-none cursor-pointer">
              <input
                type="checkbox"
                checked={includeInactiveServices}
                onChange={(e) => handleToggleInactiveServices(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-zinc-900 dark:accent-zinc-100 cursor-pointer"
              />
              <span className="uppercase tracking-wide">
                Show Inactive Services
              </span>
            </label>
          </div>

          {servicesLoading ? (
            <TableSkeleton rows={6} columns={SERVICE_CATALOG_SKELETON_COLUMNS} />
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="divide-y divide-border md:hidden">
                {services.length === 0 ? (
                  <div className="py-14 px-4 text-center">
                    <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                      <ClipboardList className="h-8 w-8 opacity-40" />
                      <p className="text-sm font-medium text-foreground">
                        {hasServiceFilters
                          ? 'No matching services found'
                          : 'No services in catalog yet'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {hasServiceFilters
                          ? 'Try adjusting your search or filter.'
                          : 'Click "Add Service" to create shop services (e.g. Change Oil, CVT Cleaning) for POS.'}
                      </p>
                    </div>
                  </div>
                ) : (
                  services.map((service) => {
                    const isActive = service.status === 'Active';
                    return (
                      <div key={service.serviceId} className="space-y-2.5 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground">
                              {service.serviceName}
                            </p>
                            <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                              {service.sku}
                            </p>
                          </div>
                          <span
                            className={
                              isActive
                                ? 'shrink-0 inline-flex items-center rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-900/60 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400'
                                : 'shrink-0 inline-flex items-center rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-2.5 py-0.5 text-xs font-medium text-zinc-600 dark:text-zinc-400'
                            }
                          >
                            {service.status}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60">
                          <span className="text-sm font-bold tabular-nums text-foreground">
                            {formatCurrency(service.defaultFee)}
                          </span>
                          {canManageServiceCatalog && (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                title="Edit service"
                                onClick={() => openEditServiceModal(service)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                title="Archive service"
                                onClick={() =>
                                  setServiceActionTarget({
                                    service,
                                    mode: 'archive',
                                  })
                                }
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                              >
                                <Archive className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                title="Move to trash"
                                onClick={() =>
                                  setServiceActionTarget({
                                    service,
                                    mode: 'trash',
                                  })
                                }
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="py-3 px-4">Service Name</th>
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4 text-right">Default Fee</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>

                {services.length === 0 ? (
                  <tbody>
                    <tr>
                      <td colSpan={5} className="py-14 px-4 text-center">
                        <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                          <ClipboardList className="h-8 w-8 opacity-40" />
                          <p className="text-sm font-medium text-foreground">
                            {hasServiceFilters
                              ? 'No matching services found'
                              : 'No services in catalog yet'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {hasServiceFilters
                              ? 'Try adjusting your search or filter.'
                              : 'Click "Add Service" to create shop services (e.g. Change Oil, CVT Cleaning) for POS.'}
                          </p>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                ) : (
                  <tbody className="divide-y divide-border text-sm">
                    {services.map((service) => {
                      const isActive = service.status === 'Active';
                      return (
                        <tr
                          key={service.serviceId}
                          className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 transition-colors"
                        >
                          <td className="py-3.5 px-4 font-medium text-foreground">
                            {service.serviceName}
                          </td>
                          <td className="py-3.5 px-4 text-xs tabular-nums text-muted-foreground">
                            {service.sku}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-foreground">
                            {formatCurrency(service.defaultFee)}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={
                                isActive
                                  ? 'inline-flex items-center rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-900/60 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400'
                                  : 'inline-flex items-center rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-2.5 py-0.5 text-xs font-medium text-zinc-600 dark:text-zinc-400'
                              }
                            >
                              {service.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            {canManageServiceCatalog ? (
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  title="Edit service"
                                  onClick={() => openEditServiceModal(service)}
                                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  title="Archive service"
                                  onClick={() =>
                                    setServiceActionTarget({
                                      service,
                                      mode: 'archive',
                                    })
                                  }
                                  className="p-1.5 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                                >
                                  <Archive className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  title="Move to trash"
                                  onClick={() =>
                                    setServiceActionTarget({
                                      service,
                                      mode: 'trash',
                                    })
                                  }
                                  className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            ) : (
                              <span className="block text-right text-xs text-muted-foreground">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                )}
              </table>
            </div>
            </>
          )}

          <TablePagination
            itemCount={serviceTotalItems}
            currentPage={servicePage}
            itemsPerPage={servicePageSize}
            onPageChange={(nextPage) => {
              setServicesLoading(true);
              setServicePage(nextPage);
            }}
            onItemsPerPageChange={(nextSize) => {
              setServicesLoading(true);
              setServicePageSize(nextSize);
              setServicePage(1);
            }}
          />
        </div>
      )}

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

      {/* Commission Split Settings Modal */}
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

      {/* Record Payout Modal */}
      <RecordPayoutModal
        isOpen={Boolean(payoutTarget)}
        mechanic={payoutTarget}
        onClose={() => setPayoutTarget(null)}
        onSaved={triggerReload}
      />

      {/* Payout History Modal */}
      <PayoutHistoryModal
        isOpen={Boolean(historyTarget)}
        mechanic={historyTarget}
        onClose={() => setHistoryTarget(null)}
      />

      {/* Add / Edit Service Modal */}
      {serviceFormOpen && (
        <ServiceFormModal
          key={editingService?.serviceId ?? 'new-service'}
          isOpen={serviceFormOpen}
          service={editingService}
          onClose={() => {
            setServiceFormOpen(false);
            setEditingService(null);
          }}
          onSaved={triggerServiceReload}
        />
      )}

      {/* Archive / Trash Service Modal */}
      <ServiceActionModal
        service={serviceActionTarget?.service ?? null}
        mode={serviceActionTarget?.mode ?? null}
        onClose={() => setServiceActionTarget(null)}
        onCompleted={triggerServiceReload}
      />
    </div>
  );
}

export default MechanicsPage;
