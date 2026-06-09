import {
  AlertTriangle,
  Archive,
  BarChart3,
  FileText,
  History,
  LayoutDashboard,
  Package,
  PackageSearch,
  ShoppingCart,
  TrendingUp,
  Truck,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

export interface NavigationItem {
  name: string;
  path: string;
  icon: LucideIcon;
  dividerBefore?: boolean;
  submenu?: NavigationItem[];
}

export const SIDEBAR_NAVIGATION: NavigationItem[] = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Sales', path: '/sales', icon: ShoppingCart },
  { name: 'Services', path: '/mechanics', icon: Wrench },
  { name: 'Inventory', path: '/inventory', icon: Package },
  { name: 'Products (Master List)', path: '/products', icon: PackageSearch },
  { name: 'Suppliers', path: '/suppliers', icon: Truck, dividerBefore: true },
  { name: 'Orders and Return', path: '/orders', icon: FileText },
  { name: 'Forecasting', path: '/forecasting', icon: TrendingUp },
  {
    name: 'Stock Prediction',
    path: '/stock-prediction',
    icon: AlertTriangle,
  },
  { name: 'Reports', path: '/reports', icon: BarChart3, dividerBefore: true },
  { name: 'Archive', path: '/archive', icon: Archive },
  { name: 'Users & Roles', path: '/users', icon: Users, dividerBefore: true },
  { name: 'Audit Log', path: '/audit-log', icon: History },
];
