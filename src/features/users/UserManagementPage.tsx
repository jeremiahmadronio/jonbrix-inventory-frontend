import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  ChevronDown,
  Clock,
  KeyRound,
  Lock,
  LockKeyhole,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  Unlock,
  UserCheck,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  BaseModal,
  KpiCard,
  KpiRowSkeleton,
  TablePagination,
  TableSkeleton,
  type TableSkeletonColumn,
} from '../../components/ui';
import {
  rolesApi,
  usersApi,
  type PermissionModuleItem,
  type RoleItem,
  type RoleModulePermission,
  type UserListItem,
  type UserSummary,
} from '../../config/api/users.api';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';

type ManagementTab = 'users' | 'roles';

const EMPTY_USER_SUMMARY: UserSummary = {
  totalUsers: 0,
  loggedInToday: 0,
  totalRoles: 0,
  adminUsers: 0,
  roleNames: [],
};

const USER_SKELETON_COLUMNS: TableSkeletonColumn[] = [
  { header: 'User ID', widthClass: 'w-24' },
  { header: 'Username', widthClass: 'w-28' },
  { header: 'Full Name', widthClass: 'w-36' },
  { header: 'Email', widthClass: 'w-44' },
  { header: 'Role', widthClass: 'w-28' },
  { header: 'Status', widthClass: 'w-20' },
  { header: 'Last Login', widthClass: 'w-28' },
  { header: 'Actions', align: 'right', widthClass: 'w-24' },
];

function formatLastLogin(iso: string | null): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const now = new Date();
  const isSameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (isSameDay) {
    return `Today, ${d.toLocaleTimeString('en-PH', {
      hour: 'numeric',
      minute: '2-digit',
    })}`;
  }
  return d.toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const PAGE_SIZE_OPTIONS = [5, 10, 25];

export default function UserManagementPage() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const canCreateUser = can('users', 'create-user');
  const canEditUser = can('users', 'edit-user');
  const canArchiveUser = can('users', 'archive-user');
  const canDeleteUser = can('users', 'delete-user');
  const canManagePermissions = can('users', 'manage-permissions');

  const [activeTab, setActiveTab] = useState<ManagementTab>('users');

  // Live Roles & Permissions state
  const [permissionModules, setPermissionModules] = useState<
    PermissionModuleItem[]
  >([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [rolesLoading, setRolesLoading] = useState(true);

  // Live Users KPI & table state
  const [summary, setSummary] = useState<UserSummary>(EMPTY_USER_SUMMARY);
  const [summaryLoaded, setSummaryLoaded] = useState(false);
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [totalUsersCount, setTotalUsersCount] = useState(0);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [usersReloadKey, setUsersReloadKey] = useState(0);

  // Add / Edit User modal state
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserListItem | null>(null);
  const [userFullName, setUserFullName] = useState('');
  const [userUsername, setUserUsername] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userRoleId, setUserRoleId] = useState<string>('');
  const [userFormError, setUserFormError] = useState<string | null>(null);
  const [savingUser, setSavingUser] = useState(false);

  // Archive / Delete / Reset Password / Lock User modal state
  const [archivingUserTarget, setArchivingUserTarget] =
    useState<UserListItem | null>(null);
  const [archivingUser, setArchivingUser] = useState(false);
  const [deletingUserTarget, setDeletingUserTarget] =
    useState<UserListItem | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);
  const [resetPasswordTarget, setResetPasswordTarget] =
    useState<UserListItem | null>(null);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [lockToggleTarget, setLockToggleTarget] =
    useState<UserListItem | null>(null);
  const [togglingLock, setTogglingLock] = useState(false);

  // Role modal state
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [roleName, setRoleName] = useState('');
  const [rolePermissions, setRolePermissions] = useState<RoleModulePermission[]>(
    []
  );
  const [roleFormError, setRoleFormError] = useState<string | null>(null);
  const [savingRole, setSavingRole] = useState(false);

  // Archive / Delete role modal state
  const [archivingRoleTarget, setArchivingRoleTarget] =
    useState<RoleItem | null>(null);
  const [archivingRole, setArchivingRole] = useState(false);
  const [deletingRoleTarget, setDeletingRoleTarget] =
    useState<RoleItem | null>(null);
  const [deletingRole, setDeletingRole] = useState(false);

  const fetchSummary = useCallback(async () => {
    try {
      const res = await usersApi.getSummary();
      if (res.data) {
        setSummary(res.data);
      }
    } catch {
      toast.error('Failed to load user summary.');
    } finally {
      setSummaryLoaded(true);
    }
  }, []);

  const fetchRolesAndCatalog = useCallback(async () => {
    try {
      const [catalogRes, rolesRes] = await Promise.all([
        rolesApi.getPermissionCatalog(),
        rolesApi.listRoles(),
      ]);
      if (catalogRes.data) {
        setPermissionModules(catalogRes.data);
      }
      if (rolesRes.data) {
        setRoles(rolesRes.data);
      }
    } catch {
      toast.error('Failed to load roles and permissions.');
    } finally {
      setRolesLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setCurrentPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    const loadInitial = async () => {
      try {
        const [summaryRes, catalogRes, rolesRes] = await Promise.all([
          usersApi.getSummary(),
          rolesApi.getPermissionCatalog(),
          rolesApi.listRoles(),
        ]);
        if (!cancelled) {
          if (summaryRes.data) setSummary(summaryRes.data);
          if (catalogRes.data) setPermissionModules(catalogRes.data);
          if (rolesRes.data) setRoles(rolesRes.data);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load user management data.');
        }
      } finally {
        if (!cancelled) {
          setSummaryLoaded(true);
          setRolesLoading(false);
        }
      }
    };
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'users') return;
    let cancelled = false;
    const loadUsers = async () => {
      try {
        const res = await usersApi.listUsers({
          page: currentPage,
          size: itemsPerPage,
          role: roleFilter,
          search: debouncedSearch || undefined,
        });
        if (!cancelled && res.data) {
          setUsers(res.data.items);
          setTotalUsersCount(res.data.totalItems);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load users.');
        }
      } finally {
        if (!cancelled) {
          setUsersLoading(false);
        }
      }
    };
    void loadUsers();
    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    currentPage,
    itemsPerPage,
    roleFilter,
    debouncedSearch,
    usersReloadKey,
  ]);

  const currentRole = user?.isRootAdmin ? 'Administrator' : user?.role;

  const openRoleModal = (role?: RoleItem) => {
    if (role?.isSystemAdmin || role?.name === 'Administrator') {
      toast.info('Administrator access is locked and cannot be changed.');
      return;
    }

    setEditingRole(role ?? null);
    setRoleName(role?.name ?? '');
    setRolePermissions(
      role
        ? role.permissions.map((p) => ({
          module: p.module,
          actions: [...p.actions],
        }))
        : permissionModules.map((module) => ({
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
    const module = permissionModules.find((item) => item.id === moduleId);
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
          {
            module: moduleId,
            actions: module.actions.map((action) => action.id),
          },
        ];
    });
    setRoleFormError(null);
  };

  const saveRole = async () => {
    if (editingRole?.isSystemAdmin || editingRole?.name === 'Administrator') {
      setRoleFormError('Administrator access is locked.');
      return;
    }

    const normalizedName = roleName.trim();
    if (!normalizedName) {
      setRoleFormError('Enter a role name.');
      return;
    }
    if (normalizedName.toLowerCase() === 'administrator') {
      setRoleFormError('The Administrator role name is reserved.');
      return;
    }
    const cleanedPermissions = rolePermissions.filter(
      (permission) => permission.actions.length > 0
    );
    if (cleanedPermissions.length === 0) {
      setRoleFormError('Select at least one permission.');
      return;
    }
    if (
      roles.some(
        (role) =>
          role.name.toLowerCase() === normalizedName.toLowerCase() &&
          role.roleId !== editingRole?.roleId
      )
    ) {
      setRoleFormError('A role with this name already exists.');
      return;
    }

    setSavingRole(true);
    setRoleFormError(null);
    try {
      if (editingRole) {
        await rolesApi.updateRole(editingRole.roleId, {
          name: normalizedName,
          description: editingRole.description,
          permissions: cleanedPermissions,
        });
        toast.success(`Role "${normalizedName}" updated.`);
      } else {
        await rolesApi.createRole({
          name: normalizedName,
          permissions: cleanedPermissions,
        });
        toast.success(`Role "${normalizedName}" created.`);
      }
      setRoleModalOpen(false);
      await Promise.all([fetchRolesAndCatalog(), fetchSummary()]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to save role.';
      setRoleFormError(message);
    } finally {
      setSavingRole(false);
    }
  };

  const confirmArchiveRole = async () => {
    if (!archivingRoleTarget) return;
    setArchivingRole(true);
    try {
      await rolesApi.archiveRole(archivingRoleTarget.roleId);
      toast.success(`Role "${archivingRoleTarget.name}" archived.`);
      setArchivingRoleTarget(null);
      await Promise.all([fetchRolesAndCatalog(), fetchSummary()]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to archive role.';
      toast.error(message);
    } finally {
      setArchivingRole(false);
    }
  };

  const confirmDeleteRole = async () => {
    if (!deletingRoleTarget) return;
    setDeletingRole(true);
    try {
      await rolesApi.deleteRole(deletingRoleTarget.roleId);
      toast.success(
        `Role "${deletingRoleTarget.name}" moved to Deleted Folder.`
      );
      setDeletingRoleTarget(null);
      await Promise.all([fetchRolesAndCatalog(), fetchSummary()]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to delete role.';
      toast.error(message);
    } finally {
      setDeletingRole(false);
    }
  };

  const openUserModal = (target?: UserListItem) => {
    setEditingUser(target ?? null);
    setUserFullName(target?.fullName ?? '');
    setUserUsername(target?.username ?? '');
    setUserEmail(target?.email ?? '');
    if (target?.roleId) {
      setUserRoleId(String(target.roleId));
    } else {
      const defaultRole =
        roles.find((r) => !r.isSystemAdmin) ?? roles[0] ?? null;
      setUserRoleId(defaultRole ? String(defaultRole.roleId) : '');
    }
    setUserFormError(null);
    setUserModalOpen(true);
  };

  const saveUser = async () => {
    const trimmedFullName = userFullName.trim();
    const trimmedUsername = userUsername.trim();
    const trimmedEmail = userEmail.trim();
    const parsedRoleId = Number(userRoleId);

    if (!trimmedFullName) {
      setUserFormError('Full name is required.');
      return;
    }
    if (!trimmedUsername) {
      setUserFormError('Username is required.');
      return;
    }
    if (trimmedUsername.length < 3) {
      setUserFormError('Username must be at least 3 characters.');
      return;
    }
    if (!/^[a-zA-Z0-9._-]+$/.test(trimmedUsername)) {
      setUserFormError(
        'Username may only contain letters, numbers, dots, underscores, and hyphens.'
      );
      return;
    }
    if (!editingUser && !trimmedEmail) {
      setUserFormError(
        'Email is required so the temporary password can be sent.'
      );
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setUserFormError('Enter a valid email address.');
      return;
    }
    if (!parsedRoleId) {
      setUserFormError('Select a role.');
      return;
    }

    setSavingUser(true);
    setUserFormError(null);
    try {
      if (editingUser) {
        await usersApi.updateUser(editingUser.userId, {
          username: trimmedUsername,
          fullName: trimmedFullName,
          email: trimmedEmail || null,
          roleId: parsedRoleId,
        });
        toast.success(`User "${trimmedUsername}" updated.`);
      } else {
        await usersApi.createUser({
          username: trimmedUsername,
          fullName: trimmedFullName,
          email: trimmedEmail,
          roleId: parsedRoleId,
        });
        toast.success(
          `User "${trimmedUsername}" created. Temporary password sent to ${trimmedEmail}.`
        );
      }
      setUserModalOpen(false);
      setUsersReloadKey((prev) => prev + 1);
      await Promise.all([fetchSummary(), fetchRolesAndCatalog()]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to save user.';
      setUserFormError(message);
    } finally {
      setSavingUser(false);
    }
  };

  const confirmResetPassword = async () => {
    if (!resetPasswordTarget) return;
    setResettingPassword(true);
    try {
      await usersApi.resetPassword(resetPasswordTarget.userId);
      toast.success(
        `Password reset for "${resetPasswordTarget.username}". New temporary password sent to ${resetPasswordTarget.email}.`
      );
      setResetPasswordTarget(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to reset password.';
      toast.error(message);
    } finally {
      setResettingPassword(false);
    }
  };

  const confirmToggleLockUser = async () => {
    if (!lockToggleTarget) return;
    setTogglingLock(true);
    try {
      if (lockToggleTarget.isLocked) {
        await usersApi.unlockUser(lockToggleTarget.userId);
        toast.success(`Account "${lockToggleTarget.username}" unlocked.`);
      } else {
        await usersApi.lockUser(lockToggleTarget.userId);
        toast.success(`Account "${lockToggleTarget.username}" locked.`);
      }
      setLockToggleTarget(null);
      setUsersReloadKey((prev) => prev + 1);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to update account lock status.';
      toast.error(message);
    } finally {
      setTogglingLock(false);
    }
  };

  const confirmArchiveUser = async () => {
    if (!archivingUserTarget) return;
    setArchivingUser(true);
    try {
      await usersApi.archiveUser(archivingUserTarget.userId);
      toast.success(`User "${archivingUserTarget.username}" archived.`);
      setArchivingUserTarget(null);
      setUsersReloadKey((prev) => prev + 1);
      await Promise.all([fetchSummary(), fetchRolesAndCatalog()]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to archive user.';
      toast.error(message);
    } finally {
      setArchivingUser(false);
    }
  };

  const confirmDeleteUser = async () => {
    if (!deletingUserTarget) return;
    setDeletingUser(true);
    try {
      await usersApi.deleteUser(deletingUserTarget.userId);
      toast.success(
        `User "${deletingUserTarget.username}" moved to Deleted Folder.`
      );
      setDeletingUserTarget(null);
      setUsersReloadKey((prev) => prev + 1);
      await Promise.all([fetchSummary(), fetchRolesAndCatalog()]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to delete user.';
      toast.error(message);
    } finally {
      setDeletingUser(false);
    }
  };

  const viewUsersInRole = (roleNameTarget: string) => {
    setRoleFilter(roleNameTarget);
    setCurrentPage(1);
    setUsersLoading(true);
    setActiveTab('users');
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
        {((activeTab === 'users' && canCreateUser) ||
          (activeTab === 'roles' && canManagePermissions)) && (
            <button
              type="button"
              onClick={() =>
                activeTab === 'users' ? openUserModal() : openRoleModal()
              }
              className="inline-flex h-9 cursor-pointer items-center gap-2 self-start rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              <Plus className="h-4 w-4" />
              {activeTab === 'users' ? 'Add User' : 'Add Role'}
            </button>
          )}
      </header>

      {!summaryLoaded ? (
        <KpiRowSkeleton count={4} />
      ) : (
        <section
          aria-label="User summary"
          className="grid grid-cols-2 gap-3.5 lg:grid-cols-4"
        >
          <KpiCard
            label="Total Users"
            value={summary.totalUsers}
            subtitle="Active registered accounts"
            icon={<Users className="h-4 w-4" />}
          />
          <KpiCard
            label="Logged In Today"
            value={summary.loggedInToday}
            subtitle="Active accounts today"
            icon={<Clock className="h-4 w-4" />}
          />
          <KpiCard
            label="User Roles"
            value={summary.totalRoles}
            subtitle="Configured role groups"
            icon={<Shield className="h-4 w-4" />}
          />
          <KpiCard
            label="Administrators"
            value={summary.adminUsers}
            subtitle="Accounts with admin access"
            icon={<UserCheck className="h-4 w-4" />}
          />
        </section>
      )}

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
            className={`inline-flex h-12 items-center gap-2 border-b-2 border-r border-r-border px-5 text-xs font-semibold uppercase tracking-wide transition-colors ${activeTab === 'users'
              ? 'border-b-zinc-900 text-foreground dark:border-b-zinc-100'
              : 'border-b-transparent text-muted-foreground hover:text-foreground'
              }`}
          >
            <UserRound className="h-4 w-4" />
            Users
          </button>
          {canManagePermissions && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'roles'}
              onClick={() => setActiveTab('roles')}
              className={`inline-flex h-12 items-center gap-2 border-b-2 px-5 text-xs font-semibold uppercase tracking-wide transition-colors ${activeTab === 'roles'
                ? 'border-b-zinc-900 text-foreground dark:border-b-zinc-100'
                : 'border-b-transparent text-muted-foreground hover:text-foreground'
                }`}
            >
              <Shield className="h-4 w-4" />
              Roles &amp; Permissions
            </button>
          )}
        </div>

        {activeTab === 'users' ? (
          <>
            <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center">
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search users..."
                    aria-label="Search users"
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-8 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-zinc-600"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="relative w-full sm:w-44">
                  <select
                    aria-label="Filter by role"
                    value={roleFilter}
                    onChange={(event) => {
                      setUsersLoading(true);
                      setRoleFilter(event.target.value);
                      setCurrentPage(1);
                    }}
                    className="h-9 w-full appearance-none rounded-lg border border-zinc-200 bg-white pl-3 pr-8 text-sm text-foreground outline-none transition-colors focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-zinc-600 cursor-pointer"
                  >
                    <option value="ALL">All Roles</option>
                    {summary.roleNames.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>

              {!usersLoading && (
                <p className="text-xs font-medium text-muted-foreground tabular-nums">
                  {totalUsersCount}{' '}
                  {totalUsersCount === 1 ? 'user' : 'users'}
                </p>
              )}
            </div>

            {usersLoading ? (
              <TableSkeleton rows={5} columns={USER_SKELETON_COLUMNS} />
            ) : users.length === 0 ? (
              <div className="flex min-h-56 flex-col items-center justify-center px-4 py-12 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <Users className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-foreground">
                  {debouncedSearch || roleFilter !== 'ALL'
                    ? 'No matching users found'
                    : 'No active users yet'}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {debouncedSearch || roleFilter !== 'ALL'
                    ? 'Try another name, username, email, or role.'
                    : 'Active user accounts will appear here.'}
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="divide-y divide-border/70 md:hidden">
                  {users.map((item) => (
                    <div key={item.userId} className="space-y-2.5 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground leading-snug">
                            {item.fullName}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground truncate">
                            <span className="font-mono tabular-nums">{item.userCode}</span> · @{item.username}
                          </p>
                        </div>
                        {item.isLocked ? (
                          <span className="shrink-0 inline-flex items-center rounded-full border border-red-200/80 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-400">
                            Locked
                          </span>
                        ) : (
                          <span className="shrink-0 inline-flex items-center rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-400">
                            {item.status}
                          </span>
                        )}
                      </div>

                      <div className="space-y-0.5 text-xs text-muted-foreground">
                        <p className="truncate">{item.email || '—'}</p>
                        <p>
                          <span className="font-medium text-foreground">{item.roleName}</span> · Last login: {formatLastLogin(item.lastLoginAt)}
                        </p>
                      </div>

                      <div className="flex items-center justify-end gap-1 pt-1.5 border-t border-border/60">
                        {canEditUser && (
                          <button
                            type="button"
                            onClick={() => openUserModal(item)}
                            title={`Edit ${item.username}`}
                            aria-label={`Edit ${item.username}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                        {item.userId !== user?.userId && (
                          <>
                            {canEditUser && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setResetPasswordTarget(item)}
                                  title={`Reset password for ${item.username}`}
                                  aria-label={`Reset password for ${item.username}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 transition-colors cursor-pointer"
                                >
                                  <KeyRound className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setLockToggleTarget(item)}
                                  title={item.isLocked ? `Unlock ${item.username}` : `Lock ${item.username}`}
                                  aria-label={item.isLocked ? `Unlock ${item.username}` : `Lock ${item.username}`}
                                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border transition-colors cursor-pointer ${
                                    item.isLocked
                                      ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10'
                                      : 'text-red-600 dark:text-red-400 hover:bg-red-500/10'
                                  }`}
                                >
                                  {item.isLocked ? (
                                    <Unlock className="h-4 w-4" />
                                  ) : (
                                    <Lock className="h-4 w-4" />
                                  )}
                                </button>
                              </>
                            )}
                            {canArchiveUser && (
                              <button
                                type="button"
                                onClick={() => setArchivingUserTarget(item)}
                                title={`Archive ${item.username}`}
                                aria-label={`Archive ${item.username}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 transition-colors cursor-pointer"
                              >
                                <Archive className="h-4 w-4" />
                              </button>
                            )}
                            {canDeleteUser && (
                              <button
                                type="button"
                                onClick={() => setDeletingUserTarget(item)}
                                title={`Delete ${item.username}`}
                                aria-label={`Delete ${item.username}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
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
                      {users.map((item) => (
                        <tr
                          key={item.userId}
                          className="transition-colors hover:bg-muted/30"
                        >
                          <td className="whitespace-nowrap px-4 py-3.5 text-sm font-mono text-muted-foreground tabular-nums sm:px-5">
                            {item.userCode}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 font-medium text-foreground sm:px-5">
                            {item.username}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-foreground sm:px-5">
                            {item.fullName}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground sm:px-5">
                            {item.email || '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-foreground sm:px-5">
                            {item.roleName}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                            {item.isLocked ? (
                              <span className="inline-flex items-center rounded-full border border-red-200/80 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-400">
                                Locked
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-400">
                                {item.status}
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground sm:px-5">
                            {formatLastLogin(item.lastLoginAt)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                            <div className="flex items-center justify-end gap-1">
                              {canEditUser && (
                                <button
                                  type="button"
                                  onClick={() => openUserModal(item)}
                                  title={`Edit ${item.username}`}
                                  aria-label={`Edit ${item.username}`}
                                  className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                              )}
                              {item.userId !== user?.userId && (
                                <>
                                  {canEditUser && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setResetPasswordTarget(item)
                                        }
                                        title={`Reset password for ${item.username}`}
                                        aria-label={`Reset password for ${item.username}`}
                                        className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-blue-500/10 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                                      >
                                        <KeyRound className="h-4 w-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setLockToggleTarget(item)
                                        }
                                        title={
                                          item.isLocked
                                            ? `Unlock ${item.username}`
                                            : `Lock ${item.username}`
                                        }
                                        aria-label={
                                          item.isLocked
                                            ? `Unlock ${item.username}`
                                            : `Lock ${item.username}`
                                        }
                                        className={`rounded-md p-1.5 text-muted-foreground transition-colors cursor-pointer ${item.isLocked
                                          ? 'hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400'
                                          : 'hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400'
                                          }`}
                                      >
                                        {item.isLocked ? (
                                          <Unlock className="h-4 w-4" />
                                        ) : (
                                          <Lock className="h-4 w-4" />
                                        )}
                                      </button>
                                    </>
                                  )}
                                  {canArchiveUser && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setArchivingUserTarget(item)
                                      }
                                      title={`Archive ${item.username}`}
                                      aria-label={`Archive ${item.username}`}
                                      className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400 cursor-pointer"
                                    >
                                      <Archive className="h-4 w-4" />
                                    </button>
                                  )}
                                  {canDeleteUser && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDeletingUserTarget(item)
                                      }
                                      title={`Delete ${item.username}`}
                                      aria-label={`Delete ${item.username}`}
                                      className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-600 cursor-pointer"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  itemCount={totalUsersCount}
                  currentPage={currentPage}
                  itemsPerPage={itemsPerPage}
                  onPageChange={(nextPage) => {
                    setUsersLoading(true);
                    setCurrentPage(nextPage);
                  }}
                  onItemsPerPageChange={(value) => {
                    setUsersLoading(true);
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
                {rolesLoading
                  ? 'Loading roles...'
                  : `${roles.length} ${roles.length === 1 ? 'role' : 'roles'}`}
              </p>
            </div>

            {rolesLoading ? (
              <div className="grid gap-3 md:grid-cols-2">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-32 animate-pulse rounded-lg border border-border bg-muted/40"
                  />
                ))}
              </div>
            ) : roles.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 text-center">
                <Shield className="h-7 w-7 text-muted-foreground/60" />
                <p className="mt-2 text-sm font-medium text-foreground">
                  No active roles found
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Create a role to configure permissions for your team.
                </p>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {roles.map((role) => {
                  const isCurrentRole =
                    currentRole?.toLowerCase() === role.name.toLowerCase();
                  const isAdministrator =
                    role.isSystemAdmin || role.name === 'Administrator';
                  const permissionModuleNames = role.permissions
                    .filter((permission) => permission.actions.length > 0)
                    .map(
                      (permission) =>
                        permissionModules.find(
                          (module) => module.id === permission.module
                        )?.name ?? permission.module
                    );
                  const visiblePermissionModules = permissionModuleNames.slice(
                    0,
                    4
                  );
                  const additionalModuleCount =
                    permissionModuleNames.length -
                    visiblePermissionModules.length;

                  return (
                    <article
                      key={role.roleId}
                      title={`Permissions: ${permissionModuleNames.join(', ')}`}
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
                          <span className="text-xs text-muted-foreground">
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
                            className="cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => viewUsersInRole(role.name)}
                          title={`View users in ${role.name}`}
                          aria-label={`View users in ${role.name}`}
                          className="cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <Users className="h-4 w-4" />
                        </button>
                        {!isCurrentRole && !isAdministrator && (
                          <>
                            <button
                              type="button"
                              onClick={() => setArchivingRoleTarget(role)}
                              title={`Archive ${role.name}`}
                              aria-label={`Archive ${role.name}`}
                              className="cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400"
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingRoleTarget(role)}
                              title={`Delete ${role.name}`}
                              aria-label={`Delete ${role.name}`}
                              className="cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      <BaseModal
        isOpen={roleModalOpen}
        onClose={() => {
          if (!savingRole) setRoleModalOpen(false);
        }}
        title={editingRole ? 'Edit Role' : 'Add Role'}
        maxWidth="5xl"
      >
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            void saveRole();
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
              disabled={savingRole}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600"
            />
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-foreground">
              Permissions
            </legend>
            <div className="max-h-[55vh] overflow-y-auto rounded-lg border border-border">
              <div className="divide-y divide-border/70">
                {permissionModules.map((module) => {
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
                            checked={
                              module.actions.length > 0 &&
                              selectedCount === module.actions.length
                            }
                            ref={(element) => {
                              if (element) {
                                element.indeterminate =
                                  selectedCount > 0 &&
                                  selectedCount < module.actions.length;
                              }
                            }}
                            onChange={() => toggleRoleModule(module.id)}
                            disabled={savingRole}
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
                              disabled={savingRole}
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
              disabled={savingRole}
              className="h-9 cursor-pointer rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRole}
              className="h-9 cursor-pointer rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {savingRole ? 'Saving...' : 'Save Role'}
            </button>
          </div>
        </form>
      </BaseModal>

      <BaseModal
        isOpen={archivingRoleTarget !== null}
        onClose={() => {
          if (!archivingRole) setArchivingRoleTarget(null);
        }}
        title="Archive Role"
        maxWidth="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Archive{' '}
            <span className="font-semibold text-foreground">
              {archivingRoleTarget?.name}
            </span>
            ? Archived roles are removed from active user management and cannot
            be assigned to new users.
          </p>
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setArchivingRoleTarget(null)}
              disabled={archivingRole}
              className="h-9 cursor-pointer rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void confirmArchiveRole()}
              disabled={archivingRole}
              className="h-9 cursor-pointer rounded-lg bg-amber-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
            >
              {archivingRole ? 'Archiving...' : 'Archive Role'}
            </button>
          </div>
        </div>
      </BaseModal>

      <BaseModal
        isOpen={deletingRoleTarget !== null}
        onClose={() => {
          if (!deletingRole) setDeletingRoleTarget(null);
        }}
        title="Delete Role"
        maxWidth="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Move{' '}
            <span className="font-semibold text-foreground">
              {deletingRoleTarget?.name}
            </span>{' '}
            to the Deleted Folder? You can still restore it or permanently
            delete it from the Deleted Folder later.
          </p>
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setDeletingRoleTarget(null)}
              disabled={deletingRole}
              className="h-9 cursor-pointer rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void confirmDeleteRole()}
              disabled={deletingRole}
              className="h-9 cursor-pointer rounded-lg bg-red-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
            >
              {deletingRole ? 'Deleting...' : 'Move to Trash'}
            </button>
          </div>
        </div>
      </BaseModal>

      <BaseModal
        isOpen={userModalOpen}
        onClose={() => {
          if (!savingUser) setUserModalOpen(false);
        }}
        title={editingUser ? 'Edit User' : 'Add User'}
        maxWidth="lg"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void saveUser();
          }}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="user-full-name"
                className="text-sm font-medium text-foreground"
              >
                Full Name <span className="text-red-500">*</span>
              </label>
              <span className="text-xs text-muted-foreground tabular-nums">
                {userFullName.length}/120
              </span>
            </div>
            <input
              id="user-full-name"
              type="text"
              value={userFullName}
              onChange={(event) => {
                setUserFullName(event.target.value);
                setUserFormError(null);
              }}
              maxLength={120}
              placeholder="e.g. Juan Dela Cruz"
              autoFocus
              disabled={savingUser}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="user-username"
                className="text-sm font-medium text-foreground"
              >
                Username <span className="text-red-500">*</span>
              </label>
              <input
                id="user-username"
                type="text"
                value={userUsername}
                onChange={(event) => {
                  setUserUsername(event.target.value);
                  setUserFormError(null);
                }}
                maxLength={50}
                placeholder="e.g. cashier01"
                disabled={savingUser}
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="user-role"
                className="text-sm font-medium text-foreground"
              >
                Role <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <select
                  id="user-role"
                  value={userRoleId}
                  onChange={(event) => {
                    setUserRoleId(event.target.value);
                    setUserFormError(null);
                  }}
                  disabled={savingUser}
                  className="h-10 w-full cursor-pointer appearance-none rounded-lg border border-input bg-background pl-3 pr-8 text-sm text-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600"
                >
                  <option value="" disabled>
                    Select a role
                  </option>
                  {roles.map((role) => (
                    <option key={role.roleId} value={role.roleId}>
                      {role.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="user-email"
              className="text-sm font-medium text-foreground"
            >
              Email{' '}
              {editingUser ? (
                <span className="text-xs font-normal text-muted-foreground">
                  (Optional)
                </span>
              ) : (
                <span className="text-red-500">*</span>
              )}
            </label>
            <input
              id="user-email"
              type="email"
              value={userEmail}
              onChange={(event) => {
                setUserEmail(event.target.value);
                setUserFormError(null);
              }}
              maxLength={255}
              placeholder="e.g. juan@gmail.com"
              disabled={savingUser}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600"
            />
            {!editingUser && (
              <p className="text-xs text-muted-foreground">
                A temporary password will be automatically generated and sent to
                this email. The user will be required to change it on first
                sign-in.
              </p>
            )}
          </div>

          {userFormError && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {userFormError}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setUserModalOpen(false)}
              disabled={savingUser}
              className="h-9 cursor-pointer rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingUser}
              className="h-9 cursor-pointer rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {savingUser
                ? 'Saving...'
                : editingUser
                  ? 'Save Changes'
                  : 'Create User'}
            </button>
          </div>
        </form>
      </BaseModal>

      <BaseModal
        isOpen={archivingUserTarget !== null}
        onClose={() => {
          if (!archivingUser) setArchivingUserTarget(null);
        }}
        title="Archive User"
        maxWidth="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Archive{' '}
            <span className="font-semibold text-foreground">
              {archivingUserTarget?.fullName} ({archivingUserTarget?.username})
            </span>
            ? Archived users can no longer sign in and will be moved out of the
            active users list.
          </p>
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setArchivingUserTarget(null)}
              disabled={archivingUser}
              className="h-9 cursor-pointer rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void confirmArchiveUser()}
              disabled={archivingUser}
              className="h-9 cursor-pointer rounded-lg bg-amber-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
            >
              {archivingUser ? 'Archiving...' : 'Archive User'}
            </button>
          </div>
        </div>
      </BaseModal>

      <BaseModal
        isOpen={deletingUserTarget !== null}
        onClose={() => {
          if (!deletingUser) setDeletingUserTarget(null);
        }}
        title="Delete User"
        maxWidth="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Move{' '}
            <span className="font-semibold text-foreground">
              {deletingUserTarget?.fullName} ({deletingUserTarget?.username})
            </span>{' '}
            to the Deleted Folder? Their account will be deactivated immediately
            and removed from active users.
          </p>
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setDeletingUserTarget(null)}
              disabled={deletingUser}
              className="h-9 cursor-pointer rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void confirmDeleteUser()}
              disabled={deletingUser}
              className="h-9 cursor-pointer rounded-lg bg-red-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
            >
              {deletingUser ? 'Deleting...' : 'Move to Trash'}
            </button>
          </div>
        </div>
      </BaseModal>

      <BaseModal
        isOpen={resetPasswordTarget !== null}
        onClose={() => {
          if (!resettingPassword) setResetPasswordTarget(null);
        }}
        title="Reset Password"
        maxWidth="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Generate a new temporary password for{' '}
            <span className="font-semibold text-foreground">
              {resetPasswordTarget?.fullName} ({resetPasswordTarget?.username})
            </span>
            ? It will be emailed to{' '}
            <span className="font-medium text-foreground">
              {resetPasswordTarget?.email || 'their registered email'}
            </span>{' '}
            and they will be required to set a new password on their next login.
          </p>
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setResetPasswordTarget(null)}
              disabled={resettingPassword}
              className="h-9 cursor-pointer rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void confirmResetPassword()}
              disabled={resettingPassword}
              className="h-9 cursor-pointer rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {resettingPassword ? 'Sending...' : 'Send Temporary Password'}
            </button>
          </div>
        </div>
      </BaseModal>

      <BaseModal
        isOpen={lockToggleTarget !== null}
        onClose={() => {
          if (!togglingLock) setLockToggleTarget(null);
        }}
        title={
          lockToggleTarget?.isLocked ? 'Unlock Account' : 'Lock Account'
        }
        maxWidth="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {lockToggleTarget?.isLocked ? (
              <>
                Unlock{' '}
                <span className="font-semibold text-foreground">
                  {lockToggleTarget.fullName} ({lockToggleTarget.username})
                </span>
                ? This will restore their sign-in access and reset their failed
                login attempts.
              </>
            ) : (
              <>
                Lock{' '}
                <span className="font-semibold text-foreground">
                  {lockToggleTarget?.fullName} ({lockToggleTarget?.username})
                </span>
                ? They will be signed out immediately and blocked from logging
                in until unlocked by an administrator.
              </>
            )}
          </p>
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setLockToggleTarget(null)}
              disabled={togglingLock}
              className="h-9 cursor-pointer rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void confirmToggleLockUser()}
              disabled={togglingLock}
              className={`h-9 cursor-pointer rounded-lg px-4 text-xs font-semibold text-white transition-colors disabled:opacity-50 ${lockToggleTarget?.isLocked
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-red-600 hover:bg-red-700'
                }`}
            >
              {togglingLock
                ? lockToggleTarget?.isLocked
                  ? 'Unlocking...'
                  : 'Locking...'
                : lockToggleTarget?.isLocked
                  ? 'Unlock Account'
                  : 'Lock Account'}
            </button>
          </div>
        </div>
      </BaseModal>
    </div>
  );
}
