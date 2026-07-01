import { Navigate, Route, Routes } from 'react-router-dom';
import { PagePlaceholder } from '../components/ui';
import ArchivePage from '../features/archive/ArchivePage';
import AuditLogPage from '../features/audit-log/AuditLogPage';
import ForceChangePasswordPage from '../features/auth/ForceChangePasswordPage';
import LoginPage from '../features/auth/LoginPage';
import DashboardPage from '../features/dashboard/DashboardPage';
import InventoryPage from '../features/inventory/InventoryPage';
import MechanicsPage from '../features/mechanics/MechanicsPage';
import OrdersPage from '../features/orders/OrdersPage';
import PosTerminalPage from '../features/pos/PosTerminalPage';
import ProductsPage from '../features/products/ProductsPage';
import ReportsPage from '../features/reports/ReportsPage';
import SalesPage from '../features/sales/SalesPage';
import SuppliersPage from '../features/suppliers/SuppliersPage';
import UserManagementPage from '../features/users/UserManagementPage';
import MainLayout from '../layouts/MainLayout';
import { ProtectedRoute } from './ProtectedRoute';

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/change-password"
        element={
          <ProtectedRoute>
            <ForceChangePasswordPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/pos"
        element={
          <ProtectedRoute>
            <PosTerminalPage />
          </ProtectedRoute>
        }
      />

      <Route
        element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/sales" element={<SalesPage />} />
        <Route path="/mechanics" element={<MechanicsPage />} />
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/suppliers" element={<SuppliersPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route
          path="/forecasting"
          element={<PagePlaceholder title="Forecasting" />}
        />
        <Route
          path="/stock-prediction"
          element={<PagePlaceholder title="Stock Prediction" />}
        />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/archive" element={<ArchivePage />} />
        <Route path="/users" element={<UserManagementPage />} />
        <Route path="/audit-log" element={<AuditLogPage />} />
        <Route path="/profile" element={<PagePlaceholder title="Profile" />} />
        <Route
          path="/notifications"
          element={<PagePlaceholder title="Notifications" />}
        />
        <Route
          path="/settings"
          element={<PagePlaceholder title="Settings" />}
        />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default AppRoutes;
