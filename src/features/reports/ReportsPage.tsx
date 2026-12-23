import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Banknote,
  CircleHelp,
  FileSpreadsheet,
  FileText,
  Package,
  Search,
  TrendingUp,
  Wrench,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import {
  KpiCard,
  KpiRowSkeleton,
  Skeleton,
  TablePagination,
  TableSkeleton,
  type TableSkeletonColumn,
} from "../../components/ui";
import {
  reportsApi,
  type ReportsOverviewResponse,
} from "../../config/api/reports.api";
import { usePermissions } from "../../hooks/usePermissions";
import { useTheme } from "../../hooks/useTheme";
import { downloadReportsExcel } from "../../utils/reportExcel";
import { downloadReportsPdf } from "../../utils/reportPdf";

type ReportTabKey =
  | "sales"
  | "inventory"
  | "product_category"
  | "supplier"
  | "orders_returns"
  | "services"
  | "cashier_shifts";

const REPORT_TABS: { key: ReportTabKey; label: string }[] = [
  { key: "sales", label: "Sales Report" },
  { key: "inventory", label: "Inventory Report" },
  { key: "product_category", label: "Product & Category" },
  { key: "supplier", label: "Supplier Performance" },
  { key: "orders_returns", label: "Orders & Returns" },
  { key: "services", label: "Services & Mechanics" },
  { key: "cashier_shifts", label: "Cashier Shift Report" },
];

// Number of mechanics shown in the "Mechanic Commission Split" card before collapsing.
const MECHANIC_PREVIEW_COUNT = 4;

// Local-date helpers — build YYYY-MM-DD from local getters to avoid the UTC
// off-by-one that `toISOString()` introduces near midnight.
const pad2 = (value: number) => String(value).padStart(2, "0");
const toLocalIsoDate = (date: Date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

// Default Reports range: last 4 months up to today (local). Not all-time.
const DEFAULT_RANGE = (() => {
  const end = new Date();
  const start = new Date(end.getFullYear(), end.getMonth() - 4, end.getDate());
  return { start: toLocalIsoDate(start), end: toLocalIsoDate(end) };
})();

// "Reset" target: last 1 year (max window). Never falls back to the complete dataset.
const ONE_YEAR_RANGE = (() => {
  const end = new Date();
  const start = new Date(end.getFullYear() - 1, end.getMonth(), end.getDate());
  return { start: toLocalIsoDate(start), end: toLocalIsoDate(end) };
})();

const EMPTY_OVERVIEW: ReportsOverviewResponse = {
  fromDate: null,
  toDate: null,
  mechanicSharePercent: 60,
  storeSharePercent: 40,
  kpis: {
    grossRevenue: 0,
    completedInvoices: 0,
    estimatedProfit: 0,
    serviceRevenue: 0,
    serviceJobsCount: 0,
    inventoryRetailValue: 0,
    activeProductsCount: 0,
  },
  dailySalesTrend: [],
  categoryRevenueShare: [],
  paymentMethodBreakdown: [],
  topSellingProducts: [],
  mechanicCommissions: [],
  topRequestedServices: [],
  stockHealth: {
    totalProducts: 0,
    normalCount: 0,
    normalPct: 0,
    lowCount: 0,
    lowPct: 0,
    outCount: 0,
    outPct: 0,
  },
  tables: {
    sales: [],
    inventory: [],
    productCategory: [],
    suppliers: [],
    ordersReturns: [],
    services: [],
    cashierShifts: [],
  },
};

const REPORT_SKELETON_COLUMNS: TableSkeletonColumn[] = [
  { header: "Column 1", widthClass: "w-32" },
  { header: "Column 2", widthClass: "w-32" },
  { header: "Column 3", widthClass: "w-28" },
  { header: "Column 4", align: "right", widthClass: "w-24" },
  { header: "Column 5", align: "right", widthClass: "w-24" },
];

function formatCompactPeso(value: number): string {
  if (value === 0) return "₱0";
  if (value >= 1_000_000) return `₱${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `₱${Math.round(value / 1_000)}k`;
  return `₱${value}`;
}

function formatPeso(value: number | null | undefined): string {
  return `₱${Number(value ?? 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function renderStatusBadge(status: string) {
  const normalized = status.trim().toLowerCase();
  if (
    normalized === "completed" ||
    normalized === "approved" ||
    normalized === "received" ||
    normalized === "normal stock" ||
    normalized === "closed"
  ) {
    return (
      <span className="inline-flex items-center rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-400">
        {status}
      </span>
    );
  }
  if (
    normalized === "pending" ||
    normalized === "partial" ||
    normalized === "low stock" ||
    normalized === "refunded" ||
    normalized === "open"
  ) {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-400">
        {status}
      </span>
    );
  }
  if (
    normalized === "voided" ||
    normalized === "rejected" ||
    normalized === "cancelled" ||
    normalized === "out of stock" ||
    normalized === "short"
  ) {
    return (
      <span className="inline-flex items-center rounded-full border border-red-200/80 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-400">
        {status}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
      {status}
    </span>
  );
}

interface CardInsightContent {
  summary: string;
  takeaways: string[];
  actionTip: string;
}

function InsightCard({
  title,
  subtitle,
  insight,
  className = "",
  children,
}: {
  title: string;
  subtitle: string;
  insight: CardInsightContent;
  className?: string;
  children: ReactNode;
}) {
  const [showInsight, setShowInsight] = useState(false);

  return (
    <div
      className={`rounded-xl border border-border bg-card p-5 flex flex-col ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => setShowInsight((prev) => !prev)}
          title={showInsight ? "Back to chart view" : "View chart insight"}
          aria-label={
            showInsight
              ? `Back to ${title} chart view`
              : `View insight for ${title}`
          }
          aria-pressed={showInsight}
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
            showInsight
              ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          {showInsight ? (
            <X className="h-[18px] w-[18px]" />
          ) : (
            <CircleHelp className="h-[18px] w-[18px]" />
          )}
        </button>
      </div>

      {showInsight ? (
        <div className="mt-4 flex flex-1 flex-col justify-between space-y-4 border-t border-border pt-4">
          <div className="space-y-3.5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                Overview
              </p>
              <p className="text-sm leading-relaxed text-foreground">
                {insight.summary}
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                Key Takeaways
              </p>
              <ul className="space-y-1 text-sm text-foreground list-disc pl-4">
                {insight.takeaways.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="border-t border-border pt-3">
            <p className="text-xs leading-relaxed text-muted-foreground">
              <span className="font-medium text-foreground">Tip:</span>{" "}
              {insight.actionTip}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex-1">{children}</div>
      )}
    </div>
  );
}

interface TableColumnDef {
  key: string;
  label: string;
  align?: "left" | "right" | "center";
}

export default function ReportsPage() {
  const { can } = usePermissions();
  const canExportReports = can("reports", "export-reports");
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [overview, setOverview] =
    useState<ReportsOverviewResponse>(EMPTY_OVERVIEW);
  const [loading, setLoading] = useState(true);

  // Global Date Range (deferred filter: applies once both Start & End Date are set).
  // Seeds to the default (last 4 months) on first load; clearing them does NOT
  // re-apply the default because that value only lives in these initializers.
  const [startDate, setStartDate] = useState(DEFAULT_RANGE.start);
  const [endDate, setEndDate] = useState(DEFAULT_RANGE.end);
  const [appliedStartDate, setAppliedStartDate] = useState(DEFAULT_RANGE.start);
  const [appliedEndDate, setAppliedEndDate] = useState(DEFAULT_RANGE.end);

  // Bottom table tab + search + pagination
  const [activeTableTab, setActiveTableTab] = useState<ReportTabKey>("sales");
  const [tableSearch, setTableSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Mechanic Commission Split card: collapsed to preview count by default.
  const [showAllMechanics, setShowAllMechanics] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadReports = async () => {
      try {
        const res = await reportsApi.getOverview(
          appliedStartDate || undefined,
          appliedEndDate || undefined,
        );
        if (!cancelled && res.data) {
          setOverview(res.data);
        }
      } catch {
        if (!cancelled) {
          toast.error("Failed to load reports data.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    void loadReports();
    return () => {
      cancelled = true;
    };
  }, [appliedStartDate, appliedEndDate]);

  const handleStartDateChange = (nextFrom: string) => {
    setStartDate(nextFrom);
    if (nextFrom && endDate) {
      setLoading(true);
      setAppliedStartDate(nextFrom);
      setAppliedEndDate(endDate);
      setCurrentPage(1);
    } else if (!nextFrom && !endDate && (appliedStartDate || appliedEndDate)) {
      setLoading(true);
      setAppliedStartDate("");
      setAppliedEndDate("");
      setCurrentPage(1);
    }
  };

  const handleEndDateChange = (nextTo: string) => {
    setEndDate(nextTo);
    if (startDate && nextTo) {
      setLoading(true);
      setAppliedStartDate(startDate);
      setAppliedEndDate(nextTo);
      setCurrentPage(1);
    } else if (!startDate && !nextTo && (appliedStartDate || appliedEndDate)) {
      setLoading(true);
      setAppliedStartDate("");
      setAppliedEndDate("");
      setCurrentPage(1);
    }
  };

  const resetDateRange = () => {
    // Reset falls back to the last 1 year (max window), never the complete dataset.
    setStartDate(ONE_YEAR_RANGE.start);
    setEndDate(ONE_YEAR_RANGE.end);
    if (
      appliedStartDate !== ONE_YEAR_RANGE.start ||
      appliedEndDate !== ONE_YEAR_RANGE.end
    ) {
      setLoading(true);
      setAppliedStartDate(ONE_YEAR_RANGE.start);
      setAppliedEndDate(ONE_YEAR_RANGE.end);
      setCurrentPage(1);
    }
  };

  // Build active bottom table columns & rows from live backend data
  const activeTable = useMemo<{
    columns: TableColumnDef[];
    rows: Record<string, string | number>[];
  }>(() => {
    switch (activeTableTab) {
      case "sales":
        return {
          columns: [
            { key: "invoice", label: "Invoice #" },
            { key: "date", label: "Date" },
            { key: "cashier", label: "Cashier" },
            { key: "payment", label: "Payment" },
            { key: "items", label: "Items", align: "right" },
            { key: "total", label: "Total", align: "right" },
            { key: "status", label: "Status", align: "center" },
          ],
          rows: overview.tables.sales.map((r) => ({
            invoice: r.invoice,
            date: r.date,
            cashier: r.cashier,
            payment: r.payment,
            items: r.items,
            total: formatPeso(r.total),
            status: r.status,
          })),
        };
      case "inventory":
        return {
          columns: [
            { key: "product", label: "Product Name" },
            { key: "category", label: "Category" },
            { key: "onHand", label: "On Hand", align: "right" },
            { key: "reorder", label: "Reorder Level", align: "right" },
            { key: "status", label: "Stock Status", align: "center" },
          ],
          rows: overview.tables.inventory.map((r) => ({
            product: r.product,
            category: r.category,
            onHand: r.onHand,
            reorder: r.reorder,
            status: r.status,
          })),
        };
      case "product_category":
        return {
          columns: [
            { key: "category", label: "Category" },
            { key: "products", label: "Products", align: "right" },
            { key: "units", label: "Total Units", align: "right" },
            { key: "costValue", label: "Cost Value", align: "right" },
            { key: "retailValue", label: "Retail Value", align: "right" },
            { key: "margin", label: "Est. Margin", align: "right" },
          ],
          rows: overview.tables.productCategory.map((r) => ({
            category: r.category,
            products: r.products,
            units: r.units,
            costValue: formatPeso(r.costValue),
            retailValue: formatPeso(r.retailValue),
            margin: `${r.marginPct.toFixed(1)}%`,
          })),
        };
      case "supplier":
        return {
          columns: [
            { key: "supplier", label: "Supplier Name" },
            { key: "orders", label: "Total Orders", align: "right" },
            { key: "received", label: "Received", align: "right" },
            { key: "units", label: "Units Delivered", align: "right" },
            { key: "returns", label: "Returns", align: "right" },
            { key: "fulfillment", label: "Fulfillment", align: "right" },
          ],
          rows: overview.tables.suppliers.map((r) => ({
            supplier: r.supplier,
            orders: r.orders,
            received: r.received,
            units: r.units,
            returns: r.returns,
            fulfillment: `${r.fulfillmentPct.toFixed(1)}%`,
          })),
        };
      case "orders_returns":
        return {
          columns: [
            { key: "code", label: "Reference #" },
            { key: "type", label: "Record Type" },
            { key: "party", label: "Supplier / Invoice" },
            { key: "date", label: "Date" },
            { key: "qty", label: "Items", align: "right" },
            { key: "status", label: "Status", align: "center" },
          ],
          rows: overview.tables.ordersReturns.map((r) => ({
            code: r.code,
            type: r.type,
            party: r.party,
            date: r.date,
            qty: r.qty,
            status: r.status,
          })),
        };
      case "services":
        return {
          columns: [
            { key: "mechanic", label: "Mechanic" },
            { key: "jobs", label: "Jobs Completed", align: "right" },
            { key: "topService", label: "Most Performed" },
            { key: "gross", label: "Total Service Fee", align: "right" },
            {
              key: "mechanicShare",
              label: `Mechanic Share (${overview.mechanicSharePercent}%)`,
              align: "right",
            },
            {
              key: "storeShare",
              label: `Store Share (${overview.storeSharePercent}%)`,
              align: "right",
            },
          ],
          rows: overview.tables.services.map((r) => ({
            mechanic: r.mechanic,
            jobs: r.jobs,
            topService: r.topService,
            gross: formatPeso(r.gross),
            mechanicShare: formatPeso(r.mechanicShare),
            storeShare: formatPeso(r.storeShare),
          })),
        };
      case "cashier_shifts":
        return {
          columns: [
            { key: "cashier", label: "Cashier" },
            { key: "opened", label: "Shift Date" },
            { key: "starting", label: "Starting Cash", align: "right" },
            { key: "sales", label: "Cash Sales", align: "right" },
            { key: "expected", label: "Expected", align: "right" },
            { key: "actual", label: "Actual Count", align: "right" },
            { key: "status", label: "Status", align: "center" },
          ],
          rows: overview.tables.cashierShifts.map((r) => ({
            cashier: r.cashier,
            opened: r.opened,
            starting: formatPeso(r.starting),
            sales: formatPeso(r.sales),
            expected: formatPeso(r.expected),
            actual: r.actual !== null ? formatPeso(r.actual) : "—",
            status: r.status,
          })),
        };
    }
  }, [activeTableTab, overview]);

  const filteredRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return activeTable.rows;
    return activeTable.rows.filter((row) =>
      Object.values(row).some((val) =>
        String(val ?? "")
          .toLowerCase()
          .includes(q),
      ),
    );
  }, [activeTable.rows, tableSearch]);

  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredRows.slice(start, start + itemsPerPage);
  }, [filteredRows, currentPage, itemsPerPage]);

  // Dynamic live takeaways for each card's Chart Insight panel
  const salesInsight = useMemo<CardInsightContent>(() => {
    const points = overview.dailySalesTrend;
    if (points.length === 0) {
      return {
        summary:
          "Tracks daily completed gross revenue (blue bars) alongside invoice volume (red bars) for the selected period.",
        takeaways: ["No completed sales recorded in the selected date range."],
        actionTip:
          "Complete POS transactions or expand the date range to inspect daily performance.",
      };
    }
    const peak = points.reduce((best, cur) =>
      cur.revenue > best.revenue ? cur : best,
    );
    const avgRev =
      points.reduce((sum, p) => sum + Number(p.revenue || 0), 0) /
      points.length;
    return {
      summary:
        "Tracks daily completed gross revenue (blue bars) alongside invoice volume (red bars), excluding voided and refunded sales.",
      takeaways: [
        `Peak sales day was ${peak.label} with ${formatPeso(peak.revenue)} across ${peak.transactions} ${peak.transactions === 1 ? "transaction" : "transactions"}.`,
        `Average daily revenue across ${points.length} active ${points.length === 1 ? "day" : "days"} is ${formatPeso(avgRev)}.`,
      ],
      actionTip:
        "Use peak and slow days to plan mechanic staffing, cashier shifts, and restock timing.",
    };
  }, [overview.dailySalesTrend]);

  const categoryInsight = useMemo<CardInsightContent>(() => {
    const cats = overview.categoryRevenueShare;
    if (cats.length === 0) {
      return {
        summary:
          "Shows how much each motorcycle parts category contributes to completed product sales.",
        takeaways: ["No product category sales recorded in this period yet."],
        actionTip:
          "Once products are sold via POS, category share will highlight your strongest segments.",
      };
    }
    const top = cats[0];
    return {
      summary:
        "Shows how much each motorcycle parts category contributes to completed product sales during the selected period.",
      takeaways: [
        `${top.label} leads category revenue at ${top.sharePct.toFixed(1)}% (${formatPeso(top.amount)}).`,
        `${cats.length} active ${cats.length === 1 ? "category" : "categories"} generated product sales in this period.`,
      ],
      actionTip:
        "Prioritize purchase orders and shelf stock for top-contributing categories so fast movers stay available.",
    };
  }, [overview.categoryRevenueShare]);

  const paymentInsight = useMemo<CardInsightContent>(() => {
    const list = overview.paymentMethodBreakdown;
    if (list.length === 0) {
      return {
        summary:
          "Breaks down completed collections by payment tender (Cash, GCash, and Maya) for drawer and e-wallet reconciliation.",
        takeaways: [
          "No completed payment collections recorded in this period.",
        ],
        actionTip:
          "Cross-check Cash totals against Cashier Shift logs and digital payments against e-wallet statements.",
      };
    }
    const top = list[0];
    return {
      summary:
        "Breaks down completed collections by payment tender (Cash, GCash, and Maya) for drawer and e-wallet reconciliation.",
      takeaways: [
        `${top.method} is the leading tender at ${top.sharePct.toFixed(1)}% (${formatPeso(top.amount)} across ${top.transactions} ${top.transactions === 1 ? "transaction" : "transactions"}).`,
        `${list.length} payment ${list.length === 1 ? "method was" : "methods were"} used across completed invoices.`,
      ],
      actionTip:
        "Cross-check Cash totals against Cashier Shift logs and digital payments against e-wallet statements.",
    };
  }, [overview.paymentMethodBreakdown]);

  const topProductsInsight = useMemo<CardInsightContent>(() => {
    const items = overview.topSellingProducts;
    if (items.length === 0) {
      return {
        summary:
          "Ranks your highest-grossing products and services based on completed POS sales.",
        takeaways: ["No product or service sales recorded in this period yet."],
        actionTip:
          "Keep higher reorder levels on top-selling items once sales data builds up.",
      };
    }
    const top = items[0];
    return {
      summary:
        "Ranks your highest-grossing products and services based on completed POS sales.",
      takeaways: [
        `${top.name} ranks #1 with ${formatPeso(top.revenue)} (${top.subtitle}).`,
        `Showing top ${items.length} revenue-generating ${items.length === 1 ? "item" : "items"} for the selected period.`,
      ],
      actionTip:
        "Maintain healthy reorder thresholds on top-selling products and pair them with workshop services at POS.",
    };
  }, [overview.topSellingProducts]);

  const mechanicInsight = useMemo<CardInsightContent>(() => {
    const mechs = overview.mechanicCommissions;
    const totalMechShare = mechs.reduce(
      (sum, m) => sum + Number(m.mechanicShare || 0),
      0,
    );
    const totalStoreShare = mechs.reduce(
      (sum, m) => sum + Number(m.storeShare || 0),
      0,
    );
    const top = mechs[0];
    return {
      summary: `Summarizes service fees per active mechanic and splits labor revenue into Mechanic Commission (${overview.mechanicSharePercent}%) and Store Share (${overview.storeSharePercent}%). Deleted and archived mechanics are excluded.`,
      takeaways:
        mechs.length === 0
          ? ["No active mechanics found."]
          : [
              top && top.jobs > 0
                ? `${top.mechanicName} leads with ${top.jobs} ${top.jobs === 1 ? "job" : "jobs"} (${formatPeso(top.grossFee)}).`
                : "No completed service jobs assigned to active mechanics in this period yet.",
              `Total payable mechanic commission: ${formatPeso(totalMechShare)}; net store share: ${formatPeso(totalStoreShare)}.`,
            ],
      actionTip:
        "Use this breakdown as the basis for weekly or bi-monthly mechanic commission payouts.",
    };
  }, [
    overview.mechanicCommissions,
    overview.mechanicSharePercent,
    overview.storeSharePercent,
  ]);

  const topServicesInsight = useMemo<CardInsightContent>(() => {
    const list = overview.topRequestedServices;
    if (list.length === 0) {
      return {
        summary:
          "Lists the most frequently performed workshop services to highlight customer demand.",
        takeaways: [
          "No completed service tickets recorded in this period yet.",
        ],
        actionTip:
          "Keep consumable parts tied to frequent services well stocked.",
      };
    }
    const top = list[0];
    return {
      summary:
        "Lists the most frequently performed workshop services to highlight customer demand.",
      takeaways: [
        `${top.name} is the most requested service with ${top.subtitle} (${formatPeso(top.revenue)}).`,
        `${list.length} distinct workshop ${list.length === 1 ? "service was" : "services were"} performed in this period.`,
      ],
      actionTip:
        "Keep consumable parts tied to your top services (oil, brake pads, filters) consistently in stock.",
    };
  }, [overview.topRequestedServices]);

  const stockHealthInsight = useMemo<CardInsightContent>(() => {
    const sh = overview.stockHealth;
    const attentionCount = sh.lowCount + sh.outCount;
    return {
      summary:
        "Monitors stock health across all active, non-archived, and non-deleted products by comparing on-hand quantity against each product’s reorder threshold.",
      takeaways: [
        `${sh.normalPct.toFixed(1)}% of active products (${sh.normalCount} of ${sh.totalProducts}) are at healthy stock levels.`,
        `${attentionCount} ${attentionCount === 1 ? "product needs" : "products need"} attention: ${sh.lowCount} Low Stock and ${sh.outCount} Out of Stock.`,
      ],
      actionTip:
        "Check the Inventory Report tab below or create purchase orders in Orders & Return for low and out-of-stock items.",
    };
  }, [overview.stockHealth]);

  const handleGlobalExport = () => {
    const periodLabel =
      appliedStartDate && appliedEndDate
        ? `${appliedStartDate} to ${appliedEndDate}`
        : "All Time";
    try {
      downloadReportsPdf(overview, periodLabel);
      toast.success("PDF report downloaded.");
    } catch {
      toast.error("Failed to generate the PDF report.");
    }
  };

  const handleExcelExport = async () => {
    const periodLabel =
      appliedStartDate && appliedEndDate
        ? `${appliedStartDate} to ${appliedEndDate}`
        : "All Time";
    try {
      await downloadReportsExcel(overview, periodLabel);
      toast.success("Excel report downloaded.");
    } catch {
      toast.error("Failed to generate the Excel report.");
    }
  };

  const stockHealthItems = [
    {
      label: "Normal Stock",
      valueText: `${overview.stockHealth.normalCount} products (${overview.stockHealth.normalPct.toFixed(1)}%)`,
      pct: overview.stockHealth.normalPct,
      subLeft: "Healthy stock level",
      barColor: "bg-emerald-500",
    },
    {
      label: "Low Stock",
      valueText: `${overview.stockHealth.lowCount} products (${overview.stockHealth.lowPct.toFixed(1)}%)`,
      pct: overview.stockHealth.lowPct,
      subLeft: "At or below reorder level",
      barColor: "bg-amber-500",
    },
    {
      label: "Out of Stock",
      valueText: `${overview.stockHealth.outCount} products (${overview.stockHealth.outPct.toFixed(1)}%)`,
      pct: overview.stockHealth.outPct,
      subLeft: "Needs immediate restock",
      barColor: "bg-red-500",
    },
  ];

  // Mechanic Commission Split: list is sorted by revenue desc (backend);
  // collapse to MECHANIC_PREVIEW_COUNT until the user expands it.
  const visibleMechanics = showAllMechanics
    ? overview.mechanicCommissions
    : overview.mechanicCommissions.slice(0, MECHANIC_PREVIEW_COUNT);

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Page Header */}
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Reports
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Operational overview, sales performance, service commissions, and
          inventory health
        </p>
      </header>

      {/* Global Date Filter + Global Export Actions */}
      <section className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Global Start Date & End Date */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="reports-start-date"
                className="text-xs font-medium text-muted-foreground whitespace-nowrap"
              >
                Start Date
              </label>
              <input
                id="reports-start-date"
                type="date"
                value={startDate}
                max={endDate || undefined}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="h-9 rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="reports-end-date"
                className="text-xs font-medium text-muted-foreground whitespace-nowrap"
              >
                End Date
              </label>
              <input
                id="reports-end-date"
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => handleEndDateChange(e.target.value)}
                className="h-9 rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors cursor-pointer"
              />
            </div>

            {(startDate || endDate) && (
              <button
                type="button"
                onClick={resetDateRange}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Right: Global Export Buttons (PDF and Excel) */}
          {canExportReports && (
            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 lg:border-t-0 lg:pt-0">
              <button
                type="button"
                onClick={handleGlobalExport}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white dark:bg-zinc-900 px-3.5 text-xs font-medium text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <FileText className="h-4 w-4 text-red-600 dark:text-red-400" />
                <span>Export PDF</span>
              </button>
              <button
                type="button"
                onClick={handleExcelExport}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white dark:bg-zinc-900 px-3.5 text-xs font-medium text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Export Excel</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Global KPI Summary Row */}
      {loading ? (
        <KpiRowSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <KpiCard
            label="Gross Revenue"
            value={formatPeso(overview.kpis.grossRevenue)}
            subtitle={`${overview.kpis.completedInvoices} completed ${overview.kpis.completedInvoices === 1 ? "invoice" : "invoices"}`}
            icon={<Banknote className="h-4 w-4" />}
          />
          <KpiCard
            label="Estimated Profit"
            value={formatPeso(overview.kpis.estimatedProfit)}
            subtitle="Product margin and store share"
            icon={<TrendingUp className="h-4 w-4" />}
          />
          <KpiCard
            label="Service Revenue"
            value={formatPeso(overview.kpis.serviceRevenue)}
            subtitle={`${overview.kpis.serviceJobsCount} completed repair ${overview.kpis.serviceJobsCount === 1 ? "job" : "jobs"}`}
            icon={<Wrench className="h-4 w-4" />}
          />
          <KpiCard
            label="Inventory Retail Value"
            value={formatPeso(overview.kpis.inventoryRetailValue)}
            subtitle={`${overview.kpis.activeProductsCount} active ${overview.kpis.activeProductsCount === 1 ? "product" : "products"} on hand`}
            icon={<Package className="h-4 w-4" />}
          />
        </div>
      )}

      {/* Unified Chart Insights Section (live data + per-card CircleHelp toggle) */}
      <section className="space-y-5">
        {/* Row 1: Daily Revenue & Transaction Volume + Category Revenue Share */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <InsightCard
            className="xl:col-span-8"
            title="Daily Revenue & Transaction Volume"
            subtitle={
              appliedStartDate && appliedEndDate
                ? `Completed sales vs. invoice count · ${appliedStartDate} to ${appliedEndDate}`
                : "Completed sales vs. invoice count across all dates"
            }
            insight={salesInsight}
          >
            {loading ? (
              <Skeleton className="h-64 w-full rounded-lg" />
            ) : overview.dailySalesTrend.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                No completed sales data for this period.
              </div>
            ) : (
              <>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={overview.dailySalesTrend}
                      margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke={isDark ? "#27272a" : "#e4e4e7"}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{
                          fontSize: 12,
                          fill: isDark ? "#a1a1aa" : "#71717a",
                        }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        yAxisId="left"
                        tickFormatter={formatCompactPeso}
                        tick={{
                          fontSize: 12,
                          fill: isDark ? "#a1a1aa" : "#71717a",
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
                          fontSize: 12,
                          fill: isDark ? "#a1a1aa" : "#71717a",
                        }}
                        axisLine={false}
                        tickLine={false}
                        width={36}
                      />
                      <Tooltip
                        cursor={{
                          fill: isDark
                            ? "rgba(255,255,255,0.04)"
                            : "rgba(0,0,0,0.04)",
                        }}
                        contentStyle={{
                          backgroundColor: isDark ? "#18181b" : "#ffffff",
                          borderColor: isDark ? "#27272a" : "#e4e4e7",
                          borderRadius: "0.5rem",
                          fontSize: "12px",
                          color: isDark ? "#f4f4f5" : "#18181b",
                        }}
                        formatter={(value, name) => {
                          if (name === "Revenue") {
                            return [formatPeso(Number(value)), "Revenue"];
                          }
                          return [Number(value), "Transactions"];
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
              </>
            )}
          </InsightCard>

          <InsightCard
            className="xl:col-span-4"
            title="Category Revenue Share"
            subtitle="Sales distribution across active categories"
            insight={categoryInsight}
          >
            {loading ? (
              <div className="space-y-4">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : overview.categoryRevenueShare.length === 0 ? (
              <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
                No category sales data yet.
              </div>
            ) : (
              <div className="space-y-4">
                {overview.categoryRevenueShare.map((item) => (
                  <div key={item.label} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate text-foreground">
                        {item.label}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {formatPeso(item.amount)} ({item.sharePct.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-blue-500"
                        style={{ width: `${item.sharePct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </InsightCard>
        </div>

        {/* Row 2: Payment Method Breakdown + Top Selling Products */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <InsightCard
            className="xl:col-span-5"
            title="Payment Method Breakdown"
            subtitle="Collections across Cash, GCash, and Maya"
            insight={paymentInsight}
          >
            {loading ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : overview.paymentMethodBreakdown.length === 0 ? (
              <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                No payment collections recorded yet.
              </div>
            ) : (
              <div className="space-y-4">
                {overview.paymentMethodBreakdown.map((item) => (
                  <div key={item.method} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="text-foreground">{item.method}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {formatPeso(item.amount)} ({item.sharePct.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-blue-500"
                        style={{ width: `${item.sharePct}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {item.transactions}{" "}
                      {item.transactions === 1 ? "transaction" : "transactions"}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </InsightCard>

          <InsightCard
            className="xl:col-span-7"
            title="Top Selling Products"
            subtitle="Highest-grossing products and services in this period"
            insight={topProductsInsight}
          >
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : overview.topSellingProducts.length === 0 ? (
              <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                No product sales recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {overview.topSellingProducts.map((item, index) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-foreground">
                        <span className="mr-2 text-muted-foreground tabular-nums">
                          {index + 1}.
                        </span>
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {item.subtitle}
                      </p>
                    </div>
                    <span className="shrink-0 tabular-nums text-foreground">
                      {formatPeso(item.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </InsightCard>
        </div>

        {/* Row 3: Mechanic Commission Split + Top Requested Services + Stock Health */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <InsightCard
            className="xl:col-span-4"
            title="Mechanic Commission Split"
            subtitle={
              showAllMechanics
                ? `All ${overview.mechanicCommissions.length} mechanics by completed service revenue · ${overview.mechanicSharePercent}% / ${overview.storeSharePercent}% split`
                : `Top ${Math.min(MECHANIC_PREVIEW_COUNT, overview.mechanicCommissions.length)} mechanics by completed service revenue · ${overview.mechanicSharePercent}% / ${overview.storeSharePercent}% split`
            }
            insight={mechanicInsight}
          >
            {loading ? (
              <div className="space-y-4">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : overview.mechanicCommissions.length === 0 ? (
              <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                No active mechanics recorded.
              </div>
            ) : (
              <div className="space-y-4">
                {visibleMechanics.map((mech) => (
                  <div key={mech.mechanicName} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate text-foreground">
                        {mech.mechanicName} ({mech.jobs}{" "}
                        {mech.jobs === 1 ? "job" : "jobs"})
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {formatPeso(mech.grossFee)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-blue-500"
                        style={{ width: `${mech.sharePct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                      <span>Mechanic: {formatPeso(mech.mechanicShare)}</span>
                      <span>Store: {formatPeso(mech.storeShare)}</span>
                    </div>
                  </div>
                ))}
                {overview.mechanicCommissions.length >
                  MECHANIC_PREVIEW_COUNT && (
                  <button
                    type="button"
                    onClick={() => setShowAllMechanics((prev) => !prev)}
                    className="w-full rounded-lg border border-border bg-white dark:bg-zinc-900 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    {showAllMechanics
                      ? "See less"
                      : `See more (${overview.mechanicCommissions.length - MECHANIC_PREVIEW_COUNT} more)`}
                  </button>
                )}
              </div>
            )}
          </InsightCard>

          <InsightCard
            className="xl:col-span-4"
            title="Top Requested Services"
            subtitle="Most frequent workshop services performed in this period"
            insight={topServicesInsight}
          >
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : overview.topRequestedServices.length === 0 ? (
              <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                No service jobs recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {overview.topRequestedServices.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-foreground">{item.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {item.subtitle}
                      </p>
                    </div>
                    <span className="shrink-0 tabular-nums text-foreground">
                      {formatPeso(item.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </InsightCard>

          <InsightCard
            className="xl:col-span-4"
            title="Stock Health Breakdown"
            subtitle="Distribution of active products by stock status"
            insight={stockHealthInsight}
          >
            {loading ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (
              <div className="space-y-4">
                {stockHealthItems.map((item) => (
                  <div key={item.label} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate text-foreground">
                        {item.label}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {item.valueText}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div
                        className={`h-full rounded-full ${item.barColor}`}
                        style={{ width: `${item.pct}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {item.subLeft}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </InsightCard>
        </div>
      </section>

      {/* Bottom Section: Detailed Records Table (All Operational Modules via Tabs) */}
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        {/* Table Module Tabs: Select dropdown on mobile, tab bar on tablet/desktop */}
        <div className="border-b border-border bg-card p-3 sm:hidden">
          <label htmlFor="report-tab-select" className="sr-only">
            Select report table
          </label>
          <select
            id="report-tab-select"
            value={activeTableTab}
            onChange={(e) => {
              setActiveTableTab(e.target.value as ReportTabKey);
              setTableSearch("");
              setCurrentPage(1);
            }}
            className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none focus:border-zinc-400 dark:focus:border-zinc-600 cursor-pointer"
          >
            {REPORT_TABS.map((tab) => (
              <option key={tab.key} value={tab.key}>
                {tab.label}
              </option>
            ))}
          </select>
        </div>

        <div
          role="tablist"
          aria-label="Report data tables"
          className="hidden sm:flex overflow-x-auto border-b border-border bg-card"
        >
          {REPORT_TABS.map((tab) => {
            const isSelected = activeTableTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setActiveTableTab(tab.key);
                  setTableSearch("");
                  setCurrentPage(1);
                }}
                className={`inline-flex h-12 shrink-0 items-center border-b-2 px-4 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? "border-b-zinc-900 text-foreground dark:border-b-zinc-100"
                    : "border-b-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Table Toolbar */}
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => {
                setTableSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search records..."
              className="h-9 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 pl-9 pr-8 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
            />
            {tableSearch && (
              <button
                type="button"
                onClick={() => {
                  setTableSearch("");
                  setCurrentPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {!loading && (
            <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
              {filteredRows.length}{" "}
              {filteredRows.length === 1 ? "record" : "records"}
            </span>
          )}
        </div>

        {loading ? (
          <TableSkeleton rows={6} columns={REPORT_SKELETON_COLUMNS} />
        ) : filteredRows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <FileText className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-foreground">
              {tableSearch.trim()
                ? "No matching records found"
                : "No records available"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {tableSearch.trim()
                ? "Try adjusting your search query."
                : "Records for this section will appear here once available."}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card List (dynamic for all 7 report tabs) */}
            <div className="divide-y divide-border md:hidden">
              {paginatedRows.map((row, idx) => {
                const primaryCol = activeTable.columns[0];
                const statusCol = activeTable.columns.find((c) => c.key === "status");
                const detailCols = activeTable.columns.filter(
                  (c) => c.key !== primaryCol?.key && c.key !== "status"
                );
                const statusValue = statusCol ? String(row[statusCol.key] ?? "") : "";
                return (
                  <div key={idx} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 text-sm font-semibold text-foreground tabular-nums break-words">
                        {primaryCol ? String(row[primaryCol.key] ?? "—") : "—"}
                      </p>
                      {statusCol && statusValue && statusValue !== "—" && (
                        <span className="shrink-0">{renderStatusBadge(statusValue)}</span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg bg-muted/30 p-3 text-xs">
                      {detailCols.map((col) => (
                        <div key={col.key} className="min-w-0">
                          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground truncate">
                            {col.label}
                          </p>
                          <p className="mt-0.5 font-medium tabular-nums text-foreground truncate">
                            {String(row[col.key] ?? "—")}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-zinc-50/70 dark:bg-zinc-900/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {activeTable.columns.map((col) => (
                      <th
                        key={col.key}
                        className={`py-3 px-4 whitespace-nowrap ${
                          col.align === "right"
                            ? "text-right"
                            : col.align === "center"
                              ? "text-center"
                              : "text-left"
                        }`}
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-sm">
                  {paginatedRows.map((row, idx) => (
                    <tr
                      key={idx}
                      className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 transition-colors"
                    >
                      {activeTable.columns.map((col) => {
                        const rawValue = String(row[col.key] ?? "—");
                        return (
                          <td
                            key={col.key}
                            className={`py-3.5 px-4 whitespace-nowrap font-normal text-foreground tabular-nums ${
                              col.align === "right"
                                ? "text-right"
                                : col.align === "center"
                                  ? "text-center"
                                  : "text-left"
                            }`}
                          >
                            {col.key === "status" && rawValue !== "—"
                              ? renderStatusBadge(rawValue)
                              : rawValue}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <TablePagination
              itemCount={filteredRows.length}
              currentPage={currentPage}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={(nextSize) => {
                setItemsPerPage(nextSize);
                setCurrentPage(1);
              }}
              pageSizeOptions={[5, 10, 25]}
            />
          </>
        )}
      </section>
    </div>
  );
}
