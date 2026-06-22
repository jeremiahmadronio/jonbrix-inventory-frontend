import { useMemo, useState } from 'react';
import {
  Archive,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { KpiCard, TablePagination } from '../../components/ui';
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
  permissions: string[];
  userCount: number;
  system: boolean;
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

const PREVIEW_ROLES: ManagedRole[] = [
  {
    name: 'Administrator',
    permissions: ['Dashboard', 'Sales', 'Inventory', 'Products', 'Orders'],
    userCount: 1,
    system: true,
  },
  {
    name: 'Manager',
    permissions: ['Dashboard', 'Sales', 'Inventory', 'Products', 'Reports'],
    userCount: 1,
    system: true,
  },
  {
    name: 'Cashier',
    permissions: ['Sales', 'POS'],
    userCount: 1,
    system: true,
  },
  {
    name: 'Sales Staff',
    permissions: ['Dashboard', 'Sales', 'Inventory', 'Supplier Returns'],
    userCount: 1,
    system: true,
  },
];

const PAGE_SIZE_OPTIONS = [5, 10, 25];

export default function UserManagementPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<ManagementTab>('users');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<UserStatusFilter>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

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
          onClick={() => showPreviewNotice('Adding users')}
          className="inline-flex h-9 items-center gap-2 self-start rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          <Plus className="h-4 w-4" />
          Add User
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
          value={PREVIEW_ROLES.length}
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
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                User Roles
              </h2>
              <button
                type="button"
                onClick={() => showPreviewNotice('Adding roles')}
                className="inline-flex h-9 items-center gap-2 self-start rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                <Plus className="h-4 w-4" />
                Add Role
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {PREVIEW_ROLES.map((role) => {
                const isCurrentRole =
                  currentRole?.toLowerCase() === role.name.toLowerCase();

                return (
                  <article
                    key={role.name}
                    className="rounded-xl border border-border bg-background p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Shield className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <h3 className="truncate text-sm font-semibold text-foreground">
                          {role.name}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2">
                        {isCurrentRole && (
                          <span className="rounded-md border border-amber-300/70 bg-amber-50 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                            Your role
                          </span>
                        )}
                        {role.system && (
                          <span className="rounded-md border border-border px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            System role
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="mt-3 truncate text-xs text-muted-foreground">
                      {role.permissions.join(' · ')}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                      <span className="text-xs text-muted-foreground">
                        {role.userCount}{' '}
                        {role.userCount === 1 ? 'user' : 'users'}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => showPreviewNotice('Editing roles')}
                          className="text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => showPreviewNotice('Viewing role users')}
                          className="text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
                        >
                          View users
                        </button>
                        {!isCurrentRole && (
                          <button
                            type="button"
                            onClick={() => showPreviewNotice('Archiving roles')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground transition-colors hover:text-amber-700 dark:hover:text-amber-400"
                          >
                            <Archive className="h-3.5 w-3.5" />
                            Archive
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
