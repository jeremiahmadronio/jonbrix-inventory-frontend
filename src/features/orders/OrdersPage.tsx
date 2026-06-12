import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  RotateCcw,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  DateRangePicker,
  KpiCard,
  KpiRowSkeleton,
  TablePagination,
  TableSkeleton,
  type TableSkeletonColumn,
} from '../../components/ui';
import {
  orderApi,
  type CustomerReturnRow,
  type OrdersKpiSummary,
  type PurchaseOrderRow,
  type SupplierReturnRow,
} from '../../config/api/order.api';
import {
  supplierApi,
  type SupplierItem,
} from '../../config/api/supplier.api';
import { cn } from '../../utils/cn';

type OrdersTab = 'ORDER_LIST' | 'SUPPLIER_RETURNS' | 'CUSTOMER_RETURNS';

const EMPTY_SUMMARY: OrdersKpiSummary = {
  totalOrders: 0,
  pendingOrders: 0,
  receivedOrders: 0,
  supplierReturns: 0,
  customerReturns: 0,
};

const ORDER_STATUS_OPTIONS = [
  'Pending',
  'Partial',
  'Received',
  'Voided',
  'Cancelled',
];
const RETURN_STATUS_OPTIONS = ['Pending', 'Approved', 'Rejected'];

const ORDER_SKELETON_COLUMNS: TableSkeletonColumn[] = [
  { header: 'Order ID', widthClass: 'w-24' },
  { header: 'Supplier', widthClass: 'w-40' },
  { header: 'Created Date', widthClass: 'w-24' },
  { header: 'Expected Delivery', widthClass: 'w-24' },
  { header: 'Total Items', align: 'center', widthClass: 'w-12' },
  { header: 'Status', align: 'center', widthClass: 'w-20' },
];

const SUPPLIER_RETURN_SKELETON_COLUMNS: TableSkeletonColumn[] = [
  { header: 'Return ID', widthClass: 'w-24' },
  { header: 'Supplier', widthClass: 'w-40' },
  { header: 'Created Date', widthClass: 'w-24' },
  { header: 'Total Items', align: 'center', widthClass: 'w-12' },
  { header: 'Reason', widthClass: 'w-44' },
  { header: 'Status', align: 'center', widthClass: 'w-20' },
];

const CUSTOMER_RETURN_SKELETON_COLUMNS: TableSkeletonColumn[] = [
  { header: 'RMA Number', widthClass: 'w-28' },
  { header: 'Invoice', widthClass: 'w-24' },
  { header: 'Return Date', widthClass: 'w-24' },
  { header: 'Type', widthClass: 'w-24' },
  { header: 'Total Items', align: 'center', widthClass: 'w-12' },
  { header: 'Refund Amount', align: 'right', widthClass: 'w-20' },
  { header: 'Status', align: 'center', widthClass: 'w-20' },
];

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatPeso(amount: number | null | undefined): string {
  if (amount == null) return '₱0.00';
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getStatusBadgeClass(status: string): string {
  const lower = status.toLowerCase();
  if (lower === 'received' || lower === 'approved') {
    return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400';
  }
  if (lower === 'pending' || lower === 'partial') {
    return 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400';
  }
  if (lower === 'rejected' || lower === 'voided' || lower === 'cancelled') {
    return 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400';
  }
  return 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400';
}

export function OrdersPage() {
  const [activeTab, setActiveTab] = useState<OrdersTab>('ORDER_LIST');
  const [summary, setSummary] = useState<OrdersKpiSummary>(EMPTY_SUMMARY);
  const [summaryLoaded, setSummaryLoaded] = useState(false);
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);

  const [orders, setOrders] = useState<PurchaseOrderRow[]>([]);
  const [supplierReturns, setSupplierReturns] = useState<SupplierReturnRow[]>(
    []
  );
  const [customerReturns, setCustomerReturns] = useState<CustomerReturnRow[]>(
    []
  );
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    let cancelled = false;
    orderApi
      .getSummary()
      .then((res) => {
        if (!cancelled && res.data) {
          setSummary(res.data);
        }
      })
      .catch(() => {
        // Keep defaults on error; table fetch reports connectivity error
      })
      .finally(() => {
        if (!cancelled) {
          setSummaryLoaded(true);
        }
      });

    supplierApi
      .getOptions()
      .then((res) => {
        if (!cancelled) {
          setSuppliers(res.data ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSuppliers([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const params = {
      page: currentPage,
      size: itemsPerPage,
      status: statusFilter,
      supplierId: supplierFilter ? Number(supplierFilter) : null,
      fromDate: dateFrom || undefined,
      toDate: dateTo || undefined,
      search: debouncedSearch,
    };

    const request =
      activeTab === 'ORDER_LIST'
        ? orderApi.getOrders(params).then((res) => {
            if (!cancelled && res.data) {
              setOrders(res.data.items ?? []);
              setTotalItems(res.data.totalItems ?? 0);
            }
          })
        : activeTab === 'SUPPLIER_RETURNS'
          ? orderApi.getSupplierReturns(params).then((res) => {
              if (!cancelled && res.data) {
                setSupplierReturns(res.data.items ?? []);
                setTotalItems(res.data.totalItems ?? 0);
              }
            })
          : orderApi.getCustomerReturns(params).then((res) => {
              if (!cancelled && res.data) {
                setCustomerReturns(res.data.items ?? []);
                setTotalItems(res.data.totalItems ?? 0);
              }
            });

    request
      .catch((err) => {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : 'Failed to load records.'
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
  }, [
    activeTab,
    currentPage,
    itemsPerPage,
    statusFilter,
    supplierFilter,
    dateFrom,
    dateTo,
    debouncedSearch,
  ]);

  const switchTab = (nextTab: OrdersTab, nextStatus = 'ALL') => {
    if (nextTab === activeTab && nextStatus === statusFilter) return;
    setLoading(true);
    setActiveTab(nextTab);
    setStatusFilter(nextStatus);
    setCurrentPage(1);
    if (nextTab === 'CUSTOMER_RETURNS') {
      setSupplierFilter('');
    }
  };

  const handleStatusChange = (next: string) => {
    if (next === statusFilter) return;
    setLoading(true);
    setStatusFilter(next);
    setCurrentPage(1);
  };

  const handleSupplierChange = (next: string) => {
    if (next === supplierFilter) return;
    setLoading(true);
    setSupplierFilter(next);
    setCurrentPage(1);
  };

  const handleDateChange = (from: string, to: string) => {
    setLoading(true);
    setDateFrom(from);
    setDateTo(to);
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

  const statusOptions =
    activeTab === 'ORDER_LIST' ? ORDER_STATUS_OPTIONS : RETURN_STATUS_OPTIONS;
  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    statusFilter !== 'ALL' ||
    Boolean(supplierFilter) ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const activeRowCount =
    activeTab === 'ORDER_LIST'
      ? orders.length
      : activeTab === 'SUPPLIER_RETURNS'
        ? supplierReturns.length
        : customerReturns.length;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Orders and Return
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Track and manage supplier purchase orders and return records
        </p>
      </div>

      {/* KPI Summary Cards */}
      {!summaryLoaded ? (
        <KpiRowSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <KpiCard
            label="Total Orders"
            value={summary.totalOrders}
            subtitle="Supplier purchase orders"
            icon={<ClipboardList className="h-4 w-4" />}
            active={activeTab === 'ORDER_LIST' && statusFilter === 'ALL'}
            onClick={() => switchTab('ORDER_LIST', 'ALL')}
          />
          <KpiCard
            label="Pending Orders"
            value={summary.pendingOrders}
            subtitle="Awaiting delivery"
            icon={<Clock className="h-4 w-4" />}
            tone={summary.pendingOrders > 0 ? 'warning' : 'default'}
            active={activeTab === 'ORDER_LIST' && statusFilter === 'Pending'}
            onClick={() =>
              switchTab(
                'ORDER_LIST',
                activeTab === 'ORDER_LIST' && statusFilter === 'Pending'
                  ? 'ALL'
                  : 'Pending'
              )
            }
          />
          <KpiCard
            label="Received Orders"
            value={summary.receivedOrders}
            subtitle="Completed deliveries"
            icon={<CheckCircle2 className="h-4 w-4" />}
            tone="success"
            active={activeTab === 'ORDER_LIST' && statusFilter === 'Received'}
            onClick={() =>
              switchTab(
                'ORDER_LIST',
                activeTab === 'ORDER_LIST' && statusFilter === 'Received'
                  ? 'ALL'
                  : 'Received'
              )
            }
          />
          <KpiCard
            label="Customer Returns"
            value={summary.customerReturns}
            subtitle="RMA return requests"
            icon={<RotateCcw className="h-4 w-4" />}
            active={activeTab === 'CUSTOMER_RETURNS'}
            onClick={() => switchTab('CUSTOMER_RETURNS', 'ALL')}
          />
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="border-b border-border flex items-center gap-6 overflow-x-auto">
        {(
          [
            { id: 'ORDER_LIST', label: 'Order List', count: summary.totalOrders },
            {
              id: 'SUPPLIER_RETURNS',
              label: 'Supplier Returns',
              count: summary.supplierReturns,
            },
            {
              id: 'CUSTOMER_RETURNS',
              label: 'Customer Returns',
              count: summary.customerReturns,
            },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={cn(
                'relative pb-3 text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer',
                isActive
                  ? 'text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <span>{tab.label}</span>
              <span className="ml-1.5 tabular-nums text-muted-foreground font-medium">
                ({tab.count})
              </span>
              {isActive && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-foreground rounded-full" />
              )}
            </button>
          );
        })}
      </div>

      {/* Table Card */}
      <section className="rounded-xl border border-border bg-card overflow-hidden">
        {/* Filters Toolbar */}
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between border-b border-border px-5 py-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder={
                  activeTab === 'ORDER_LIST'
                    ? 'Search order ID, supplier...'
                    : activeTab === 'SUPPLIER_RETURNS'
                      ? 'Search supplier, status...'
                      : 'Search RMA number, type...'
                }
                className="h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600"
              />
            </div>

            <div className="relative w-full sm:w-40">
              <select
                value={statusFilter}
                onChange={(e) => handleStatusChange(e.target.value)}
                aria-label="Filter by status"
                className="h-9 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-xs font-medium text-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                {statusOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            </div>

            {activeTab !== 'CUSTOMER_RETURNS' && (
              <div className="relative w-full sm:w-48">
                <select
                  value={supplierFilter}
                  onChange={(e) => handleSupplierChange(e.target.value)}
                  aria-label="Filter by supplier"
                  className="h-9 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-xs font-medium text-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 cursor-pointer"
                >
                  <option value="">All Suppliers</option>
                  {suppliers.map((sup) => (
                    <option key={sup.supplierId} value={sup.supplierId}>
                      {sup.supplierName}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <DateRangePicker
              dateFrom={dateFrom}
              dateTo={dateTo}
              onDateChange={handleDateChange}
              placeholder="Select date range"
            />
            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              {totalItems} {totalItems === 1 ? 'record' : 'records'}
            </p>
          </div>
        </div>

        {loading ? (
          <TableSkeleton
            columns={
              activeTab === 'ORDER_LIST'
                ? ORDER_SKELETON_COLUMNS
                : activeTab === 'SUPPLIER_RETURNS'
                  ? SUPPLIER_RETURN_SKELETON_COLUMNS
                  : CUSTOMER_RETURN_SKELETON_COLUMNS
            }
            rows={5}
          />
        ) : activeRowCount === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground mb-3">
              <ClipboardList className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-foreground">
              {hasActiveFilters
                ? 'No matching records found'
                : activeTab === 'ORDER_LIST'
                  ? 'No purchase orders yet'
                  : activeTab === 'SUPPLIER_RETURNS'
                    ? 'No supplier returns yet'
                    : 'No customer returns yet'}
            </p>
            <p className="mt-1 text-xs text-muted-foreground max-w-sm">
              {hasActiveFilters
                ? 'Try adjusting your search query, status, supplier, or date range filter.'
                : 'Records will appear here once created.'}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              {activeTab === 'ORDER_LIST' && (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/30 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="px-5 py-3">Order ID</th>
                      <th className="px-5 py-3">Supplier</th>
                      <th className="px-5 py-3">Created Date</th>
                      <th className="px-5 py-3">Expected Delivery</th>
                      <th className="px-5 py-3 text-center">Total Items</th>
                      <th className="px-5 py-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70 text-sm">
                    {orders.map((order) => (
                      <tr
                        key={order.orderId}
                        className="hover:bg-muted/30 transition-colors"
                      >
                        <td className="px-5 py-3.5 text-sm font-medium text-foreground tabular-nums whitespace-nowrap">
                          {order.orderCode}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-foreground">
                          {order.supplierName}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-muted-foreground whitespace-nowrap">
                          {formatDate(order.createdAt)}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-muted-foreground whitespace-nowrap">
                          {formatDate(order.expectedDelivery)}
                        </td>
                        <td className="px-5 py-3.5 text-center text-sm font-medium text-foreground tabular-nums whitespace-nowrap">
                          {order.totalItems}
                        </td>
                        <td className="px-5 py-3.5 text-center whitespace-nowrap">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
                              getStatusBadgeClass(order.status)
                            )}
                          >
                            {order.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {activeTab === 'SUPPLIER_RETURNS' && (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/30 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="px-5 py-3">Return ID</th>
                      <th className="px-5 py-3">Supplier</th>
                      <th className="px-5 py-3">Created Date</th>
                      <th className="px-5 py-3 text-center">Total Items</th>
                      <th className="px-5 py-3">Reason</th>
                      <th className="px-5 py-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70 text-sm">
                    {supplierReturns.map((sr) => (
                      <tr
                        key={sr.returnId}
                        className="hover:bg-muted/30 transition-colors"
                      >
                        <td className="px-5 py-3.5 text-sm font-medium text-foreground tabular-nums whitespace-nowrap">
                          {sr.returnCode}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-foreground">
                          {sr.supplierName}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-muted-foreground whitespace-nowrap">
                          {formatDate(sr.createdAt)}
                        </td>
                        <td className="px-5 py-3.5 text-center text-sm font-medium text-foreground tabular-nums whitespace-nowrap">
                          {sr.totalItems}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-muted-foreground max-w-[260px] truncate">
                          {sr.reason || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-center whitespace-nowrap">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
                              getStatusBadgeClass(sr.status)
                            )}
                          >
                            {sr.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {activeTab === 'CUSTOMER_RETURNS' && (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/30 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="px-5 py-3">RMA Number</th>
                      <th className="px-5 py-3">Invoice</th>
                      <th className="px-5 py-3">Return Date</th>
                      <th className="px-5 py-3">Type</th>
                      <th className="px-5 py-3 text-center">Total Items</th>
                      <th className="px-5 py-3 text-right">Refund Amount</th>
                      <th className="px-5 py-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70 text-sm">
                    {customerReturns.map((cr) => (
                      <tr
                        key={cr.returnId}
                        className="hover:bg-muted/30 transition-colors"
                      >
                        <td className="px-5 py-3.5 text-sm font-medium text-foreground tabular-nums whitespace-nowrap">
                          {cr.rmaNumber}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-muted-foreground tabular-nums whitespace-nowrap">
                          {cr.invoiceNumber}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-muted-foreground whitespace-nowrap">
                          {formatDate(cr.returnDate)}
                        </td>
                        <td className="px-5 py-3.5 text-sm text-foreground">
                          {cr.returnType}
                        </td>
                        <td className="px-5 py-3.5 text-center text-sm font-medium text-foreground tabular-nums whitespace-nowrap">
                          {cr.totalItems}
                        </td>
                        <td className="px-5 py-3.5 text-right text-sm font-medium text-foreground tabular-nums whitespace-nowrap">
                          {formatPeso(cr.refundAmount)}
                        </td>
                        <td className="px-5 py-3.5 text-center whitespace-nowrap">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
                              getStatusBadgeClass(cr.status)
                            )}
                          >
                            {cr.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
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
    </div>
  );
}

export default OrdersPage;
