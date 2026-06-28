import { apiClient } from './client';

export interface ReportsSummaryKpis {
  grossRevenue: number;
  completedInvoices: number;
  estimatedProfit: number;
  serviceRevenue: number;
  serviceJobsCount: number;
  inventoryRetailValue: number;
  activeProductsCount: number;
}

export interface ReportsDailyTrendPoint {
  label: string;
  revenue: number;
  transactions: number;
}

export interface ReportsBreakdownItem {
  label: string;
  amount: number;
  sharePct: number;
}

export interface ReportsPaymentBreakdownItem {
  method: string;
  amount: number;
  transactions: number;
  sharePct: number;
}

export interface ReportsRankedItem {
  name: string;
  subtitle: string;
  revenue: number;
  count: number;
}

export interface ReportsMechanicCommissionItem {
  mechanicName: string;
  jobs: number;
  grossFee: number;
  mechanicShare: number;
  storeShare: number;
  sharePct: number;
}

export interface ReportsStockHealth {
  totalProducts: number;
  normalCount: number;
  normalPct: number;
  lowCount: number;
  lowPct: number;
  outCount: number;
  outPct: number;
}

export interface ReportsSalesRow {
  invoice: string;
  date: string;
  cashier: string;
  payment: string;
  items: number;
  total: number;
  status: string;
}

export interface ReportsInventoryRow {
  product: string;
  category: string;
  onHand: string;
  reorder: number;
  status: string;
}

export interface ReportsProductCategoryRow {
  category: string;
  products: number;
  units: number;
  costValue: number;
  retailValue: number;
  marginPct: number;
}

export interface ReportsSupplierRow {
  supplier: string;
  orders: number;
  received: number;
  units: number;
  returns: number;
  fulfillmentPct: number;
}

export interface ReportsOrderReturnRow {
  code: string;
  type: string;
  party: string;
  date: string;
  qty: number;
  status: string;
}

export interface ReportsServiceMechanicRow {
  mechanic: string;
  jobs: number;
  topService: string;
  gross: number;
  mechanicShare: number;
  storeShare: number;
}

export interface ReportsCashierShiftRow {
  cashier: string;
  opened: string;
  starting: number;
  sales: number;
  expected: number;
  actual: number | null;
  status: string;
}

export interface ReportsOverviewResponse {
  fromDate: string | null;
  toDate: string | null;
  mechanicSharePercent: number;
  storeSharePercent: number;
  kpis: ReportsSummaryKpis;
  dailySalesTrend: ReportsDailyTrendPoint[];
  categoryRevenueShare: ReportsBreakdownItem[];
  paymentMethodBreakdown: ReportsPaymentBreakdownItem[];
  topSellingProducts: ReportsRankedItem[];
  mechanicCommissions: ReportsMechanicCommissionItem[];
  topRequestedServices: ReportsRankedItem[];
  stockHealth: ReportsStockHealth;
  tables: {
    sales: ReportsSalesRow[];
    inventory: ReportsInventoryRow[];
    productCategory: ReportsProductCategoryRow[];
    suppliers: ReportsSupplierRow[];
    ordersReturns: ReportsOrderReturnRow[];
    services: ReportsServiceMechanicRow[];
    cashierShifts: ReportsCashierShiftRow[];
  };
}

export const reportsApi = {
  getOverview: (fromDate?: string, toDate?: string) => {
    const query = new URLSearchParams();
    if (fromDate) query.set('fromDate', fromDate);
    if (toDate) query.set('toDate', toDate);
    const qs = query.toString();
    return apiClient.get<ReportsOverviewResponse>(
      `/reports/overview${qs ? `?${qs}` : ''}`
    );
  },
};
