import { useEffect, useState } from 'react';
import {
  Activity,
  ChevronDown,
  Clock,
  Eye,
  Loader2,
  Search,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  BaseModal,
  KpiCard,
  KpiRowSkeleton,
  TablePagination,
  TableSkeleton,
  type TableSkeletonColumn,
} from '../../components/ui';
import {
  auditLogApi,
  type AuditLogItem,
  type AuditLogSummary,
} from '../../config/api/auditLog.api';
import { usePermissions } from '../../hooks/usePermissions';

const EMPTY_SUMMARY: AuditLogSummary = {
  totalEvents: 0,
  todayEvents: 0,
  uniqueUsers: 0,
  criticalEvents: 0,
  actions: [],
  entityTypes: [],
};

const AUDIT_SKELETON_COLUMNS: TableSkeletonColumn[] = [
  { header: 'User', widthClass: 'w-28' },
  { header: 'Role', widthClass: 'w-24' },
  { header: 'Action', widthClass: 'w-64' },
  { header: 'Timestamp', widthClass: 'w-32' },
  { header: 'Actions', align: 'right', widthClass: 'w-14' },
];

function formatTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function formatActionLabel(action: string): string {
  if (!action) return 'Activity';
  return action
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatEntityLabel(entity: string): string {
  if (!entity) return 'System';
  return entity
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export default function AuditLogPage() {
  const { can } = usePermissions();
  const canFilterAuditLog = can('audit-log', 'filter-audit-log');
  const canViewCriticalActions = can('audit-log', 'view-critical-actions');

  const [summary, setSummary] = useState<AuditLogSummary>(EMPTY_SUMMARY);
  const [summaryLoaded, setSummaryLoaded] = useState(false);

  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalItems, setTotalItems] = useState(0);

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [entityFilter, setEntityFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [appliedDateFrom, setAppliedDateFrom] = useState('');
  const [appliedDateTo, setAppliedDateTo] = useState('');

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // View Details Modal state
  const [selectedLogId, setSelectedLogId] = useState<number | null>(null);
  const [selectedDetails, setSelectedDetails] = useState<AuditLogItem | null>(
    null
  );
  const [detailsLoading, setDetailsLoading] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
      setCurrentPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  // Load KPI summary + dropdown options
  useEffect(() => {
    let cancelled = false;
    const loadSummary = async () => {
      try {
        const res = await auditLogApi.getSummary();
        if (!cancelled && res.data) {
          setSummary(res.data);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load audit log summary.');
        }
      } finally {
        if (!cancelled) {
          setSummaryLoaded(true);
        }
      }
    };
    void loadSummary();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load paginated logs
  useEffect(() => {
    let cancelled = false;
    const loadLogs = async () => {
      try {
        const res = await auditLogApi.listLogs({
          page: currentPage,
          size: itemsPerPage,
          action: actionFilter,
          entityType: entityFilter,
          fromDate: appliedDateFrom || undefined,
          toDate: appliedDateTo || undefined,
          search: debouncedSearch || undefined,
        });
        if (!cancelled && res.data) {
          setLogs(res.data.items);
          setTotalItems(res.data.totalItems);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load audit logs.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    void loadLogs();
    return () => {
      cancelled = true;
    };
  }, [
    currentPage,
    itemsPerPage,
    actionFilter,
    entityFilter,
    appliedDateFrom,
    appliedDateTo,
    debouncedSearch,
  ]);

  // Load single log details when modal opens
  useEffect(() => {
    if (!selectedLogId) return;
    let cancelled = false;
    const loadDetails = async () => {
      try {
        const res = await auditLogApi.getLogDetails(selectedLogId);
        if (!cancelled && res.data) {
          setSelectedDetails(res.data);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load activity details.');
          setSelectedLogId(null);
        }
      } finally {
        if (!cancelled) {
          setDetailsLoading(false);
        }
      }
    };
    void loadDetails();
    return () => {
      cancelled = true;
    };
  }, [selectedLogId]);

  const handleOpenDetails = (logId: number) => {
    setSelectedDetails(null);
    setDetailsLoading(true);
    setSelectedLogId(logId);
  };

  const handleCloseDetails = () => {
    setSelectedLogId(null);
    setSelectedDetails(null);
    setDetailsLoading(false);
  };

  const handleActionChange = (next: string) => {
    if (next === actionFilter) return;
    setLoading(true);
    setActionFilter(next);
    setCurrentPage(1);
  };

  const handleEntityChange = (next: string) => {
    if (next === entityFilter) return;
    setLoading(true);
    setEntityFilter(next);
    setCurrentPage(1);
  };

  const handleStartDateChange = (nextFrom: string) => {
    setDateFrom(nextFrom);
    if (nextFrom && dateTo) {
      setLoading(true);
      setAppliedDateFrom(nextFrom);
      setAppliedDateTo(dateTo);
      setCurrentPage(1);
    } else if (!nextFrom && !dateTo && (appliedDateFrom || appliedDateTo)) {
      setLoading(true);
      setAppliedDateFrom('');
      setAppliedDateTo('');
      setCurrentPage(1);
    }
  };

  const handleEndDateChange = (nextTo: string) => {
    setDateTo(nextTo);
    if (dateFrom && nextTo) {
      setLoading(true);
      setAppliedDateFrom(dateFrom);
      setAppliedDateTo(nextTo);
      setCurrentPage(1);
    } else if (!dateFrom && !nextTo && (appliedDateFrom || appliedDateTo)) {
      setLoading(true);
      setAppliedDateFrom('');
      setAppliedDateTo('');
      setCurrentPage(1);
    }
  };

  const resetFilters = () => {
    setLoading(true);
    setSearchTerm('');
    setDebouncedSearch('');
    setActionFilter('ALL');
    setEntityFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setAppliedDateFrom('');
    setAppliedDateTo('');
    setCurrentPage(1);
  };

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    actionFilter !== 'ALL' ||
    entityFilter !== 'ALL' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Audit Log
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Track user actions, inventory updates, sales, and system changes
        </p>
      </div>

      {/* KPI Summary Cards */}
      {!summaryLoaded ? (
        <KpiRowSkeleton count={4} />
      ) : (
        <div
          className={`grid grid-cols-2 gap-3.5 ${
            canViewCriticalActions ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
          }`}
        >
          <KpiCard
            label="Total Events"
            value={summary.totalEvents}
            subtitle="All recorded activities"
            icon={<Activity className="h-4 w-4" />}
            active={!hasActiveFilters}
            onClick={resetFilters}
          />
          <KpiCard
            label="Today's Activity"
            value={summary.todayEvents}
            subtitle="Logged today"
            icon={<Clock className="h-4 w-4" />}
          />
          <KpiCard
            label="Active Users"
            value={summary.uniqueUsers}
            subtitle="Users with logged actions"
            icon={<Users className="h-4 w-4" />}
          />
          {canViewCriticalActions && (
            <KpiCard
              label="Critical Actions"
              value={summary.criticalEvents}
              subtitle="Deletes, voids, and adjustments"
              icon={<ShieldAlert className="h-4 w-4" />}
              tone={summary.criticalEvents > 0 ? 'warning' : 'default'}
            />
          )}
        </div>
      )}

      {/* Audit Log Table Card */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {/* Filter Toolbar */}
        {canFilterAuditLog && (
        <div className="p-4 border-b border-border flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center flex-1">
            {/* Search */}
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search user, action, or details..."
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

            {/* Action Dropdown */}
            <div className="relative w-full sm:w-40">
              <select
                value={actionFilter}
                onChange={(e) => handleActionChange(e.target.value)}
                className="h-9 w-full appearance-none rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors cursor-pointer"
              >
                <option value="ALL">All Actions</option>
                {summary.actions.map((act) => (
                  <option key={act} value={act}>
                    {formatActionLabel(act)}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            </div>

            {/* Module / Entity Dropdown */}
            <div className="relative w-full sm:w-44">
              <select
                value={entityFilter}
                onChange={(e) => handleEntityChange(e.target.value)}
                className="h-9 w-full appearance-none rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors cursor-pointer"
              >
                <option value="ALL">All Modules</option>
                {summary.entityTypes.map((entity) => (
                  <option key={entity} value={entity}>
                    {formatEntityLabel(entity)}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="audit-start-date"
                className="text-xs font-medium text-muted-foreground whitespace-nowrap"
              >
                Start Date
              </label>
              <input
                id="audit-start-date"
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="h-9 rounded-lg border border-border bg-white dark:bg-zinc-900 px-2.5 text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <label
                htmlFor="audit-end-date"
                className="text-xs font-medium text-muted-foreground whitespace-nowrap"
              >
                End Date
              </label>
              <input
                id="audit-end-date"
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(e) => handleEndDateChange(e.target.value)}
                className="h-9 rounded-lg border border-border bg-white dark:bg-zinc-900 px-2.5 text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors cursor-pointer"
              />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>
        )}

        {/* Table */}
        {loading ? (
          <TableSkeleton rows={6} columns={AUDIT_SKELETON_COLUMNS} />
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-border md:hidden">
              {logs.length === 0 ? (
                <div className="py-14 px-4 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                    <Activity className="h-8 w-8 opacity-40" />
                    <p className="text-sm font-medium text-foreground">
                      {hasActiveFilters
                        ? 'No matching audit logs found'
                        : 'No audit logs recorded yet'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {hasActiveFilters
                        ? 'Try adjusting your search, dropdowns, or date range.'
                        : 'System activity will appear here as users perform actions.'}
                    </p>
                  </div>
                </div>
              ) : (
                logs.map((item) => (
                  <div key={item.logId} className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground leading-snug">
                          {item.fullName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.roleName}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenDetails(item.logId)}
                        title="View full details"
                        aria-label={`View details for ${item.logCode}`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </div>

                    <p className="text-sm text-foreground leading-snug break-words">
                      {item.details ||
                        `${formatActionLabel(item.action)} ${item.entityType}`}
                    </p>

                    <p className="text-xs tabular-nums text-muted-foreground">
                      {formatTimestamp(item.createdAt)}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>

              {logs.length === 0 ? (
                <tbody>
                  <tr>
                    <td colSpan={5} className="py-14 px-4 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                        <Activity className="h-8 w-8 opacity-40" />
                        <p className="text-sm font-medium text-foreground">
                          {hasActiveFilters
                            ? 'No matching audit logs found'
                            : 'No audit logs recorded yet'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {hasActiveFilters
                            ? 'Try adjusting your search, dropdowns, or date range.'
                            : 'System activity will appear here as users perform actions.'}
                        </p>
                      </div>
                    </td>
                  </tr>
                </tbody>
              ) : (
                <tbody className="divide-y divide-border text-sm">
                  {logs.map((item) => (
                    <tr
                      key={item.logId}
                      className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-foreground">
                        {item.fullName}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-muted-foreground">
                        {item.roleName}
                      </td>
                      <td className="py-3.5 px-4 text-sm text-foreground">
                        <p
                          className="max-w-[320px] xl:max-w-[440px] truncate"
                          title={
                            item.details ||
                            `${formatActionLabel(item.action)} ${item.entityType}`
                          }
                        >
                          {item.details ||
                            `${formatActionLabel(item.action)} ${item.entityType}`}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap tabular-nums text-muted-foreground">
                        {formatTimestamp(item.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(item.logId)}
                          title="View full details"
                          aria-label={`View details for ${item.logCode}`}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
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

      {/* View Full Activity Details Modal */}
      <BaseModal
        isOpen={selectedLogId !== null}
        onClose={handleCloseDetails}
        title="Activity Details"
        maxWidth="md"
      >
        {detailsLoading || !selectedDetails ? (
          <div className="py-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading...</span>
          </div>
        ) : (
          <div className="space-y-4">
            <dl className="divide-y divide-border text-sm">
              <div className="py-2.5 first:pt-0 flex items-baseline justify-between gap-4">
                <dt className="text-xs text-muted-foreground shrink-0">User</dt>
                <dd className="text-right font-medium text-foreground">
                  {selectedDetails.fullName}
                </dd>
              </div>
              <div className="py-2.5 flex items-baseline justify-between gap-4">
                <dt className="text-xs text-muted-foreground shrink-0">Role</dt>
                <dd className="text-right text-foreground">
                  {selectedDetails.roleName}
                </dd>
              </div>
              <div className="py-2.5 flex items-baseline justify-between gap-4">
                <dt className="text-xs text-muted-foreground shrink-0">
                  Action
                </dt>
                <dd className="text-right text-foreground">
                  {formatActionLabel(selectedDetails.action)}
                </dd>
              </div>
              <div className="py-2.5 flex items-baseline justify-between gap-4">
                <dt className="text-xs text-muted-foreground shrink-0">
                  Module
                </dt>
                <dd className="text-right text-foreground">
                  {formatEntityLabel(selectedDetails.entityType)}
                </dd>
              </div>
              <div className="py-2.5 flex items-baseline justify-between gap-4">
                <dt className="text-xs text-muted-foreground shrink-0">
                  Timestamp
                </dt>
                <dd className="text-right tabular-nums text-foreground">
                  {formatTimestamp(selectedDetails.createdAt)}
                </dd>
              </div>
              <div className="pt-3 space-y-1">
                <dt className="text-xs text-muted-foreground">Details</dt>
                <dd className="text-sm leading-relaxed text-foreground break-words">
                  {selectedDetails.details || '—'}
                </dd>
              </div>
            </dl>

            <div className="flex items-center justify-end pt-3 border-t border-border">
              <button
                type="button"
                onClick={handleCloseDetails}
                className="h-9 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </BaseModal>
    </div>
  );
}
