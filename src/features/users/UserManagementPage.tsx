import { useMemo, useState } from 'react';
import {
  Archive,
  LockKeyhole,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal, KpiCard, TablePagination } from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';

type UserStatus = 'Active' | 'Archived';
type UserStatusFilter = 'ALL' | UserStatus;
type ManagementTab = 'users' | 'roles';

interface ManagedUser {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: string;
  status: UserStatus;
  lastLogin: string;
}

interface ManagedRole {
  name: string;
  permissions: RoleModulePermission[];
  userCount: number;
}

interface RoleModulePermission {
  module: string;
  actions: string[];
}

const PREVIEW_USERS: ManagedUser[] = [
  {
    id: 'USR-001',
    username: 'admin',
    fullName: 'Admin User',
    email: 'admin@example.com',
    role: 'Administrator',
    status: 'Active',
    lastLogin: 'Today',
  },
  {
    id: 'USR-002',
    username: 'cashier01',
    fullName: 'Cashier User',
    email: 'cashier@example.com',
    role: 'Cashier',
    status: 'Active',
    lastLogin: 'Yesterday',
  },
  {
    id: 'USR-003',
    username: 'manager01',
    fullName: 'Manager User',
    email: 'manager@example.com',
    role: 'Manager',
    status: 'Archived',
    lastLogin: 'Dec 10, 2026',
  },
];

const ROLE_PERMISSION_MODULES = [
  {
    id: 'dashboard',
    name: 'Dashboard',
    actions: [
      { id: 'sales-summary', name: 'View sales summary' },
      { id: 'sales-chart', name: 'View sales chart' },
      { id: 'stock-alerts', name: 'View stock alerts' },
      { id: 'recent-activity', name: 'View recent activity' },
    ],
  },
  {
    id: 'pos',
    name: 'POS Terminal',
    actions: [
      { id: 'process-sale', name: 'Process sale' },
      { id: 'apply-discount', name: 'Apply discount' },
      { id: 'manage-shift', name: 'Open and close shift' },
    ],
  },
  {
    id: 'sales',
    name: 'Sales',
    actions: [
      { id: 'view-transactions', name: 'View transactions' },
      { id: 'void-refund', name: 'Void or refund sale' },
      { id: 'cashier-logs', name: 'View cashier logs' },
    ],
  },
  {
    id: 'services',
    name: 'Services',
    actions: [
      { id: 'view-services', name: 'View services' },
      { id: 'manage-mechanics', name: 'Create and edit mechanics' },
      { id: 'manage-service-catalog', name: 'Manage service catalog' },
      { id: 'manage-commission', name: 'Manage commission settings' },
    ],
  },
  {
    id: 'inventory',
    name: 'Inventory',
    actions: [
      { id: 'view-stock', name: 'View stock' },
      { id: 'adjust-stock', name: 'Adjust stock' },
      { id: 'archive-inventory', name: 'Archive item' },
      { id: 'trash-inventory', name: 'Move item to trash' },
    ],
  },
  {
    id: 'products',
    name: 'Products (Master)',
    actions: [
      { id: 'view-products', name: 'View products' },
      { id: 'create-product', name: 'Create product' },
      { id: 'edit-product', name: 'Edit product' },
      { id: 'import-products', name: 'Import products' },
      { id: 'archive-product', name: 'Archive product' },
      { id: 'trash-product', name: 'Delete product' },
    ],
  },
  {
    id: 'suppliers',
    name: 'Suppliers',
    actions: [
      { id: 'view-suppliers', name: 'View suppliers' },
      { id: 'create-supplier', name: 'Create supplier' },
      { id: 'edit-supplier', name: 'Edit supplier' },
      { id: 'archive-supplier', name: 'Archive supplier' },
      { id: 'trash-supplier', name: 'Delete supplier' },
    ],
  },
  {
    id: 'orders',
    name: 'Orders & Returns',
    actions: [
      { id: 'view-orders', name: 'View orders and returns' },
      { id: 'create-order', name: 'Create purchase order' },
      { id: 'receive-order', name: 'Receive order' },
      { id: 'create-return', name: 'Create return' },
      { id: 'archive-order', name: 'Archive order' },
      { id: 'trash-order', name: 'Delete order' },
    ],
  },
  {
    id: 'archive',
    name: 'Archive',
    actions: [
      { id: 'view-archive', name: 'View archived items' },
      { id: 'restore-archive', name: 'Restore item' },
      { id: 'move-to-trash', name: 'Move to deleted folder' },
      { id: 'permanent-delete', name: 'Permanently delete item' },
    ],
  },
  {
    id: 'users',
    name: 'Users & Roles',
    actions: [
      { id: 'view-users', name: 'View users and roles' },
      { id: 'create-user', name: 'Create user' },
      { id: 'edit-user', name: 'Edit user' },
      { id: 'archive-user', name: 'Archive user' },
      { id: 'delete-user', name: 'Delete user' },
      { id: 'manage-permissions', name: 'Manage role permissions' },
    ],
  },
  {
    id: 'audit-log',
    name: 'Audit Log',
    actions: [
      { id: 'view-audit-log', name: 'View activity log' },
      { id: 'filter-audit-log', name: 'Filter activity log' },
      { id: 'export-audit-log', name: 'Export activity log' },
      { id: 'view-critical-actions', name: 'View critical actions' },
    ],
  },
];

function makeRolePermissions(
  permissions: Record<string, string[]>
): RoleModulePermission[] {
  return Object.entries(permissions).map(([module, actions]) => ({
    module,
    actions,
  }));
}

const PREVIEW_ROLES: ManagedRole[] = [
  {
    name: 'Administrator',
    permissions: ROLE_PERMISSION_MODULES.map((module) => ({
      module: module.id,
      actions: module.actions.map((action) => action.id),
    })),
    userCount: 1,
  },
  {
    name: 'Manager',
    permissions: makeRolePermissions({
      dashboard: ['sales-summary', 'stock-alerts', 'recent-activity'],
      sales: ['view-transactions'],
      inventory: ['view-stock', 'adjust-stock'],
      products: ['view-products', 'create-product', 'edit-product'],
      suppliers: ['view-suppliers', 'edit-supplier'],
      orders: ['view-orders', 'create-order', 'receive-order'],
      services: ['view-services', 'manage-mechanics'],
    }),
    userCount: 1,
  },
  {
    name: 'Cashier',
    permissions: makeRolePermissions({
      dashboard: ['sales-summary'],
      pos: ['process-sale', 'apply-discount', 'manage-shift'],
      sales: ['view-transactions'],
    }),
    userCount: 1,
  },
  {
    name: 'Sales Staff',
    permissions: makeRolePermissions({
      dashboard: ['sales-summary', 'sales-chart', 'stock-alerts'],
      sales: ['view-transactions'],
      inventory: ['view-stock'],
      suppliers: ['view-suppliers'],
      orders: ['view-orders', 'create-return'],
    }),
    userCount: 1,
  },
];

const PAGE_SIZE_OPTIONS = [5, 10, 25];

export default function UserManagementPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<ManagementTab>('users');
  const [roles, setRoles] = useState<ManagedRole[]>(PREVIEW_ROLES);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<UserStatusFilter>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<ManagedRole | null>(null);
  const [roleName, setRoleName] = useState('');
  const [rolePermissions, setRolePermissions] = useState<RoleModulePermission[]>(
    []
  );
  const [roleFormError, setRoleFormError] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return PREVIEW_USERS.filter((item) => {
      const matchesStatus =
        statusFilter === 'ALL' || item.status === statusFilter;
      const matchesSearch =
        !query ||
        [item.username, item.fullName, item.email, item.role].some((value) =>
          value.toLowerCase().includes(query)
        );
      return matchesStatus && matchesSearch;
    });
  }, [search, statusFilter]);

  const visibleUsers = filteredUsers.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );
  const activeUsers = PREVIEW_USERS.filter(
    (item) => item.status === 'Active'
  ).length;
  const archivedUsers = PREVIEW_USERS.filter(
    (item) => item.status === 'Archived'
  ).length;
  const currentRole = user?.isRootAdmin ? 'Administrator' : user?.role;

  const openRoleModal = (role?: ManagedRole) => {
    if (role?.name === 'Administrator') {
      toast.info('Administrator access is locked and cannot be changed.');
      return;
    }

    setEditingRole(role ?? null);
    setRoleName(role?.name ?? '');
    setRolePermissions(
      role?.permissions ??
        ROLE_PERMISSION_MODULES.map((module) => ({
          module: module.id,
          actions: module.actions.map((action) => action.id),
        }))
    );
    setRoleFormError(null);
    setRoleModalOpen(true);
  };

  const toggleRolePermission = (module: string, action: string) => {
    setRolePermissions((current) => {
      const currentModule = current.find((item) => item.module === module);
      const hasAction = currentModule?.actions.includes(action) ?? false;
      const actions = currentModule
        ? hasAction
          ? currentModule.actions.filter((item) => item !== action)
          : [...currentModule.actions, action]
        : [action];
      const otherModules = current.filter((item) => item.module !== module);

      return actions.length > 0
        ? [...otherModules, { module, actions }]
        : otherModules;
    });
    setRoleFormError(null);
  };

  const toggleRoleModule = (moduleId: string) => {
    const module = ROLE_PERMISSION_MODULES.find((item) => item.id === moduleId);
    if (!module) return;

    setRolePermissions((current) => {
      const currentModule = current.find((item) => item.module === moduleId);
      const hasAllActions = module.actions.every((action) =>
        currentModule?.actions.includes(action.id)
      );
      const otherModules = current.filter((item) => item.module !== moduleId);

      return hasAllActions
        ? otherModules
        : [
            ...otherModules,
            { module: moduleId, actions: module.actions.map((action) => action.id) },
          ];
    });
    setRoleFormError(null);
  };

  const saveRole = () => {
    if (editingRole?.name === 'Administrator') {
      setRoleFormError('Administrator access is locked.');
      return;
    }

    const normalizedName = roleName.trim();
    if (!normalizedName) {
      setRoleFormError('Enter a role name.');
      return;
    }
    if (!rolePermissions.some((permission) => permission.actions.length > 0)) {
      setRoleFormError('Select at least one permission.');
      return;
    }
    if (
      roles.some(
        (role) =>
          role.name.toLowerCase() === normalizedName.toLowerCase() &&
          role.name !== editingRole?.name
      )
    ) {
      setRoleFormError('A role with this name already exists.');
      return;
    }

    if (editingRole) {
      setRoles((current) =>
        current.map((role) =>
          role.name === editingRole.name
            ? {
                ...role,
                name: normalizedName,
                permissions: rolePermissions,
              }
            : role
        )
      );
    } else {
      setRoles((current) => [
        ...current,
        { name: normalizedName, permissions: rolePermissions, userCount: 0 },
      ]);
    }

    setRoleModalOpen(false);
    toast.info('Updated in this preview only; backend sync is not connected.');
  };

  const showPreviewNotice = (action: string) => {
    toast.info(`${action} will be available when user-management APIs are connected.`);
  };

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            User Management
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage users, roles, and access permissions
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            activeTab === 'users'
              ? showPreviewNotice('Adding users')
              : openRoleModal()
          }
          className="inline-flex h-9 items-center gap-2 self-start rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          <Plus className="h-4 w-4" />
          {activeTab === 'users' ? 'Add User' : 'Add Role'}
        </button>
      </header>

      <section
        aria-label="User summary"
        className="grid grid-cols-2 gap-3.5 lg:grid-cols-4"
      >
        <KpiCard
          label="Total Users"
          value={PREVIEW_USERS.length}
          subtitle="Registered accounts"
          icon={<Users className="h-4 w-4" />}
        />
        <KpiCard
          label="Active Users"
          value={activeUsers}
          subtitle="Accounts with access"
          icon={<UserRound className="h-4 w-4" />}
          tone="success"
        />
        <KpiCard
          label="User Roles"
          value={roles.length}
          subtitle="Configured role groups"
          icon={<Shield className="h-4 w-4" />}
        />
        <KpiCard
          label="Archived Users"
          value={archivedUsers}
          subtitle="Inactive accounts"
          icon={<Archive className="h-4 w-4" />}
        />
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div
          role="tablist"
          aria-label="User management sections"
          className="flex border-b border-border"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'users'}
            onClick={() => setActiveTab('users')}
            className={`inline-flex h-12 items-center gap-2 border-b-2 border-r border-r-border px-5 text-xs font-semibold uppercase tracking-wide transition-colors ${
              activeTab === 'users'
                ? 'border-b-zinc-900 text-foreground dark:border-b-zinc-100'
                : 'border-b-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <UserRound className="h-4 w-4" />
            Users
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'roles'}
            onClick={() => setActiveTab('roles')}
            className={`inline-flex h-12 items-center gap-2 border-b-2 px-5 text-xs font-semibold uppercase tracking-wide transition-colors ${
              activeTab === 'roles'
                ? 'border-b-zinc-900 text-foreground dark:border-b-zinc-100'
                : 'border-b-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Shield className="h-4 w-4" />
            Roles &amp; Permissions
          </button>
        </div>

        {activeTab === 'users' ? (
          <>
              <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center">
                  <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="search"
                      value={search}
                      onChange={(event) => {
                        setSearch(event.target.value);
                        setCurrentPage(1);
                      }}
                      placeholder="Search users..."
                      aria-label="Search users"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-zinc-600"
                    />
                  </div>
                  <div className="inline-flex w-fit items-center rounded-lg border border-zinc-200 bg-zinc-50/70 p-0.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
                    {(['ALL', 'Active', 'Archived'] as const).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => {
                          setStatusFilter(option);
                          setCurrentPage(1);
                        }}
                        className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                          statusFilter === option
                            ? 'bg-white text-foreground shadow-2xs dark:bg-zinc-800'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {option === 'ALL' ? 'All' : option}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-xs font-medium text-muted-foreground tabular-nums">
                  {filteredUsers.length}{' '}
                  {filteredUsers.length === 1 ? 'user' : 'users'}
                </p>
              </div>

            {visibleUsers.length === 0 ? (
              <div className="flex min-h-56 flex-col items-center justify-center px-4 py-12 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <Users className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-foreground">
                  No matching users found
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Try another name, username, email, or role.
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-border bg-muted/30 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="px-4 py-3 sm:px-5">User ID</th>
                        <th className="px-4 py-3 sm:px-5">Username</th>
                        <th className="px-4 py-3 sm:px-5">Full Name</th>
                        <th className="px-4 py-3 sm:px-5">Email</th>
                        <th className="px-4 py-3 sm:px-5">Role</th>
                        <th className="px-4 py-3 sm:px-5">Status</th>
                        <th className="px-4 py-3 sm:px-5">Last Login</th>
                        <th className="px-4 py-3 text-right sm:px-5">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70 text-sm">
                      {visibleUsers.map((item) => (
                        <tr
                          key={item.id}
                          className="transition-colors hover:bg-muted/30"
                        >
                          <td className="whitespace-nowrap px-4 py-3.5 text-sm font-medium tabular-nums text-foreground sm:px-5">
                            {item.id}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 font-medium text-foreground sm:px-5">
                            {item.username}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 font-medium text-foreground sm:px-5">
                            {item.fullName}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground sm:px-5">
                            {item.email}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-foreground sm:px-5">
                            {item.role}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
                                item.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                                  : 'bg-muted text-muted-foreground'
                              }`}
                            >
                              {item.status}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground sm:px-5">
                            {item.lastLogin}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  showPreviewNotice('Editing users')
                                }
                                title={`Edit ${item.username}`}
                                aria-label={`Edit ${item.username}`}
                                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  showPreviewNotice('Archiving users')
                                }
                                title={`Archive ${item.username}`}
                                aria-label={`Archive ${item.username}`}
                                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400"
                              >
                                <Archive className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  showPreviewNotice('Deleting users')
                                }
                                title={`Delete ${item.username}`}
                                aria-label={`Delete ${item.username}`}
                                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  itemCount={filteredUsers.length}
                  currentPage={currentPage}
                  itemsPerPage={itemsPerPage}
                  onPageChange={setCurrentPage}
                  onItemsPerPageChange={(value) => {
                    setItemsPerPage(value);
                    setCurrentPage(1);
                  }}
                  pageSizeOptions={PAGE_SIZE_OPTIONS}
                />
              </>
            )}
          </>
        ) : (
          <div className="space-y-4 p-4 sm:p-5">
            <div>
              <p className="text-xs text-muted-foreground">
                {roles.length} roles
              </p>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {roles.map((role) => {
                const isCurrentRole =
                  currentRole?.toLowerCase() === role.name.toLowerCase();
                const isAdministrator = role.name === 'Administrator';
                const permissionModules = role.permissions
                  .filter((permission) => permission.actions.length > 0)
                  .map(
                    (permission) =>
                      ROLE_PERMISSION_MODULES.find(
                        (module) => module.id === permission.module
                      )?.name ?? permission.module
                  );
                const visiblePermissionModules = permissionModules.slice(0, 4);
                const additionalModuleCount =
                  permissionModules.length - visiblePermissionModules.length;

                return (
                  <article
                    key={role.name}
                    title={`Permissions: ${permissionModules.join(', ')}`}
                    className="rounded-lg border border-border bg-card px-4 py-3.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <h3 className="truncate text-sm font-semibold text-foreground">
                          {role.name}
                        </h3>
                        {isCurrentRole && (
                          <span className="shrink-0 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300">
                            Your role
                          </span>
                        )}
                        {isAdministrator && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-zinc-300 bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                            <LockKeyhole className="h-3 w-3" />
                            Full access
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {role.userCount}{' '}
                        {role.userCount === 1 ? 'user' : 'users'}
                      </span>
                    </div>

                    <div
                      className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1"
                      aria-label="Role modules"
                    >
                      {visiblePermissionModules.map((module) => (
                        <span
                          key={module}
                          className="truncate text-xs text-muted-foreground"
                        >
                          {module}
                        </span>
                      ))}
                      {additionalModuleCount > 0 && (
                        <span
                          className="text-xs text-muted-foreground"
                        >
                          +{additionalModuleCount} more modules
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-end gap-1 border-t border-border pt-2">
                      {!isAdministrator && (
                        <button
                          type="button"
                          onClick={() => openRoleModal(role)}
                          title={`Edit ${role.name}`}
                          aria-label={`Edit ${role.name}`}
                          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => showPreviewNotice('Viewing role users')}
                        title={`View users in ${role.name}`}
                        aria-label={`View users in ${role.name}`}
                        className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      >
                        <Users className="h-4 w-4" />
                      </button>
                      {!isCurrentRole && !isAdministrator && (
                        <button
                          type="button"
                          onClick={() => showPreviewNotice('Archiving roles')}
                          title={`Archive ${role.name}`}
                          aria-label={`Archive ${role.name}`}
                          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400"
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <BaseModal
        isOpen={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title={editingRole ? 'Edit Role' : 'Add Role'}
        maxWidth="5xl"
      >
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            saveRole();
          }}
        >
          <div className="space-y-2">
            <label
              htmlFor="role-name"
              className="text-sm font-medium text-foreground"
            >
              Role name
            </label>
            <input
              id="role-name"
              type="text"
              value={roleName}
              onChange={(event) => {
                setRoleName(event.target.value);
                setRoleFormError(null);
              }}
              maxLength={60}
              autoFocus
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600"
            />
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-foreground">
              Permissions
            </legend>
            <div className="max-h-[55vh] overflow-y-auto rounded-lg border border-border">
              <div className="divide-y divide-border/70">
                {ROLE_PERMISSION_MODULES.map((module) => {
                  const selectedModule = rolePermissions.find(
                    (permission) => permission.module === module.id
                  );
                  const selectedCount = module.actions.filter((action) =>
                    selectedModule?.actions.includes(action.id)
                  ).length;

                  return (
                    <section key={module.id} className="px-4 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <label className="flex min-w-0 cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
                          <input
                            type="checkbox"
                            aria-label={`Select all ${module.name} permissions`}
                            checked={selectedCount === module.actions.length}
                            ref={(element) => {
                              if (element) {
                                element.indeterminate =
                                  selectedCount > 0 &&
                                  selectedCount < module.actions.length;
                              }
                            }}
                            onChange={() => toggleRoleModule(module.id)}
                            className="h-4 w-4 shrink-0 cursor-pointer accent-zinc-900 dark:accent-zinc-100"
                          />
                          <span>{module.name}</span>
                        </label>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {selectedCount}/{module.actions.length}
                        </span>
                      </div>
                      <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 pl-10 sm:grid-cols-2 lg:grid-cols-3">
                        {module.actions.map((action) => (
                          <label
                            key={action.id}
                            className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground"
                          >
                            <input
                              type="checkbox"
                              checked={
                                selectedModule?.actions.includes(action.id) ??
                                false
                              }
                              onChange={() =>
                                toggleRolePermission(module.id, action.id)
                              }
                              className="h-4 w-4 shrink-0 cursor-pointer accent-zinc-900 dark:accent-zinc-100"
                            />
                            <span>{action.name}</span>
                          </label>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          </fieldset>

          {roleFormError && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {roleFormError}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setRoleModalOpen(false)}
              className="h-9 rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              Save Role
            </button>
          </div>
        </form>
      </BaseModal>
    </div>
  );
}
