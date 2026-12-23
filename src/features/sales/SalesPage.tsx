import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Banknote,
  CheckCircle2,
  ChevronDown,
  Eye,
  Monitor,
  Receipt,
  RotateCcw,
  Search,
  ShoppingCart,
  Store,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import {
  KpiCard,
  KpiRowSkeleton,
  Skeleton,
  TablePagination,
  TableSkeleton,
  type TableSkeletonColumn,
} from '../../components/ui';
import {
  salesApi,
  type CashierShiftRow,
  type CashierShiftSummary,
  type SaleRow,
  type SalesPerformancePoint,
  type SalesPerformanceRange,
  type SalesSummary,
} from '../../config/api/sales.api';
import { usePermissions } from '../../hooks/usePermissions';
import { useTheme } from '../../hooks/useTheme';
import ProcessReturnModal from './components/ProcessReturnModal';
import SaleDetailsModal from './components/SaleDetailsModal';

type SalesTab = 'transactions' | 'cashier-logs';

const EMPTY_SALES_SUMMARY: SalesSummary = {
  totalRevenue: 0,
  totalTransactions: 0,
  totalProfit: 0,
  completedSales: 0,
  refundedSales: 0,
};

const EMPTY_SHIFT_SUMMARY: CashierShiftSummary = {
  totalStartingCash: 0,
  totalCashSales: 0,
  totalExpectedCash: 0,
};

const SALES_SKELETON_COLUMNS: TableSkeletonColumn[] = [
  { header: 'Invoice #', widthClass: 'w-24' },
  { header: 'Date', widthClass: 'w-24' },
  { header: 'Cashier', widthClass: 'w-28' },
  { header: 'Customer', widthClass: 'w-28' },
  { header: 'Items', align: 'right', widthClass: 'w-12' },
  { header: 'Payment', widthClass: 'w-20' },
  { header: 'Total', align: 'right', widthClass: 'w-24' },
  { header: 'Status', align: 'center', widthClass: 'w-20' },
  { header: 'Actions', align: 'right', widthClass: 'w-16' },
];

const SHIFTS_SKELETON_COLUMNS: TableSkeletonColumn[] = [
  { header: 'Cashier', widthClass: 'w-28' },
  { header: 'Starting Cash', align: 'right', widthClass: 'w-24' },
  { header: 'Cash Sales', align: 'right', widthClass: 'w-24' },
  { header: 'Total Expected', align: 'right', widthClass: 'w-24' },
  { header: 'Actual Count', align: 'right', widthClass: 'w-24' },
  { header: 'Shift Notes', widthClass: 'w-32' },
  { header: 'Shift Opened', widthClass: 'w-28' },
  { header: 'Shift Closed', widthClass: 'w-28' },
  { header: 'Status', align: 'center', widthClass: 'w-20' },
];

function formatCurrency(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatCompactPeso(value: number): string {
  if (value === 0) return '₱0';
  if (value >= 1_000_000) return `₱${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `₱${Math.round(value / 1_000)}k`;
  return `₱${value}`;
}

function formatDateTime(value: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatShortDate(value: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function SalesPage() {
  const navigate = useNavigate();
  const { can } = usePermissions();
  const canPos = can('pos');
  const canViewTransactions = can('sales', 'view-transactions');
  const canVoidRefund = can('sales', 'void-refund');
  const canViewCashierLogs = can('sales', 'cashier-logs');

  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [activeTab, setActiveTab] = useState<SalesTab>(
    canViewTransactions || !canViewCashierLogs ? 'transactions' : 'cashier-logs'
  );

  // Sales Transactions state
  const [salesSummary, setSalesSummary] =
    useState<SalesSummary>(EMPTY_SALES_SUMMARY);
  const [summaryLoaded, setSummaryLoaded] = useState(false);

  const [perfRange, setPerfRange] =
    useState<SalesPerformanceRange>('semiannual');
  const [perfData, setPerfData] = useState<SalesPerformancePoint[]>([]);
  const [perfLoading, setPerfLoading] = useState(true);

  const [sales, setSales] = useState<SaleRow[]>([]);
  const [salesLoading, setSalesLoading] = useState(true);
  const [salesTotal, setSalesTotal] = useState(0);
  const [salesPage, setSalesPage] = useState(1);
  const [salesPageSize, setSalesPageSize] = useState(10);
  const [salesSearch, setSalesSearch] = useState('');
  const [debouncedSalesSearch, setDebouncedSalesSearch] = useState('');
  const [salesStatus, setSalesStatus] = useState('ALL');
  const [salesDateFrom, setSalesDateFrom] = useState('');
  const [salesDateTo, setSalesDateTo] = useState('');
  const [appliedSalesDateFrom, setAppliedSalesDateFrom] = useState('');
  const [appliedSalesDateTo, setAppliedSalesDateTo] = useState('');
  const [viewingInvoiceId, setViewingInvoiceId] = useState<number | null>(null);
  const [returningInvoiceId, setReturningInvoiceId] = useState<number | null>(
    null
  );
  const [salesRefreshTick, setSalesRefreshTick] = useState(0);

  // Cashier Logs state
  const [shiftSummary, setShiftSummary] =
    useState<CashierShiftSummary>(EMPTY_SHIFT_SUMMARY);
  const [shiftSummaryLoaded, setShiftSummaryLoaded] = useState(false);
  const [shifts, setShifts] = useState<CashierShiftRow[]>([]);
  const [shiftsLoading, setShiftsLoading] = useState(false);
  const [shiftsTotal, setShiftsTotal] = useState(0);
  const [shiftsPage, setShiftsPage] = useState(1);
  const [shiftsPageSize, setShiftsPageSize] = useState(10);
  const [shiftStatus, setShiftStatus] = useState('ALL');
  const [shiftDateFrom, setShiftDateFrom] = useState('');
  const [shiftDateTo, setShiftDateTo] = useState('');
  const [appliedShiftDateFrom, setAppliedShiftDateFrom] = useState('');
  const [appliedShiftDateTo, setAppliedShiftDateTo] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSalesSearch(salesSearch.trim());
      setSalesPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [salesSearch]);

  // Load sales KPI summary
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await salesApi.getSummary();
        if (!cancelled && res.data) {
          setSalesSummary(res.data);
        }
      } catch {
        if (!cancelled) toast.error('Failed to load sales summary.');
      } finally {
        if (!cancelled) setSummaryLoaded(true);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [salesRefreshTick]);

  // Load sales performance chart
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await salesApi.getPerformance(perfRange);
        if (!cancelled && res.data) {
          setPerfData(res.data);
        }
      } catch {
        if (!cancelled) toast.error('Failed to load sales performance data.');
      } finally {
        if (!cancelled) setPerfLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [perfRange]);

  // Load paginated sales transactions
  useEffect(() => {
    if (activeTab !== 'transactions') return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await salesApi.listSales({
          page: salesPage,
          size: salesPageSize,
          status: salesStatus,
          fromDate: appliedSalesDateFrom || undefined,
          toDate: appliedSalesDateTo || undefined,
          search: debouncedSalesSearch || undefined,
        });
        if (!cancelled && res.data) {
          setSales(res.data.items);
          setSalesTotal(res.data.totalItems);
        }
      } catch {
        if (!cancelled) toast.error('Failed to load sales transactions.');
      } finally {
        if (!cancelled) setSalesLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    salesPage,
    salesPageSize,
    salesStatus,
    appliedSalesDateFrom,
    appliedSalesDateTo,
    debouncedSalesSearch,
    salesRefreshTick,
  ]);

  // Load cashier logs summary + shifts when tab active
  useEffect(() => {
    if (activeTab !== 'cashier-logs') return;
    let cancelled = false;
    const loadSummary = async () => {
      try {
        const res = await salesApi.getShiftSummary();
        if (!cancelled && res.data) {
          setShiftSummary(res.data);
        }
      } catch {
        if (!cancelled) toast.error('Failed to load cashier shift summary.');
      } finally {
        if (!cancelled) setShiftSummaryLoaded(true);
      }
    };
    void loadSummary();
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'cashier-logs') return;
    let cancelled = false;
    const loadShifts = async () => {
      try {
        const res = await salesApi.listShifts({
          page: shiftsPage,
          size: shiftsPageSize,
          status: shiftStatus,
          fromDate: appliedShiftDateFrom || undefined,
          toDate: appliedShiftDateTo || undefined,
        });
        if (!cancelled && res.data) {
          setShifts(res.data.items);
          setShiftsTotal(res.data.totalItems);
        }
      } catch {
        if (!cancelled) toast.error('Failed to load cashier shift records.');
      } finally {
        if (!cancelled) setShiftsLoading(false);
      }
    };
    void loadShifts();
    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    shiftsPage,
    shiftsPageSize,
    shiftStatus,
    appliedShiftDateFrom,
    appliedShiftDateTo,
  ]);

  const handleTabChange = (next: SalesTab) => {
    if (next === activeTab) return;
    if (next === 'transactions') setSalesLoading(true);
    if (next === 'cashier-logs') setShiftsLoading(true);
    setActiveTab(next);
  };

  const handlePerfRangeChange = (next: SalesPerformanceRange) => {
    if (next === perfRange) return;
    setPerfLoading(true);
    setPerfRange(next);
  };

  const handleSalesStatusChange = (next: string) => {
    if (next === salesStatus) return;
    setSalesLoading(true);
    setSalesStatus(next);
    setSalesPage(1);
  };

  const handleSalesStartDateChange = (nextFrom: string) => {
    setSalesDateFrom(nextFrom);
    if (nextFrom && salesDateTo) {
      setSalesLoading(true);
      setAppliedSalesDateFrom(nextFrom);
      setAppliedSalesDateTo(salesDateTo);
      setSalesPage(1);
    } else if (
      !nextFrom &&
      !salesDateTo &&
      (appliedSalesDateFrom || appliedSalesDateTo)
    ) {
      setSalesLoading(true);
      setAppliedSalesDateFrom('');
      setAppliedSalesDateTo('');
      setSalesPage(1);
    }
  };

  const handleSalesEndDateChange = (nextTo: string) => {
    setSalesDateTo(nextTo);
    if (salesDateFrom && nextTo) {
      setSalesLoading(true);
      setAppliedSalesDateFrom(salesDateFrom);
      setAppliedSalesDateTo(nextTo);
      setSalesPage(1);
    } else if (
      !salesDateFrom &&
      !nextTo &&
      (appliedSalesDateFrom || appliedSalesDateTo)
    ) {
      setSalesLoading(true);
      setAppliedSalesDateFrom('');
      setAppliedSalesDateTo('');
      setSalesPage(1);
    }
  };

  const resetSalesFilters = () => {
    setSalesLoading(true);
    setSalesSearch('');
    setDebouncedSalesSearch('');
    setSalesStatus('ALL');
    setSalesDateFrom('');
    setSalesDateTo('');
    setAppliedSalesDateFrom('');
    setAppliedSalesDateTo('');
    setSalesPage(1);
  };

  const handleShiftStartDateChange = (nextFrom: string) => {
    setShiftDateFrom(nextFrom);
    if (nextFrom && shiftDateTo) {
      setShiftsLoading(true);
      setAppliedShiftDateFrom(nextFrom);
      setAppliedShiftDateTo(shiftDateTo);
      setShiftsPage(1);
    } else if (
      !nextFrom &&
      !shiftDateTo &&
      (appliedShiftDateFrom || appliedShiftDateTo)
    ) {
      setShiftsLoading(true);
      setAppliedShiftDateFrom('');
      setAppliedShiftDateTo('');
      setShiftsPage(1);
    }
  };

  const handleShiftEndDateChange = (nextTo: string) => {
    setShiftDateTo(nextTo);
    if (shiftDateFrom && nextTo) {
      setShiftsLoading(true);
      setAppliedShiftDateFrom(shiftDateFrom);
      setAppliedShiftDateTo(nextTo);
      setShiftsPage(1);
    } else if (
      !shiftDateFrom &&
      !nextTo &&
      (appliedShiftDateFrom || appliedShiftDateTo)
    ) {
      setShiftsLoading(true);
      setAppliedShiftDateFrom('');
      setAppliedShiftDateTo('');
      setShiftsPage(1);
    }
  };

  const resetShiftFilters = () => {
    setShiftsLoading(true);
    setShiftStatus('ALL');
    setShiftDateFrom('');
    setShiftDateTo('');
    setAppliedShiftDateFrom('');
    setAppliedShiftDateTo('');
    setShiftsPage(1);
  };

  const renderStatusBadge = (status: string) => {
    const normalized = status.toLowerCase();
    if (normalized === 'completed' || normalized === 'closed') {
      return (
        <span className="inline-flex items-center rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-900/60 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          {status}
        </span>
      );
    }
    if (normalized === 'refunded' || normalized === 'open') {
      return (
        <span className="inline-flex items-center rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-900/60 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
          {status}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-full bg-red-50 dark:bg-red-950/50 border border-red-200/80 dark:border-red-900/60 px-2.5 py-0.5 text-xs font-medium text-red-700 dark:text-red-400">
        {status}
      </span>
    );
  };

  const hasSalesFilters =
    Boolean(debouncedSalesSearch) ||
    salesStatus !== 'ALL' ||
    Boolean(salesDateFrom) ||
    Boolean(salesDateTo);

  const hasShiftFilters =
    shiftStatus !== 'ALL' || Boolean(shiftDateFrom) || Boolean(shiftDateTo);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Sales Management
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track product sales, service revenue, and cashier drawer shifts
          </p>
        </div>

        {canPos && (
          <button
            type="button"
            onClick={() => navigate('/pos')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer shadow-xs self-start sm:self-auto"
          >
            <Monitor className="h-4 w-4" />
            <span>POS Terminal</span>
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b border-border flex items-center gap-6">
        {canViewTransactions && (
          <button
            type="button"
            onClick={() => handleTabChange('transactions')}
            className={`inline-flex items-center gap-2 pb-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
              activeTab === 'transactions'
                ? 'border-zinc-900 dark:border-zinc-100 text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Receipt className="h-3.5 w-3.5" />
            <span>Sales Transactions</span>
          </button>
        )}

        {canViewCashierLogs && (
          <button
            type="button"
            onClick={() => handleTabChange('cashier-logs')}
            className={`inline-flex items-center gap-2 pb-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
              activeTab === 'cashier-logs'
                ? 'border-zinc-900 dark:border-zinc-100 text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Wallet className="h-3.5 w-3.5" />
            <span>Cashier Logs</span>
          </button>
        )}
      </div>

      {activeTab === 'transactions' ? (
        <div className="space-y-6">
          {/* 5 KPI Cards */}
          {!summaryLoaded ? (
            <KpiRowSkeleton count={5} />
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
              <KpiCard
                label="Total Revenue"
                value={formatCurrency(salesSummary.totalRevenue)}
                subtitle="Gross sales collected"
                icon={<Banknote className="h-4 w-4" />}
              />
              <KpiCard
                label="Total Transactions"
                value={salesSummary.totalTransactions}
                subtitle="All recorded invoices"
                icon={<ShoppingCart className="h-4 w-4" />}
                active={salesStatus === 'ALL'}
                onClick={() => handleSalesStatusChange('ALL')}
              />
              <KpiCard
                label="Total Profit"
                value={formatCurrency(salesSummary.totalProfit)}
                subtitle="Product margin + store share"
                icon={<TrendingUp className="h-4 w-4" />}
                tone="success"
              />
              <KpiCard
                label="Completed Sales"
                value={salesSummary.completedSales}
                subtitle="Paid invoices"
                icon={<CheckCircle2 className="h-4 w-4" />}
                tone="success"
                active={salesStatus === 'Completed'}
                onClick={() =>
                  handleSalesStatusChange(
                    salesStatus === 'Completed' ? 'ALL' : 'Completed'
                  )
                }
              />
              <KpiCard
                label="Refunded Sales"
                value={salesSummary.refundedSales}
                subtitle="Returned invoices"
                icon={<RotateCcw className="h-4 w-4" />}
                tone={salesSummary.refundedSales > 0 ? 'warning' : 'default'}
                active={salesStatus === 'Refunded'}
                onClick={() =>
                  handleSalesStatusChange(
                    salesStatus === 'Refunded' ? 'ALL' : 'Refunded'
                  )
                }
              />
            </div>
          )}

          {/* Sales Performance Chart */}
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Sales Performance
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Revenue and transaction volume over time
                </p>
              </div>

              <div className="inline-flex flex-wrap items-center rounded-lg border border-border bg-zinc-50 dark:bg-zinc-900 p-0.5 self-start sm:self-auto">
                {(
                  [
                    { key: 'month', label: 'This Month' },
                    { key: 'semiannual', label: 'Semiannual' },
                    { key: 'annual', label: 'Annual' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => handlePerfRangeChange(opt.key)}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      perfRange === opt.key
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {perfLoading ? (
              <Skeleton className="h-64 w-full rounded-lg" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={perfData}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke={isDark ? '#27272a' : '#e4e4e7'}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{
                        fontSize: 11,
                        fill: isDark ? '#a1a1aa' : '#71717a',
                      }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="left"
                      tickFormatter={formatCompactPeso}
                      tick={{
                        fontSize: 11,
                        fill: isDark ? '#a1a1aa' : '#71717a',
                      }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      allowDecimals={false}
                      tick={{
                        fontSize: 11,
                        fill: isDark ? '#a1a1aa' : '#71717a',
                      }}
                      axisLine={false}
                      tickLine={false}
                      width={36}
                    />
                    <Tooltip
                      cursor={{
                        fill: isDark
                          ? 'rgba(255,255,255,0.04)'
                          : 'rgba(0,0,0,0.04)',
                      }}
                      contentStyle={{
                        backgroundColor: isDark ? '#18181b' : '#ffffff',
                        borderColor: isDark ? '#27272a' : '#e4e4e7',
                        borderRadius: '0.5rem',
                        fontSize: '12px',
                        color: isDark ? '#f4f4f5' : '#18181b',
                      }}
                      formatter={(value, name) => {
                        if (name === 'Revenue') {
                          return [formatCurrency(Number(value)), 'Revenue'];
                        }
                        return [Number(value), 'Transactions'];
                      }}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="revenue"
                      name="Revenue"
                      fill="#3b82f6"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={32}
                    />
                    <Bar
                      yAxisId="right"
                      dataKey="transactions"
                      name="Transactions"
                      fill="#ef4444"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={32}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="mt-3 flex items-center justify-center gap-6 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                Revenue
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
                Transactions
              </span>
            </div>
          </div>

          {/* Sales Transactions Table */}
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="p-4 border-b border-border flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center flex-1">
                <div className="relative w-full sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={salesSearch}
                    onChange={(e) => setSalesSearch(e.target.value)}
                    placeholder="Search invoice #..."
                    className="h-9 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 pl-9 pr-8 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
                  />
                  {salesSearch && (
                    <button
                      type="button"
                      onClick={() => setSalesSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                      aria-label="Clear search"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="relative w-full sm:w-40">
                  <select
                    value={salesStatus}
                    onChange={(e) => handleSalesStatusChange(e.target.value)}
                    className="h-9 w-full appearance-none rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors cursor-pointer"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="Completed">Completed</option>
                    <option value="Refunded">Refunded</option>
                    <option value="Voided">Voided</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor="sales-start-date"
                    className="text-xs font-medium text-muted-foreground whitespace-nowrap"
                  >
                    Start Date
                  </label>
                  <input
                    id="sales-start-date"
                    type="date"
                    value={salesDateFrom}
                    max={salesDateTo || undefined}
                    onChange={(e) => handleSalesStartDateChange(e.target.value)}
                    className="h-9 rounded-lg border border-border bg-white dark:bg-zinc-900 px-2.5 text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors cursor-pointer"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor="sales-end-date"
                    className="text-xs font-medium text-muted-foreground whitespace-nowrap"
                  >
                    End Date
                  </label>
                  <input
                    id="sales-end-date"
                    type="date"
                    value={salesDateTo}
                    min={salesDateFrom || undefined}
                    onChange={(e) => handleSalesEndDateChange(e.target.value)}
                    className="h-9 rounded-lg border border-border bg-white dark:bg-zinc-900 px-2.5 text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors cursor-pointer"
                  />
                </div>

                {hasSalesFilters && (
                  <button
                    type="button"
                    onClick={resetSalesFilters}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            {salesLoading ? (
              <TableSkeleton rows={6} columns={SALES_SKELETON_COLUMNS} />
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="divide-y divide-border md:hidden">
                  {sales.length === 0 ? (
                    <div className="py-14 px-4 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                        <Receipt className="h-8 w-8 opacity-40" />
                        <p className="text-sm font-medium text-foreground">
                          {hasSalesFilters
                            ? 'No matching sales found'
                            : 'No sales transactions yet'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {hasSalesFilters
                            ? 'Try adjusting your search, status, or date filter.'
                            : 'Completed POS transactions will appear here.'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    sales.map((sale) => (
                      <div key={sale.invoiceId} className="space-y-2.5 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold tabular-nums text-foreground">
                              {sale.invoiceCode}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground truncate">
                              {formatShortDate(sale.invoiceDate)} · {sale.cashierName}
                            </p>
                          </div>
                          {renderStatusBadge(sale.status)}
                        </div>

                        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span className="truncate">
                            {sale.customerName} · {sale.paymentMethod}
                          </span>
                          <span className="shrink-0 tabular-nums">
                            {sale.totalItems} {sale.totalItems === 1 ? 'item' : 'items'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60">
                          <span className="text-sm font-bold tabular-nums text-foreground">
                            {formatCurrency(sale.totalAmount)}
                          </span>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="View invoice details"
                              onClick={() => setViewingInvoiceId(sale.invoiceId)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            {canVoidRefund && sale.status === 'Completed' && (
                              <button
                                type="button"
                                title="Process product return"
                                onClick={() => setReturningInvoiceId(sale.invoiceId)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="py-3 px-4">Invoice #</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Cashier</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4 text-right">Items</th>
                      <th className="py-3 px-4">Payment</th>
                      <th className="py-3 px-4 text-right">Total</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>

                  {sales.length === 0 ? (
                    <tbody>
                      <tr>
                        <td colSpan={9} className="py-14 px-4 text-center">
                          <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                            <Receipt className="h-8 w-8 opacity-40" />
                            <p className="text-sm font-medium text-foreground">
                              {hasSalesFilters
                                ? 'No matching sales found'
                                : 'No sales transactions yet'}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {hasSalesFilters
                                ? 'Try adjusting your search, status, or date filter.'
                                : 'Completed POS transactions will appear here.'}
                            </p>
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  ) : (
                    <tbody className="divide-y divide-border text-sm">
                      {sales.map((sale) => (
                        <tr
                          key={sale.invoiceId}
                          className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 transition-colors"
                        >
                          <td className="py-3.5 px-4 font-semibold tabular-nums text-foreground">
                            {sale.invoiceCode}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                            {formatShortDate(sale.invoiceDate)}
                          </td>
                          <td className="py-3.5 px-4 text-foreground">
                            {sale.cashierName}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground">
                            {sale.customerName}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-foreground">
                            {sale.totalItems}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground">
                            {sale.paymentMethod}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-foreground">
                            {formatCurrency(sale.totalAmount)}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            {renderStatusBadge(sale.status)}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                title="View invoice details"
                                onClick={() =>
                                  setViewingInvoiceId(sale.invoiceId)
                                }
                                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                              {canVoidRefund && sale.status === 'Completed' && (
                                <button
                                  type="button"
                                  title="Process product return"
                                  onClick={() =>
                                    setReturningInvoiceId(sale.invoiceId)
                                  }
                                  className="p-1.5 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                                >
                                  <RotateCcw className="h-4 w-4" />
                                </button>
                              )}
                            </div>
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
              itemCount={salesTotal}
              currentPage={salesPage}
              itemsPerPage={salesPageSize}
              onPageChange={(p) => {
                setSalesLoading(true);
                setSalesPage(p);
              }}
              onItemsPerPageChange={(s) => {
                setSalesLoading(true);
                setSalesPageSize(s);
                setSalesPage(1);
              }}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 3 Cashier Logs KPI Cards */}
          {!shiftSummaryLoaded ? (
            <KpiRowSkeleton count={3} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <KpiCard
                label="Total Starting Cash"
                value={formatCurrency(shiftSummary.totalStartingCash)}
                subtitle="Opening drawer float"
                icon={<Wallet className="h-4 w-4" />}
              />
              <KpiCard
                label="Total Cash Sales"
                value={formatCurrency(shiftSummary.totalCashSales)}
                subtitle="Cash collected across shifts"
                icon={<Banknote className="h-4 w-4" />}
                tone="success"
              />
              <KpiCard
                label="Total Expected Cash"
                value={formatCurrency(shiftSummary.totalExpectedCash)}
                subtitle="Starting cash + cash sales"
                icon={<Store className="h-4 w-4" />}
              />
            </div>
          )}

          {/* Cashier Logs Table */}
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="p-4 border-b border-border flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Cashier Logs
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Full audit of cashier starting cash, cash collections, and
                  drawer totals
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor="shift-start-date"
                    className="text-xs font-medium text-muted-foreground whitespace-nowrap"
                  >
                    Start Date
                  </label>
                  <input
                    id="shift-start-date"
                    type="date"
                    value={shiftDateFrom}
                    max={shiftDateTo || undefined}
                    onChange={(e) => handleShiftStartDateChange(e.target.value)}
                    className="h-9 rounded-lg border border-border bg-white dark:bg-zinc-900 px-2.5 text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors cursor-pointer"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor="shift-end-date"
                    className="text-xs font-medium text-muted-foreground whitespace-nowrap"
                  >
                    End Date
                  </label>
                  <input
                    id="shift-end-date"
                    type="date"
                    value={shiftDateTo}
                    min={shiftDateFrom || undefined}
                    onChange={(e) => handleShiftEndDateChange(e.target.value)}
                    className="h-9 rounded-lg border border-border bg-white dark:bg-zinc-900 px-2.5 text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors cursor-pointer"
                  />
                </div>

                <div className="relative w-36">
                  <select
                    value={shiftStatus}
                    onChange={(e) => {
                      setShiftsLoading(true);
                      setShiftStatus(e.target.value);
                      setShiftsPage(1);
                    }}
                    className="h-9 w-full appearance-none rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors cursor-pointer"
                  >
                    <option value="ALL">All Records</option>
                    <option value="Open">Open</option>
                    <option value="Closed">Closed</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                </div>

                {hasShiftFilters && (
                  <button
                    type="button"
                    onClick={resetShiftFilters}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            {shiftsLoading ? (
              <TableSkeleton rows={5} columns={SHIFTS_SKELETON_COLUMNS} />
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="divide-y divide-border md:hidden">
                  {shifts.length === 0 ? (
                    <div className="py-14 px-4 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                        <Store className="h-8 w-8 opacity-40" />
                        <p className="text-sm font-medium text-foreground">
                          {hasShiftFilters
                            ? 'No matching shift records'
                            : 'No cash drawer shifts recorded yet'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {hasShiftFilters
                            ? 'Try adjusting your date range or status filter.'
                            : 'Cashier shifts opened in POS Terminal will appear here.'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    shifts.map((shift) => {
                      const diff =
                        shift.actualCount !== null
                          ? Math.round(
                              (Number(shift.actualCount) -
                                Number(shift.totalExpected)) *
                                100
                            ) / 100
                          : null;
                      return (
                        <div key={shift.shiftId} className="space-y-2.5 p-4">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-foreground">
                              {shift.cashierName}
                            </p>
                            {renderStatusBadge(shift.status)}
                          </div>

                          <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/30 p-3 text-xs">
                            <div>
                              <p className="text-muted-foreground">Starting Cash</p>
                              <p className="mt-0.5 font-medium tabular-nums text-foreground">
                                {formatCurrency(shift.startingCash)}
                              </p>
                            </div>
                            <div>
                              <p className="text-muted-foreground">Cash Sales</p>
                              <p className="mt-0.5 font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                                {formatCurrency(shift.cashSales)}
                              </p>
                            </div>
                            <div>
                              <p className="text-muted-foreground">Expected</p>
                              <p className="mt-0.5 font-semibold tabular-nums text-foreground">
                                {formatCurrency(shift.totalExpected)}
                              </p>
                            </div>
                            <div>
                              <p className="text-muted-foreground">Actual Count</p>
                              <p
                                className={`mt-0.5 font-semibold tabular-nums ${
                                  diff !== null && diff < 0
                                    ? 'text-red-600 dark:text-red-400'
                                    : diff !== null && diff > 0
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-foreground'
                                }`}
                              >
                                {shift.actualCount !== null
                                  ? formatCurrency(shift.actualCount)
                                  : '—'}
                              </p>
                            </div>
                          </div>

                          <div className="space-y-0.5 text-xs text-muted-foreground">
                            <p className="tabular-nums">
                              Opened: {formatDateTime(shift.openedAt)}
                            </p>
                            <p className="tabular-nums">
                              Closed: {formatDateTime(shift.closedAt)}
                            </p>
                            {shift.shiftNotes && (
                              <p className="pt-0.5 italic text-foreground/80">
                                {shift.shiftNotes}
                              </p>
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
                      <th className="py-3 px-4">Cashier</th>
                      <th className="py-3 px-4 text-right">Starting Cash</th>
                      <th className="py-3 px-4 text-right">Cash Sales</th>
                      <th className="py-3 px-4 text-right">Total Expected</th>
                      <th className="py-3 px-4 text-right">Actual Count</th>
                      <th className="py-3 px-4">Shift Notes</th>
                      <th className="py-3 px-4">Shift Opened</th>
                      <th className="py-3 px-4">Shift Closed</th>
                      <th className="py-3 px-4 text-center">Status</th>
                    </tr>
                  </thead>

                  {shifts.length === 0 ? (
                    <tbody>
                      <tr>
                        <td colSpan={9} className="py-14 px-4 text-center">
                          <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                            <Store className="h-8 w-8 opacity-40" />
                            <p className="text-sm font-medium text-foreground">
                              {hasShiftFilters
                                ? 'No matching shift records'
                                : 'No cash drawer shifts recorded yet'}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {hasShiftFilters
                                ? 'Try adjusting your date range or status filter.'
                                : 'Cashier shifts opened in POS Terminal will appear here.'}
                            </p>
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  ) : (
                    <tbody className="divide-y divide-border text-sm">
                      {shifts.map((shift) => (
                        <tr
                          key={shift.shiftId}
                          className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 transition-colors"
                        >
                          <td className="py-3.5 px-4 font-medium text-foreground">
                            {shift.cashierName}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-foreground">
                            {formatCurrency(shift.startingCash)}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-emerald-600 dark:text-emerald-400 font-medium">
                            {formatCurrency(shift.cashSales)}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-foreground">
                            {formatCurrency(shift.totalExpected)}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums">
                            {shift.actualCount !== null ? (
                              (() => {
                                const diff =
                                  Math.round(
                                    (Number(shift.actualCount) -
                                      Number(shift.totalExpected)) *
                                      100
                                  ) / 100;
                                return (
                                  <span
                                    className={
                                      diff < 0
                                        ? 'font-semibold text-red-600 dark:text-red-400'
                                        : diff > 0
                                          ? 'font-semibold text-amber-600 dark:text-amber-400'
                                          : 'text-foreground'
                                    }
                                  >
                                    {formatCurrency(shift.actualCount)}
                                  </span>
                                );
                              })()
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground max-w-[200px] truncate">
                            {shift.shiftNotes || '—'}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                            {formatDateTime(shift.openedAt)}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                            {formatDateTime(shift.closedAt)}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            {renderStatusBadge(shift.status)}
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
              itemCount={shiftsTotal}
              currentPage={shiftsPage}
              itemsPerPage={shiftsPageSize}
              onPageChange={(p) => {
                setShiftsLoading(true);
                setShiftsPage(p);
              }}
              onItemsPerPageChange={(s) => {
                setShiftsLoading(true);
                setShiftsPageSize(s);
                setShiftsPage(1);
              }}
            />
          </div>
        </div>
      )}

      {/* Invoice Details Modal */}
      <SaleDetailsModal
        invoiceId={viewingInvoiceId}
        onClose={() => setViewingInvoiceId(null)}
      />

      {/* Process Product Return Modal */}
      <ProcessReturnModal
        invoiceId={returningInvoiceId}
        onClose={() => setReturningInvoiceId(null)}
        onCompleted={() => {
          setSalesLoading(true);
          setSalesRefreshTick((t) => t + 1);
        }}
      />
    </div>
  );
}

export default SalesPage;
