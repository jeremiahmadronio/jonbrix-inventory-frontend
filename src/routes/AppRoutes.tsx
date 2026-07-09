import { Navigate, Route, Routes } from 'react-router-dom';
import ArchivePage from '../features/archive/ArchivePage';
import AuditLogPage from '../features/audit-log/AuditLogPage';
import ForceChangePasswordPage from '../features/auth/ForceChangePasswordPage';
import LoginPage from '../features/auth/LoginPage';
import DashboardPage from '../features/dashboard/DashboardPage';
import ForecastingPage from '../features/forecasting/ForecastingPage';
import StockPredictionPage from '../features/forecasting/StockPredictionPage';
import InventoryPage from '../features/inventory/InventoryPage';
import MechanicsPage from '../features/mechanics/MechanicsPage';
import NotificationsPage from '../features/notifications/NotificationsPage';
import OrdersPage from '../features/orders/OrdersPage';
import PosTerminalPage from '../features/pos/PosTerminalPage';
import ProductsPage from '../features/products/ProductsPage';
import ProfilePage from '../features/profile/ProfilePage';
import ReportsPage from '../features/reports/ReportsPage';
import SalesPage from '../features/sales/SalesPage';
import SettingsPage from '../features/settings/SettingsPage';
import SuppliersPage from '../features/suppliers/SuppliersPage';
import UserManagementPage from '../features/users/UserManagementPage';
import { useAuth } from '../hooks/useAuth';
import MainLayout from '../layouts/MainLayout';
import { getDefaultLandingRoute } from '../utils/permissions';
import { ProtectedRoute } from './ProtectedRoute';

function DefaultRedirect() {
  const { user } = useAuth();
  return <Navigate to={getDefaultLandingRoute(user)} replace />;
}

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
          <ProtectedRoute requiredModule="pos">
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
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute requiredModule="dashboard">
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/sales"
          element={
            <ProtectedRoute requiredModule="sales">
              <SalesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/mechanics"
          element={
            <ProtectedRoute requiredModule="services">
              <MechanicsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/inventory"
          element={
            <ProtectedRoute requiredModule="inventory">
              <InventoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/products"
          element={
            <ProtectedRoute requiredModule="products">
              <ProductsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/suppliers"
          element={
            <ProtectedRoute requiredModule="suppliers">
              <SuppliersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute requiredModule="orders">
              <OrdersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/forecasting"
          element={
            <ProtectedRoute
              requiredModule="forecasting"
              requiredAction="view-forecasting"
            >
              <ForecastingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/stock-prediction"
          element={
            <ProtectedRoute
              requiredModule="forecasting"
              requiredAction="view-stock-prediction"
            >
              <StockPredictionPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reports"
          element={
            <ProtectedRoute requiredModule="reports">
              <ReportsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/archive"
          element={
            <ProtectedRoute requiredModule="archive">
              <ArchivePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/users"
          element={
            <ProtectedRoute requiredModule="users">
              <UserManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/audit-log"
          element={
            <ProtectedRoute requiredModule="audit-log">
              <AuditLogPage />
            </ProtectedRoute>
          }
        />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route
          path="/settings"
          element={
            <ProtectedRoute requireRootAdmin>
              <SettingsPage />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<DefaultRedirect />} />
    </Routes>
  );
}

export default AppRoutes;
