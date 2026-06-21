import { apiClient } from './client';

export interface DailySalesPoint {
  label: string;
  revenue: number;
  transactions: number;
}

export interface StockAlertItem {
  inventoryId: number;
  productName: string;
  sku: string;
  categoryName: string;
  quantity: number;
  reorderLevel: number;
  status: 'Out of Stock' | 'Low Stock' | string;
}

export interface RecentActivityItem {
  logId: number;
  action: string;
  entityType: string;
  details: string;
  actorName: string;
  createdAt: string;
}

export interface DashboardOverview {
  todaySalesRevenue: number;
  todayTransactions: number;
  totalRevenue: number;
  totalProducts: number;
  lowStockCount: number;
  outOfStockCount: number;
  pendingOrdersCount: number;
  activeMechanicsCount: number;
  dateRangeLabel: string;
  last15DaysSales: DailySalesPoint[];
  stockAlerts: StockAlertItem[];
  recentActivities: RecentActivityItem[];
}

export const dashboardApi = {
  getOverview: () => apiClient.get<DashboardOverview>('/dashboard/overview'),
};
