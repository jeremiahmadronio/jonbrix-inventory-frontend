# JONBRIX Inventory Frontend

**JONBRIX Parts & Accessories** — a web-based inventory, point-of-sale (POS), service commission, and predictive analytics system for a motorcycle parts and repair shop.

This is the React + TypeScript single-page application (SPA) built to be **fully responsive** across desktop, tablet, and mobile devices, with adaptive tables/cards, a collapsible sidebar drawer, and dark/light mode support.

> **Backend Repository:** [https://github.com/jeremiahmadronio/jonbrix-inventory-backend](https://github.com/jeremiahmadronio/jonbrix-inventory-backend)

> **Live Demo:** [https://jonbrix-inventory-demoapp.vercel.app/login](https://jonbrix-inventory-demoapp.vercel.app/login)

## Overview

JONBRIX replaces manual stock ledgers, handwritten receipts, and spreadsheet tracking with one centralized, role-aware operations platform. This repository is the frontend SPA and connects to the Spring Boot REST API and Python Prophet forecasting service in the backend repository.

It provides:

1. **Point-of-Sale (POS) Terminal** — fast checkout for motorcycle parts and repair services, cashier shift open/close drawer tracking, hold/resume orders, 3% tax computation, Cash/GCash/PayMaya payments, mechanic assignment, and printable receipts.
2. **Inventory, Purchasing & Operations Workspace** — real-time stock monitoring, purchase orders, supplier/customer returns, master product catalog, service catalog, mechanic payouts, analytics, forecasting, and RBAC administration.
3. **Responsive UI/UX** — optimized for desktop monitors, tablets, and mobile phones with mobile card views, responsive modals, drawer navigation, and theme switching (`light` / `dark` / `system`).

## Features

- **Fully Responsive Design:** Adaptive desktop tables and mobile card layouts, collapsible sidebar drawer, responsive modals, and light/dark mode powered by Tailwind CSS v4.
- **Role-Based Access Control (RBAC):** Dynamic route and action guards (`ProtectedRoute`, `usePermissions`) for Root Admin, custom roles, and module-level permissions.
- **Authentication & Security:** JWT login, forced first-login password change, idle session timeout, email OTP forgot-password flow, and admin-only TOTP 2FA support.
- **POS Terminal & Cashier Logs:** Start/close shift cash drawer reconciliation with variance tracking, quick-add starting cash presets, default shift notes, mixed product + service carts, and receipt preview.
- **Inventory & Catalog Management:** Master product list with SKU and supplier links, categories/specific categories, Excel template import/export, stock adjustment history, bulk adjust/restock, and low/out-of-stock alerts.
- **Orders & Returns:** Purchase order creation with unit conversion, receive/void/replacement workflows, supplier returns, and customer returns (RMA) with default notes/reasons and inventory restock/deduction handling.
- **Mechanics & Services:** Service catalog management, configurable mechanic/store commission split (default 80% / 20%), mechanic earnings with remaining balance tracking, payout recording, and payout history.
- **AI Forecasting & Stock Prediction:** Interactive **Facebook Prophet** 30-day revenue forecast charts (30D/90D/180D/1Y), confidence ranges, product demand tables, stockout risk analysis, and one-click purchase order recommendations.
- **Reports, Audit Log & Archive:** Recharts dashboards and analytics with PDF/Excel exports, full audit trail viewer, live notifications with unread badge sync, system settings (Root Admin only), and global archive/trash restore vault.

## Tech Stack

| Layer | Technology |
| ----- | ---------- |
| Framework | React 19.3, TypeScript 7.0 |
| Build Tool | Vite 8.4 |
| Styling | Tailwind CSS 4.3 (`@tailwindcss/vite`), `tw-animate-css`, `clsx`, `tailwind-merge`, `class-variance-authority` |
| UI Primitives | Radix UI (`dialog`, `popover`, `slot`, `switch`, `tooltip`), Lucide React, Sonner |
| Routing | React Router 7.18 |
| HTTP Client | Fetch API wrapper ([`src/config/api/client.ts`](src/config/api/client.ts)) |
| Charts & Motion | Recharts 3.11, Framer Motion 15.0 |
| Exports & Documents | `jspdf`, `html2canvas-pro`, ExcelJS, SheetJS (`xlsx`) |
| Date Utilities | `date-fns` 4.4, `react-day-picker` 10.0 |
| Linting | Oxlint 1.97 |

## Getting Started

**Requirements:** Node.js 20+ (with npm) and a running instance of the [JONBRIX Backend](https://github.com/jeremiahmadronio/jonbrix-inventory-backend).

> Want to explore the UI first without running the backend? Visit the [Live Demo](https://jonbrix-inventory-demoapp.vercel.app/login).

### 1. Clone and install

```bash
git clone https://github.com/jeremiahmadronio/jonbrix-inventory-frontend
cd jonbrix-inventory-frontend/frontend
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env      # Windows CMD: copy .env.example .env
```

Update `.env` to point to your backend API (see [Environment variables](#environment-variables)).

### 3. Run the development server

```bash
npm run dev
```

The app runs at `http://localhost:5173`. Make sure `CORS_ALLOWED_ORIGINS` in the backend includes `http://localhost:5173`.

### Available scripts

| Command | Description |
| ------- | ----------- |
| `npm run dev` | Start Vite dev server on port `5173` |
| `npm run build` | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run Oxlint across the project |

### Environment variables

| Variable | Description |
| -------- | ----------- |
| `VITE_API_BASE_URL` | Base URL of the backend REST API (e.g. `http://localhost:8080/api`) |

Never commit your real `.env` file.

## Modules & Routes

| Area | Routes | Purpose |
| ---- | ------ | ------- |
| **Authentication** | `/login`, `/change-password` | Staff login, email OTP password reset, and forced password change |
| **Overview** | `/dashboard`, `/sales`, `/mechanics` | KPI dashboard, sales transactions & cashier logs, mechanics, payouts & service catalog |
| **POS Terminal** | `/pos` | Full-screen responsive POS register for parts, services, shifts, and receipts |
| **Catalog & Stock** | `/inventory`, `/products`, `/suppliers`, `/orders` | Real-time stock, master products, suppliers, purchase orders, and returns |
| **Analytics** | `/forecasting`, `/stock-prediction`, `/reports` | Prophet revenue forecasts, stockout risk predictions, and exportable reports |
| **Administration** | `/archive`, `/users`, `/audit-log` | Archive/trash vault, RBAC user & role management, and system audit logs |
| **Account** | `/profile`, `/notifications`, `/settings` | User profile & 2FA, live notifications, and Root Admin system settings |

## Architecture & Backend Integration

```mermaid
flowchart LR
    U[Browser<br/>Desktop / Tablet / Mobile] --> R[React SPA<br/>Routes & Responsive Features]
    R --> C[Context & Hooks<br/>Auth / Theme / Permissions]
    R --> A[API Services<br/>src/config/api/*]
    A -->|HTTPS + JWT Bearer| B[JONBRIX Backend<br/>Spring Boot REST API]
    B --> P[Prophet Forecasting Service<br/>Python FastAPI]
```

Each frontend module communicates with its backend counterpart through typed API modules under `src/config/api/`:

| Frontend Module | Frontend API Service | Linked Backend Area |
| --------------- | -------------------- | ------------------- |
| **Auth & Reset** | [`src/config/api/auth.api.ts`](src/config/api/auth.api.ts) | `auth/` (`AuthController`, `PasswordResetService`) |
| **Dashboard** | [`src/config/api/dashboard.api.ts`](src/config/api/dashboard.api.ts) | `dashboard/` (`DashboardService`) |
| **POS & Shifts** | [`src/config/api/pos.api.ts`](src/config/api/pos.api.ts) | `sales/` (`PosService`, `cash_drawer_shifts`) |
| **Sales & Logs** | [`src/config/api/sales.api.ts`](src/config/api/sales.api.ts) | `sales/` (`SalesManagementService`) |
| **Mechanics & Payouts** | [`src/config/api/mechanic.api.ts`](src/config/api/mechanic.api.ts) | `mechanics/` (`MechanicController`, `MechanicService`) |
| **Service Catalog** | [`src/config/api/serviceCatalog.api.ts`](src/config/api/serviceCatalog.api.ts) | `mechanics/` (`ServiceCatalogController`) |
| **Inventory** | [`src/config/api/inventory.api.ts`](src/config/api/inventory.api.ts) | `inventory/` (`InventoryService`) |
| **Products & Categories** | [`src/config/api/product.api.ts`](src/config/api/product.api.ts), [`category.api.ts`](src/config/api/category.api.ts) | `catalog/` (`ProductService`, `CategoryService`) |
| **Suppliers** | [`src/config/api/supplier.api.ts`](src/config/api/supplier.api.ts) | `catalog/` (`SupplierService`) |
| **Orders & Returns** | [`src/config/api/order.api.ts`](src/config/api/order.api.ts) | `purchasing/` & `returns/` |
| **Forecasting** | [`src/config/api/forecasting.api.ts`](src/config/api/forecasting.api.ts) | `forecasting/` proxy → `python-forecasting/` |
| **Reports** | [`src/config/api/reports.api.ts`](src/config/api/reports.api.ts) | `analytics/` (`ReportsService`) |
| **Archive** | [`src/config/api/archive.api.ts`](src/config/api/archive.api.ts) | `archive/` (`ArchiveService`) |
| **Users & Roles** | [`src/config/api/users.api.ts`](src/config/api/users.api.ts) | `auth/` (`UserManagementService`, `RoleManagementService`) |
| **Audit Log** | [`src/config/api/auditLog.api.ts`](src/config/api/auditLog.api.ts) | `shared/audit/` (`AuditLogService`) |
| **Notifications** | [`src/config/api/notifications.api.ts`](src/config/api/notifications.api.ts) | `shared/notification/` |
| **Profile & Settings** | [`src/config/api/profile.api.ts`](src/config/api/profile.api.ts), [`settings.api.ts`](src/config/api/settings.api.ts) | `auth/` & `shared/settings/` |

## Project Structure

```
src/
├── assets/                   # Logos, login backgrounds, profile cover SVG
├── components/
│   ├── RevenueForecastChart.tsx # Reusable Prophet revenue chart component
│   ├── WelcomeBanner.tsx     # Dashboard greeting banner
│   └── ui/                   # Modals, dialogs, KPI cards, pagination, skeletons, selects
├── config/
│   ├── api/                  # Typed REST API client and per-module services
│   ├── constants.ts          # API base URL and storage keys
│   ├── navigation.config.ts  # Sidebar navigation sections and items
│   └── product.config.ts     # Product template/field configuration
├── context/
│   ├── AuthContext.tsx       # JWT session, user profile, idle timeout
│   └── ThemeContext.tsx      # Light / dark / system theme state
├── features/
│   ├── archive/              # Global archive and trash vault
│   ├── audit-log/            # System audit trail viewer
│   ├── auth/                 # Login, forgot-password OTP flow, force password change
│   ├── dashboard/            # Overview KPIs, sales performance & forecast widgets
│   ├── forecasting/          # Sales Forecasting & Stock Prediction pages
│   ├── inventory/            # Stock table, adjust/bulk restock modals, event history
│   ├── mechanics/            # Mechanics, payout recording/history, service catalog
│   ├── notifications/        # Live notification feed with read/clear actions
│   ├── orders/               # Purchase orders, supplier returns, customer returns
│   ├── pos/                  # Responsive POS terminal, shift modals, receipts
│   ├── products/             # Master product list and import/export modals
│   ├── profile/              # User profile, avatar, activity, and 2FA setup
│   ├── reports/              # Interactive charts and PDF/Excel report exports
│   ├── sales/                # Sales transactions and cashier shift logs
│   ├── settings/             # Root Admin system settings (tax, security, split)
│   ├── suppliers/            # Supplier directory and management
│   └── users/                # Users & RBAC roles management
├── hooks/                    # useAuth, useMobile, usePermissions, useTheme
├── layouts/                  # Responsive MainLayout and collapsible Sidebar
├── routes/                   # AppRoutes and ProtectedRoute guards
├── styles/                   # Global and theme CSS variables
├── types/                    # Shared TypeScript types
└── utils/                    # cn helper, permission helpers, product Excel template
```

## Authors

**Jeremiah D. Madronio**

BS Information Technology, STI College Novaliches

## License

Copyright (c) 2026 Jeremiah D. Madronio. All Rights Reserved.

This system was custom-built for JONBRIX Parts & Accessories. The source code is available for viewing and academic review only. Copying, modifying, redistributing, or deploying it requires written permission.
