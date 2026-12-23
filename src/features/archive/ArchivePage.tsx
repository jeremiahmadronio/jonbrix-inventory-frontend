import { useEffect, useState } from 'react';
import {
  Archive,
  Clock,
  FileText,
  History,
  Package,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  Truck,
  Users,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  BaseModal,
  TablePagination,
  TableSkeleton,
  type TableSkeletonColumn,
} from '../../components/ui';
import {
  archiveApi,
  type ArchivedCustomerReturnItem,
  type ArchivedInventoryItem,
  type ArchivedMechanicItem,
  type ArchivedOrderItem,
  type ArchivedProductItem,
  type ArchivedRoleItem,
  type ArchivedSupplierItem,
  type ArchivedSupplierReturnItem,
  type ArchivedUserItem,
  type ArchiveStage,
} from '../../config/api/archive.api';
import { usePermissions } from '../../hooks/usePermissions';

type ArchiveView = 'archive' | 'trash';
type ArchiveCategoryId =
  | 'inventory'
  | 'products'
  | 'suppliers'
  | 'orders'
  | 'supplier-returns'
  | 'customer-returns'
  | 'services'
  | 'users'
  | 'roles';

type PendingAction = {
  entity:
  | 'inventory'
  | 'products'
  | 'suppliers'
  | 'orders'
  | 'supplier-returns'
  | 'customer-returns'
  | 'services'
  | 'service-catalog'
  | 'users'
  | 'roles';
  kind: 'restore' | 'archive' | 'trash' | 'delete';
  id: number;
  name: string;
  code?: string;
};

const ARCHIVE_CATEGORIES: {
  id: ArchiveCategoryId;
  label: string;
  icon: LucideIcon;
}[] = [
    { id: 'inventory', label: 'Inventory', icon: History },
    { id: 'products', label: 'Products (Master)', icon: Package },
    { id: 'suppliers', label: 'Suppliers', icon: Truck },
    { id: 'orders', label: 'Orders', icon: FileText },
    { id: 'supplier-returns', label: 'Supplier Returns', icon: Archive },
    { id: 'customer-returns', label: 'Customer Returns', icon: RotateCcw },
    { id: 'services', label: 'Services', icon: Wrench },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'roles', label: 'Roles', icon: Shield },
  ];

const DELETE_SCHEDULE_OPTIONS = [
  { days: 7, label: '7 days', description: 'After one week' },
  { days: 14, label: '14 days', description: 'After two weeks' },
  { days: 30, label: '30 days', description: 'Recommended' },
  { days: 60, label: '60 days', description: 'After two months' },
  { days: 90, label: '90 days', description: 'After three months' },
  { days: 0, label: 'Never', description: 'Until manually deleted' },
] as const;

const INVENTORY_ARCHIVE_COLUMNS: TableSkeletonColumn[] = [
  { header: 'SKU', widthClass: 'w-28' },
  { header: 'Product Name', widthClass: 'w-44' },
  { header: 'Category', widthClass: 'w-28' },
  { header: 'Supplier', widthClass: 'w-32' },
  { header: 'Stock', align: 'right', widthClass: 'w-20' },
  { header: 'Archived Date', widthClass: 'w-32' },
  { header: 'Actions', align: 'right', widthClass: 'w-20' },
];

const PRODUCT_ARCHIVE_COLUMNS: TableSkeletonColumn[] = [
  { header: 'SKU', widthClass: 'w-28' },
  { header: 'Product Name', widthClass: 'w-44' },
  { header: 'Category', widthClass: 'w-28' },
  { header: 'Supplier', widthClass: 'w-32' },
  { header: 'Unit Cost', align: 'right', widthClass: 'w-24' },
  { header: 'POS Price', align: 'right', widthClass: 'w-24' },
  { header: 'Archived Date', widthClass: 'w-32' },
  { header: 'Actions', align: 'right', widthClass: 'w-20' },
];

const SUPPLIER_ARCHIVE_COLUMNS: TableSkeletonColumn[] = [
  { header: 'Supplier Name', widthClass: 'w-44' },
  { header: 'Contact Number', widthClass: 'w-32' },
  { header: 'Email', widthClass: 'w-44' },
  { header: 'Address', widthClass: 'w-48' },
  { header: 'Date Added', widthClass: 'w-32' },
  { header: 'Actions', align: 'right', widthClass: 'w-20' },
];

const ORDER_ARCHIVE_COLUMNS: TableSkeletonColumn[] = [
  { header: 'Order ID', widthClass: 'w-28' },
  { header: 'Supplier', widthClass: 'w-44' },
  { header: 'Expected Delivery', widthClass: 'w-32' },
  { header: 'Total Items', align: 'right', widthClass: 'w-24' },
  { header: 'Created Date', widthClass: 'w-32' },
  { header: 'Actions', align: 'right', widthClass: 'w-20' },
];

const SUPPLIER_RETURN_ARCHIVE_COLUMNS: TableSkeletonColumn[] = [
  { header: 'Return ID', widthClass: 'w-28' },
  { header: 'Supplier', widthClass: 'w-40' },
  { header: 'Total Items', align: 'right', widthClass: 'w-24' },
  { header: 'Reason', widthClass: 'w-48' },
  { header: 'Created Date', widthClass: 'w-32' },
  { header: 'Actions', align: 'right', widthClass: 'w-20' },
];

const CUSTOMER_RETURN_ARCHIVE_COLUMNS: TableSkeletonColumn[] = [
  { header: 'RMA Number', widthClass: 'w-28' },
  { header: 'Invoice', widthClass: 'w-28' },
  { header: 'Type', widthClass: 'w-28' },
  { header: 'Total Items', align: 'right', widthClass: 'w-20' },
  { header: 'Refund Amount', align: 'right', widthClass: 'w-28' },
  { header: 'Return Date', widthClass: 'w-32' },
  { header: 'Actions', align: 'right', widthClass: 'w-20' },
];

const SERVICE_ARCHIVE_COLUMNS: TableSkeletonColumn[] = [
  { header: 'ID / Code', widthClass: 'w-28' },
  { header: 'Type', widthClass: 'w-24' },
  { header: 'Name', widthClass: 'w-48' },
  { header: 'Status', widthClass: 'w-32' },
  { header: 'Actions', align: 'right', widthClass: 'w-20' },
];

const USER_ARCHIVE_COLUMNS: TableSkeletonColumn[] = [
  { header: 'User ID', widthClass: 'w-24' },
  { header: 'Username', widthClass: 'w-28' },
  { header: 'Full Name', widthClass: 'w-40' },
  { header: 'Email', widthClass: 'w-44' },
  { header: 'Role', widthClass: 'w-28' },
  { header: 'Status', widthClass: 'w-24' },
  { header: 'Actions', align: 'right', widthClass: 'w-20' },
];

const ROLE_ARCHIVE_COLUMNS: TableSkeletonColumn[] = [
  { header: 'Role Name', widthClass: 'w-36' },
  { header: 'Description', widthClass: 'w-56' },
  { header: 'Permissions', align: 'right', widthClass: 'w-28' },
  { header: 'Status', widthClass: 'w-24' },
  { header: 'Actions', align: 'right', widthClass: 'w-20' },
];

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatCurrency(amount: number | null | undefined): string {
  return `₱${Number(amount ?? 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function ArchivePage() {
  const { can } = usePermissions();
  const canRestoreArchive = can('archive', 'restore-archive');
  const canMoveToTrash = can('archive', 'move-to-trash');
  const canPermanentDelete = can('archive', 'permanent-delete');

  const [view, setView] = useState<ArchiveView>('archive');
  const [category, setCategory] = useState<ArchiveCategoryId>('inventory');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Inventory archive table state
  const [inventoryItems, setInventoryItems] = useState<ArchivedInventoryItem[]>(
    []
  );
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const [inventoryTotal, setInventoryTotal] = useState(0);

  // Products archive table state
  const [productItems, setProductItems] = useState<ArchivedProductItem[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsTotal, setProductsTotal] = useState(0);

  // Suppliers archive table state
  const [supplierItems, setSupplierItems] = useState<ArchivedSupplierItem[]>(
    []
  );
  const [suppliersLoading, setSuppliersLoading] = useState(false);
  const [suppliersTotal, setSuppliersTotal] = useState(0);

  // Orders archive table state
  const [orderItems, setOrderItems] = useState<ArchivedOrderItem[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersTotal, setOrdersTotal] = useState(0);

  // Supplier Returns archive table state
  const [supplierReturnItems, setSupplierReturnItems] = useState<
    ArchivedSupplierReturnItem[]
  >([]);
  const [supplierReturnsLoading, setSupplierReturnsLoading] = useState(false);
  const [supplierReturnsTotal, setSupplierReturnsTotal] = useState(0);

  // Customer Returns archive table state
  const [customerReturnItems, setCustomerReturnItems] = useState<
    ArchivedCustomerReturnItem[]
  >([]);
  const [customerReturnsLoading, setCustomerReturnsLoading] = useState(false);
  const [customerReturnsTotal, setCustomerReturnsTotal] = useState(0);

  // Services (Mechanics) archive table state
  const [serviceItems, setServiceItems] = useState<ArchivedMechanicItem[]>([]);
  const [servicesLoading, setServicesLoading] = useState(false);
  const [servicesTotal, setServicesTotal] = useState(0);

  // Users archive table state
  const [userItems, setUserItems] = useState<ArchivedUserItem[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersTotal, setUsersTotal] = useState(0);

  // Roles archive table state
  const [roleItems, setRoleItems] = useState<ArchivedRoleItem[]>([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [rolesTotal, setRolesTotal] = useState(0);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [refreshTick, setRefreshTick] = useState(0);

  // Action confirmation modal state
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null
  );
  const [actionSubmitting, setActionSubmitting] = useState(false);

  // Auto-delete retention state
  const [autoDeleteDays, setAutoDeleteDays] = useState(30);
  const [deleteScheduleOpen, setDeleteScheduleOpen] = useState(false);
  const [draftDeleteDays, setDraftDeleteDays] = useState('30');
  const [deleteScheduleError, setDeleteScheduleError] = useState<string | null>(
    null
  );
  const [savingSchedule, setSavingSchedule] = useState(false);

  const isTrash = view === 'trash';
  const stage: ArchiveStage = isTrash ? 'Deleted' : 'Archived';
  const EmptyIcon = isTrash ? Trash2 : Archive;
  const selectedCategory =
    ARCHIVE_CATEGORIES.find((item) => item.id === category) ??
    ARCHIVE_CATEGORIES[0];

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
      setCurrentPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  // Load auto-delete retention setting
  useEffect(() => {
    let cancelled = false;
    const loadRetention = async () => {
      try {
        const res = await archiveApi.getRetention();
        if (!cancelled && res.data) {
          setAutoDeleteDays(res.data.retentionDays);
        }
      } catch {
        // Keep default 30 days on transient error
      }
    };
    void loadRetention();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load archived / deleted inventory when inventory tab is active
  useEffect(() => {
    if (category !== 'inventory') return;
    let cancelled = false;
    const loadInventory = async () => {
      try {
        const res = await archiveApi.listInventory({
          stage,
          page: currentPage,
          size: itemsPerPage,
          search: debouncedSearch || undefined,
        });
        if (!cancelled && res.data) {
          setInventoryItems(res.data.items);
          setInventoryTotal(res.data.totalItems);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load archived inventory items.');
        }
      } finally {
        if (!cancelled) {
          setInventoryLoading(false);
        }
      }
    };
    void loadInventory();
    return () => {
      cancelled = true;
    };
  }, [category, stage, currentPage, itemsPerPage, debouncedSearch, refreshTick]);

  // Load archived / deleted products when products tab is active
  useEffect(() => {
    if (category !== 'products') return;
    let cancelled = false;
    const loadProducts = async () => {
      try {
        const res = await archiveApi.listProducts({
          stage,
          page: currentPage,
          size: itemsPerPage,
          search: debouncedSearch || undefined,
        });
        if (!cancelled && res.data) {
          setProductItems(res.data.items);
          setProductsTotal(res.data.totalItems);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load archived products.');
        }
      } finally {
        if (!cancelled) {
          setProductsLoading(false);
        }
      }
    };
    void loadProducts();
    return () => {
      cancelled = true;
    };
  }, [category, stage, currentPage, itemsPerPage, debouncedSearch, refreshTick]);

  // Load archived / deleted suppliers when suppliers tab is active
  useEffect(() => {
    if (category !== 'suppliers') return;
    let cancelled = false;
    const loadSuppliers = async () => {
      try {
        const res = await archiveApi.listSuppliers({
          stage,
          page: currentPage,
          size: itemsPerPage,
          search: debouncedSearch || undefined,
        });
        if (!cancelled && res.data) {
          setSupplierItems(res.data.items);
          setSuppliersTotal(res.data.totalItems);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load archived suppliers.');
        }
      } finally {
        if (!cancelled) {
          setSuppliersLoading(false);
        }
      }
    };
    void loadSuppliers();
    return () => {
      cancelled = true;
    };
  }, [category, stage, currentPage, itemsPerPage, debouncedSearch, refreshTick]);

  // Load archived / deleted orders when orders tab is active
  useEffect(() => {
    if (category !== 'orders') return;
    let cancelled = false;
    const loadOrders = async () => {
      try {
        const res = await archiveApi.listOrders({
          stage,
          page: currentPage,
          size: itemsPerPage,
          search: debouncedSearch || undefined,
        });
        if (!cancelled && res.data) {
          setOrderItems(res.data.items);
          setOrdersTotal(res.data.totalItems);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load archived orders.');
        }
      } finally {
        if (!cancelled) {
          setOrdersLoading(false);
        }
      }
    };
    void loadOrders();
    return () => {
      cancelled = true;
    };
  }, [category, stage, currentPage, itemsPerPage, debouncedSearch, refreshTick]);

  // Load archived / deleted supplier returns when supplier-returns tab is active
  useEffect(() => {
    if (category !== 'supplier-returns') return;
    let cancelled = false;
    const loadSupplierReturns = async () => {
      try {
        const res = await archiveApi.listSupplierReturns({
          stage,
          page: currentPage,
          size: itemsPerPage,
          search: debouncedSearch || undefined,
        });
        if (!cancelled && res.data) {
          setSupplierReturnItems(res.data.items);
          setSupplierReturnsTotal(res.data.totalItems);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load archived supplier returns.');
        }
      } finally {
        if (!cancelled) {
          setSupplierReturnsLoading(false);
        }
      }
    };
    void loadSupplierReturns();
    return () => {
      cancelled = true;
    };
  }, [category, stage, currentPage, itemsPerPage, debouncedSearch, refreshTick]);

  // Load archived / deleted customer returns when customer-returns tab is active
  useEffect(() => {
    if (category !== 'customer-returns') return;
    let cancelled = false;
    const loadCustomerReturns = async () => {
      try {
        const res = await archiveApi.listCustomerReturns({
          stage,
          page: currentPage,
          size: itemsPerPage,
          search: debouncedSearch || undefined,
        });
        if (!cancelled && res.data) {
          setCustomerReturnItems(res.data.items);
          setCustomerReturnsTotal(res.data.totalItems);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load archived customer returns.');
        }
      } finally {
        if (!cancelled) {
          setCustomerReturnsLoading(false);
        }
      }
    };
    void loadCustomerReturns();
    return () => {
      cancelled = true;
    };
  }, [category, stage, currentPage, itemsPerPage, debouncedSearch, refreshTick]);

  // Load archived / deleted services (mechanics) when services tab is active
  useEffect(() => {
    if (category !== 'services') return;
    let cancelled = false;
    const loadServices = async () => {
      try {
        const res = await archiveApi.listServices({
          stage,
          page: currentPage,
          size: itemsPerPage,
          search: debouncedSearch || undefined,
        });
        if (!cancelled && res.data) {
          setServiceItems(res.data.items);
          setServicesTotal(res.data.totalItems);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load archived services.');
        }
      } finally {
        if (!cancelled) {
          setServicesLoading(false);
        }
      }
    };
    void loadServices();
    return () => {
      cancelled = true;
    };
  }, [category, stage, currentPage, itemsPerPage, debouncedSearch, refreshTick]);

  // Load archived / deleted users when users tab is active
  useEffect(() => {
    if (category !== 'users') return;
    let cancelled = false;
    const loadUsers = async () => {
      try {
        const res = await archiveApi.listUsers({
          stage,
          page: currentPage,
          size: itemsPerPage,
          search: debouncedSearch || undefined,
        });
        if (!cancelled && res.data) {
          setUserItems(res.data.items);
          setUsersTotal(res.data.totalItems);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load archived users.');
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
  }, [category, stage, currentPage, itemsPerPage, debouncedSearch, refreshTick]);

  // Load archived / deleted roles when roles tab is active
  useEffect(() => {
    if (category !== 'roles') return;
    let cancelled = false;
    const loadRoles = async () => {
      try {
        const res = await archiveApi.listRoles({
          stage,
          page: currentPage,
          size: itemsPerPage,
          search: debouncedSearch || undefined,
        });
        if (!cancelled && res.data) {
          setRoleItems(res.data.items);
          setRolesTotal(res.data.totalItems);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to load archived roles.');
        }
      } finally {
        if (!cancelled) {
          setRolesLoading(false);
        }
      }
    };
    void loadRoles();
    return () => {
      cancelled = true;
    };
  }, [category, stage, currentPage, itemsPerPage, debouncedSearch, refreshTick]);

  const handleViewChange = (nextView: ArchiveView) => {
    if (nextView === view) return;
    if (category === 'inventory') {
      setInventoryLoading(true);
    } else if (category === 'products') {
      setProductsLoading(true);
    } else if (category === 'suppliers') {
      setSuppliersLoading(true);
    } else if (category === 'orders') {
      setOrdersLoading(true);
    } else if (category === 'supplier-returns') {
      setSupplierReturnsLoading(true);
    } else if (category === 'customer-returns') {
      setCustomerReturnsLoading(true);
    } else if (category === 'services') {
      setServicesLoading(true);
    } else if (category === 'users') {
      setUsersLoading(true);
    } else if (category === 'roles') {
      setRolesLoading(true);
    }
    setView(nextView);
    setCurrentPage(1);
  };

  const handleCategoryChange = (nextCategory: ArchiveCategoryId) => {
    if (nextCategory === category) return;
    if (nextCategory === 'inventory') {
      setInventoryLoading(true);
    } else if (nextCategory === 'products') {
      setProductsLoading(true);
    } else if (nextCategory === 'suppliers') {
      setSuppliersLoading(true);
    } else if (nextCategory === 'orders') {
      setOrdersLoading(true);
    } else if (nextCategory === 'supplier-returns') {
      setSupplierReturnsLoading(true);
    } else if (nextCategory === 'customer-returns') {
      setCustomerReturnsLoading(true);
    } else if (nextCategory === 'services') {
      setServicesLoading(true);
    } else if (nextCategory === 'users') {
      setUsersLoading(true);
    } else if (nextCategory === 'roles') {
      setRolesLoading(true);
    }
    setCategory(nextCategory);
    setSearchTerm('');
    setDebouncedSearch('');
    setCurrentPage(1);
  };

  const saveDeleteSchedule = async () => {
    const days = Number(draftDeleteDays);
    if (
      draftDeleteDays.trim() === '' ||
      !Number.isInteger(days) ||
      days < 0 ||
      days > 3650
    ) {
      setDeleteScheduleError(
        'Enter a whole number between 0 and 3650 (0 means never).'
      );
      return;
    }

    try {
      setSavingSchedule(true);
      const res = await archiveApi.updateRetention(days);
      const savedDays = res.data?.retentionDays ?? days;
      setAutoDeleteDays(savedDays);
      setDeleteScheduleError(null);
      setDeleteScheduleOpen(false);
      toast.success(
        savedDays === 0
          ? 'Auto-delete disabled (manual deletion only).'
          : `Auto-delete schedule set to ${savedDays} days.`
      );
      if (isTrash) {
        if (category === 'inventory') {
          setInventoryLoading(true);
          setRefreshTick((t) => t + 1);
        } else if (category === 'products') {
          setProductsLoading(true);
          setRefreshTick((t) => t + 1);
        } else if (category === 'suppliers') {
          setSuppliersLoading(true);
          setRefreshTick((t) => t + 1);
        } else if (category === 'orders') {
          setOrdersLoading(true);
          setRefreshTick((t) => t + 1);
        } else if (category === 'supplier-returns') {
          setSupplierReturnsLoading(true);
          setRefreshTick((t) => t + 1);
        } else if (category === 'customer-returns') {
          setCustomerReturnsLoading(true);
          setRefreshTick((t) => t + 1);
        } else if (category === 'services') {
          setServicesLoading(true);
          setRefreshTick((t) => t + 1);
        } else if (category === 'users') {
          setUsersLoading(true);
          setRefreshTick((t) => t + 1);
        } else if (category === 'roles') {
          setRolesLoading(true);
          setRefreshTick((t) => t + 1);
        }
      }
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Failed to update auto-delete schedule.'
      );
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    const { entity, kind, id, name } = pendingAction;
    if (kind === 'restore' && !canRestoreArchive) {
      toast.error('You do not have permission to restore items.');
      setPendingAction(null);
      return;
    }
    if ((kind === 'trash' || kind === 'archive') && !canMoveToTrash) {
      toast.error('You do not have permission to move items between Archive and Deleted Folder.');
      setPendingAction(null);
      return;
    }
    if (kind === 'delete' && !canPermanentDelete) {
      toast.error('You do not have permission to permanently delete items.');
      setPendingAction(null);
      return;
    }
    try {
      setActionSubmitting(true);
      if (entity === 'inventory') {
        if (kind === 'restore') {
          await archiveApi.restoreInventory(id);
          toast.success(`Restored "${name}" to active inventory.`);
        } else if (kind === 'archive') {
          await archiveApi.moveInventoryToArchive(id);
          toast.success(`Moved "${name}" to Archive.`);
        } else if (kind === 'trash') {
          await archiveApi.moveInventoryToTrash(id);
          toast.success(`Moved "${name}" to Deleted Folder.`);
        } else {
          await archiveApi.permanentDeleteInventory(id);
          toast.success(`Permanently deleted "${name}".`);
        }
        setPendingAction(null);
        setInventoryLoading(true);
        setRefreshTick((t) => t + 1);
      } else if (entity === 'products') {
        if (kind === 'restore') {
          await archiveApi.restoreProduct(id);
          toast.success(`Restored "${name}" to active products.`);
        } else if (kind === 'archive') {
          await archiveApi.moveProductToArchive(id);
          toast.success(`Moved "${name}" to Archive.`);
        } else if (kind === 'trash') {
          await archiveApi.moveProductToTrash(id);
          toast.success(`Moved "${name}" to Deleted Folder.`);
        } else {
          await archiveApi.permanentDeleteProduct(id);
          toast.success(`Permanently deleted "${name}".`);
        }
        setPendingAction(null);
        setProductsLoading(true);
        setRefreshTick((t) => t + 1);
      } else if (entity === 'suppliers') {
        if (kind === 'restore') {
          await archiveApi.restoreSupplier(id);
          toast.success(`Restored "${name}" to active suppliers.`);
        } else if (kind === 'archive') {
          await archiveApi.moveSupplierToArchive(id);
          toast.success(`Moved "${name}" to Archive.`);
        } else if (kind === 'trash') {
          await archiveApi.moveSupplierToTrash(id);
          toast.success(`Moved "${name}" to Deleted Folder.`);
        } else {
          await archiveApi.permanentDeleteSupplier(id);
          toast.success(`Permanently deleted "${name}".`);
        }
        setPendingAction(null);
        setSuppliersLoading(true);
        setRefreshTick((t) => t + 1);
      } else if (entity === 'orders') {
        if (kind === 'restore') {
          await archiveApi.restoreOrder(id);
          toast.success(`Restored order ${name} to active orders.`);
        } else if (kind === 'archive') {
          await archiveApi.moveOrderToArchive(id);
          toast.success(`Moved order ${name} to Archive.`);
        } else if (kind === 'trash') {
          await archiveApi.moveOrderToTrash(id);
          toast.success(`Moved order ${name} to Deleted Folder.`);
        } else {
          await archiveApi.permanentDeleteOrder(id);
          toast.success(`Permanently deleted order ${name}.`);
        }
        setPendingAction(null);
        setOrdersLoading(true);
        setRefreshTick((t) => t + 1);
      } else if (entity === 'supplier-returns') {
        if (kind === 'restore') {
          await archiveApi.restoreSupplierReturn(id);
          toast.success(`Restored supplier return ${name}.`);
        } else if (kind === 'archive') {
          await archiveApi.moveSupplierReturnToArchive(id);
          toast.success(`Moved supplier return ${name} to Archive.`);
        } else if (kind === 'trash') {
          await archiveApi.moveSupplierReturnToTrash(id);
          toast.success(`Moved supplier return ${name} to Deleted Folder.`);
        } else {
          await archiveApi.permanentDeleteSupplierReturn(id);
          toast.success(`Permanently deleted supplier return ${name}.`);
        }
        setPendingAction(null);
        setSupplierReturnsLoading(true);
        setRefreshTick((t) => t + 1);
      } else if (entity === 'customer-returns') {
        if (kind === 'restore') {
          await archiveApi.restoreCustomerReturn(id);
          toast.success(`Restored customer return ${name}.`);
        } else if (kind === 'archive') {
          await archiveApi.moveCustomerReturnToArchive(id);
          toast.success(`Moved customer return ${name} to Archive.`);
        } else if (kind === 'trash') {
          await archiveApi.moveCustomerReturnToTrash(id);
          toast.success(`Moved customer return ${name} to Deleted Folder.`);
        } else {
          await archiveApi.permanentDeleteCustomerReturn(id);
          toast.success(`Permanently deleted customer return ${name}.`);
        }
        setPendingAction(null);
        setCustomerReturnsLoading(true);
        setRefreshTick((t) => t + 1);
      } else if (entity === 'services') {
        if (kind === 'restore') {
          await archiveApi.restoreService(id);
          toast.success(`Restored mechanic "${name}" to active services.`);
        } else if (kind === 'archive') {
          await archiveApi.moveServiceToArchive(id);
          toast.success(`Moved mechanic "${name}" to Archive.`);
        } else if (kind === 'trash') {
          await archiveApi.moveServiceToTrash(id);
          toast.success(`Moved mechanic "${name}" to Deleted Folder.`);
        } else {
          await archiveApi.permanentDeleteService(id);
          toast.success(`Permanently deleted mechanic "${name}".`);
        }
        setPendingAction(null);
        setServicesLoading(true);
        setRefreshTick((t) => t + 1);
      } else if (entity === 'service-catalog') {
        if (kind === 'restore') {
          await archiveApi.restoreServiceCatalogItem(id);
          toast.success(`Restored service "${name}" to active catalog.`);
        } else if (kind === 'archive') {
          await archiveApi.moveServiceCatalogItemToArchive(id);
          toast.success(`Moved service "${name}" to Archive.`);
        } else if (kind === 'trash') {
          await archiveApi.moveServiceCatalogItemToTrash(id);
          toast.success(`Moved service "${name}" to Deleted Folder.`);
        } else {
          await archiveApi.permanentDeleteServiceCatalogItem(id);
          toast.success(`Permanently deleted service "${name}".`);
        }
        setPendingAction(null);
        setServicesLoading(true);
        setRefreshTick((t) => t + 1);
      } else if (entity === 'users') {
        if (kind === 'restore') {
          await archiveApi.restoreUser(id);
          toast.success(`Restored user "${name}" to active users.`);
        } else if (kind === 'archive') {
          await archiveApi.moveUserToArchive(id);
          toast.success(`Moved user "${name}" to Archive.`);
        } else if (kind === 'trash') {
          await archiveApi.moveUserToTrash(id);
          toast.success(`Moved user "${name}" to Deleted Folder.`);
        } else {
          await archiveApi.permanentDeleteUser(id);
          toast.success(`Permanently deleted user "${name}".`);
        }
        setPendingAction(null);
        setUsersLoading(true);
        setRefreshTick((t) => t + 1);
      } else if (entity === 'roles') {
        if (kind === 'restore') {
          await archiveApi.restoreRole(id);
          toast.success(`Restored role "${name}" to active roles.`);
        } else if (kind === 'archive') {
          await archiveApi.moveRoleToArchive(id);
          toast.success(`Moved role "${name}" to Archive.`);
        } else if (kind === 'trash') {
          await archiveApi.moveRoleToTrash(id);
          toast.success(`Moved role "${name}" to Deleted Folder.`);
        } else {
          await archiveApi.permanentDeleteRole(id);
          toast.success(`Permanently deleted role "${name}".`);
        }
        setPendingAction(null);
        setRolesLoading(true);
        setRefreshTick((t) => t + 1);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to complete action.'
      );
    } finally {
      setActionSubmitting(false);
    }
  };

  const renderMobileArchiveCard = (opts: {
    key: string | number;
    title: string;
    subtitle?: string;
    meta?: string;
    dateIso?: string | null;
    daysRemaining: number | null;
    scheduledDeleteDate: string | null;
    entity: PendingAction['entity'];
    id: number;
    name: string;
    code?: string;
  }) => (
    <div key={opts.key} className="space-y-2.5 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground leading-snug break-words">
            {opts.title}
          </p>
          {opts.subtitle && (
            <p className="mt-0.5 text-xs text-muted-foreground truncate tabular-nums">
              {opts.subtitle}
            </p>
          )}
        </div>
        {isTrash ? (
          <span className="shrink-0 inline-flex items-center rounded-full border border-red-200/80 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-400">
            Deleted
          </span>
        ) : (
          <span className="shrink-0 inline-flex items-center rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-400">
            Archived
          </span>
        )}
      </div>

      {opts.meta && (
        <p className="text-xs text-muted-foreground">{opts.meta}</p>
      )}

      {isTrash && (
        <div className="text-xs">
          {renderDeleteScheduleCell(opts.daysRemaining, opts.scheduledDeleteDate)}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/60">
        <span className="text-xs text-muted-foreground tabular-nums">
          {isTrash ? 'Deleted' : 'Archived'}: {formatDate(opts.dateIso)}
        </span>
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            title="Restore"
            aria-label={`Restore ${opts.name}`}
            onClick={() =>
              setPendingAction({
                entity: opts.entity,
                kind: 'restore',
                id: opts.id,
                name: opts.name,
                code: opts.code,
              })
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          {isTrash && (
            <button
              type="button"
              title="Move to Archive"
              aria-label={`Move ${opts.name} to Archive`}
              onClick={() =>
                setPendingAction({
                  entity: opts.entity,
                  kind: 'archive',
                  id: opts.id,
                  name: opts.name,
                  code: opts.code,
                })
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
            >
              <Archive className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            title={isTrash ? 'Permanently delete' : 'Move to Deleted Folder'}
            aria-label={
              isTrash
                ? `Permanently delete ${opts.name}`
                : `Move ${opts.name} to Deleted Folder`
            }
            onClick={() =>
              setPendingAction({
                entity: opts.entity,
                kind: isTrash ? 'delete' : 'trash',
                id: opts.id,
                name: opts.name,
                code: opts.code,
              })
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  const renderDeleteScheduleCell = (
    daysRemaining: number | null,
    scheduledDeleteDate: string | null
  ) => {
    if (daysRemaining === null || daysRemaining === undefined) {
      return (
        <span className="text-muted-foreground">
          Manual only (keep forever)
        </span>
      );
    }

    const badgeClass =
      daysRemaining === 0
        ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-400 dark:border-red-900/60'
        : daysRemaining <= 5
          ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-400 dark:border-amber-900/60'
          : 'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700';

    return (
      <div className="flex flex-col gap-1">
        <span
          className={`inline-flex w-fit items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${badgeClass}`}
        >
          <Clock className="h-3 w-3" />
          {daysRemaining === 0
            ? 'Deletes today'
            : `${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'} left`}
        </span>
        {scheduledDeleteDate && (
          <span className="text-xs text-muted-foreground">
            Scheduled: {formatDate(scheduledDeleteDate)}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {isTrash ? 'Deleted Folder' : 'Archive'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isTrash
              ? 'Review items before permanent deletion'
              : 'Manage and restore archived records'}
          </p>
        </div>

        <div
          aria-label="Archive view"
          className="inline-flex w-fit items-center gap-1 rounded-lg border border-border bg-muted/40 p-1"
        >
          <button
            type="button"
            aria-pressed={!isTrash}
            onClick={() => handleViewChange('archive')}
            className={`inline-flex h-9 items-center gap-2 rounded-md px-3.5 text-xs font-semibold transition-colors cursor-pointer ${!isTrash
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                : 'text-muted-foreground hover:text-foreground'
              }`}
          >
            <Archive className="h-4 w-4" />
            ARCHIVE
          </button>
          {(canMoveToTrash || canPermanentDelete) && (
            <button
              type="button"
              aria-pressed={isTrash}
              onClick={() => handleViewChange('trash')}
              className={`inline-flex h-9 items-center gap-2 rounded-md px-3.5 text-xs font-semibold transition-colors cursor-pointer ${isTrash
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-muted-foreground hover:text-foreground'
                }`}
            >
              <Trash2 className="h-4 w-4" />
              DELETED FOLDER
            </button>
          )}
        </div>
      </header>

      {isTrash && canPermanentDelete && (
        <section className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-foreground">
                Auto-delete timer
              </h2>
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                {autoDeleteDays === 0 ? 'Never' : `${autoDeleteDays} days`}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {autoDeleteDays === 0
                ? 'Deleted items stay here until manually removed.'
                : `Items in this folder are permanently deleted after ${autoDeleteDays} days.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDraftDeleteDays(String(autoDeleteDays));
              setDeleteScheduleError(null);
              setDeleteScheduleOpen(true);
            }}
            className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted cursor-pointer"
          >
            Set Delete Time
          </button>
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        {/* Category selector: dropdown on mobile, horizontal tabs on tablet/desktop */}
        <div className="border-b border-border bg-card p-3 sm:hidden">
          <label htmlFor="archive-category-select" className="sr-only">
            Select archive category
          </label>
          <select
            id="archive-category-select"
            value={category}
            onChange={(e) => handleCategoryChange(e.target.value as ArchiveCategoryId)}
            className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none focus:border-zinc-400 dark:focus:border-zinc-600 cursor-pointer"
          >
            {ARCHIVE_CATEGORIES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div
          role="tablist"
          aria-label="Record category"
          className="hidden sm:flex overflow-x-auto border-b border-border bg-card"
        >
          {ARCHIVE_CATEGORIES.map((item) => {
            const Icon = item.icon;
            const isSelected = category === item.id;

            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleCategoryChange(item.id)}
                className={`inline-flex h-14 shrink-0 items-center gap-2.5 border-b-2 border-r border-r-border px-5 text-[11px] font-semibold uppercase tracking-wide transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-400 ${isSelected
                    ? 'border-b-zinc-900 bg-background text-foreground dark:border-b-zinc-100'
                    : 'border-b-transparent text-muted-foreground hover:bg-muted/30 hover:text-foreground'
                  }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="relative w-full sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder={`Search ${selectedCategory.label.toLowerCase()}...`}
              aria-label={`Search ${selectedCategory.label}`}
              className="h-9 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 pl-9 pr-8 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-zinc-400 dark:focus:border-zinc-500"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {category === 'inventory' && !inventoryLoading && (
            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              {inventoryTotal} {inventoryTotal === 1 ? 'record' : 'records'}
            </p>
          )}
          {category === 'products' && !productsLoading && (
            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              {productsTotal} {productsTotal === 1 ? 'record' : 'records'}
            </p>
          )}
          {category === 'suppliers' && !suppliersLoading && (
            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              {suppliersTotal} {suppliersTotal === 1 ? 'record' : 'records'}
            </p>
          )}
          {category === 'orders' && !ordersLoading && (
            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              {ordersTotal} {ordersTotal === 1 ? 'record' : 'records'}
            </p>
          )}
          {category === 'supplier-returns' && !supplierReturnsLoading && (
            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              {supplierReturnsTotal}{' '}
              {supplierReturnsTotal === 1 ? 'record' : 'records'}
            </p>
          )}
          {category === 'customer-returns' && !customerReturnsLoading && (
            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              {customerReturnsTotal}{' '}
              {customerReturnsTotal === 1 ? 'record' : 'records'}
            </p>
          )}
          {category === 'services' && !servicesLoading && (
            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              {servicesTotal} {servicesTotal === 1 ? 'record' : 'records'}
            </p>
          )}
          {category === 'users' && !usersLoading && (
            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              {usersTotal} {usersTotal === 1 ? 'record' : 'records'}
            </p>
          )}
          {category === 'roles' && !rolesLoading && (
            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              {rolesTotal} {rolesTotal === 1 ? 'record' : 'records'}
            </p>
          )}
        </div>

        {category === 'inventory' ? (
          <div role="tabpanel">
            {inventoryLoading ? (
              <TableSkeleton rows={6} columns={INVENTORY_ARCHIVE_COLUMNS} />
            ) : inventoryItems.length === 0 ? (
              <div className="flex min-h-[18rem] flex-col items-center justify-center px-4 py-14 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <EmptyIcon aria-hidden="true" className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-semibold text-foreground">
                  {debouncedSearch
                    ? 'No matching inventory records'
                    : isTrash
                      ? 'Deleted folder is empty'
                      : 'No archived inventory items'}
                </h2>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  {debouncedSearch
                    ? 'Try adjusting your search query.'
                    : isTrash
                      ? 'Inventory items moved to trash will appear here.'
                      : 'Archived inventory items will appear here and can be restored anytime.'}
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="divide-y divide-border md:hidden">
                  {inventoryItems.map((item) =>
                    renderMobileArchiveCard({
                      key: item.inventoryId,
                      title: item.productName,
                      subtitle: `${item.sku} · ${item.categoryName}`,
                      meta: `${item.supplierName ? `${item.supplierName} · ` : ''}${item.quantity} ${item.unitOfMeasurement}`,
                      dateIso: isTrash ? item.deletedAt : item.updatedAt,
                      daysRemaining: item.daysRemaining,
                      scheduledDeleteDate: item.scheduledDeleteDate,
                      entity: 'inventory',
                      id: item.inventoryId,
                      name: item.productName,
                      code: item.sku,
                    })
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="py-3 px-4">SKU</th>
                        <th className="py-3 px-4">Product Name</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Supplier</th>
                        <th className="py-3 px-4 text-right">Stock</th>
                        <th className="py-3 px-4">
                          {isTrash ? 'Auto-Delete Schedule' : 'Archived Date'}
                        </th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-sm">
                      {inventoryItems.map((item) => (
                        <tr
                          key={item.inventoryId}
                          className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 transition-colors"
                        >
                          <td className="py-3.5 px-4 font-mono font-medium text-foreground whitespace-nowrap tabular-nums">
                            {item.sku}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-foreground">
                            {item.productName}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                            {item.categoryName}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                            {item.supplierName || '—'}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-foreground whitespace-nowrap">
                            {item.quantity} {item.unitOfMeasurement}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                            {isTrash
                              ? renderDeleteScheduleCell(
                                item.daysRemaining,
                                item.scheduledDeleteDate
                              )
                              : formatDate(item.updatedAt)}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                title="Restore item"
                                aria-label={`Restore ${item.productName}`}
                                onClick={() =>
                                  setPendingAction({
                                    entity: 'inventory',
                                    kind: 'restore',
                                    id: item.inventoryId,
                                    name: item.productName,
                                    code: item.sku,
                                  })
                                }
                                className="rounded-lg p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                              {isTrash && (
                                <button
                                  type="button"
                                  title="Move to Archive"
                                  aria-label={`Move ${item.productName} to Archive`}
                                  onClick={() =>
                                    setPendingAction({
                                      entity: 'inventory',
                                      kind: 'archive',
                                      id: item.inventoryId,
                                      name: item.productName,
                                      code: item.sku,
                                    })
                                  }
                                  className="rounded-lg p-1.5 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                                >
                                  <Archive className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                title={
                                  isTrash
                                    ? 'Permanently delete'
                                    : 'Move to Deleted Folder'
                                }
                                aria-label={
                                  isTrash
                                    ? `Permanently delete ${item.productName}`
                                    : `Move ${item.productName} to Deleted Folder`
                                }
                                onClick={() =>
                                  setPendingAction({
                                    entity: 'inventory',
                                    kind: isTrash ? 'delete' : 'trash',
                                    id: item.inventoryId,
                                    name: item.productName,
                                    code: item.sku,
                                  })
                                }
                                className="rounded-lg p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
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
                  itemCount={inventoryTotal}
                  currentPage={currentPage}
                  itemsPerPage={itemsPerPage}
                  onPageChange={(nextPage) => {
                    setInventoryLoading(true);
                    setCurrentPage(nextPage);
                  }}
                  onItemsPerPageChange={(nextSize) => {
                    setInventoryLoading(true);
                    setItemsPerPage(nextSize);
                    setCurrentPage(1);
                  }}
                />
              </>
            )}
          </div>
        ) : category === 'products' ? (
          <div role="tabpanel">
            {productsLoading ? (
              <TableSkeleton rows={6} columns={PRODUCT_ARCHIVE_COLUMNS} />
            ) : productItems.length === 0 ? (
              <div className="flex min-h-[18rem] flex-col items-center justify-center px-4 py-14 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <EmptyIcon aria-hidden="true" className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-semibold text-foreground">
                  {debouncedSearch
                    ? 'No matching products found'
                    : isTrash
                      ? 'Deleted folder is empty'
                      : 'No archived products'}
                </h2>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  {debouncedSearch
                    ? 'Try adjusting your search query.'
                    : isTrash
                      ? 'Products moved to trash will appear here.'
                      : 'Archived products will appear here and can be restored anytime.'}
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="divide-y divide-border md:hidden">
                  {productItems.map((item) =>
                    renderMobileArchiveCard({
                      key: item.productId,
                      title: item.productName,
                      subtitle: `${item.sku} · ${item.categoryName}`,
                      meta: `${item.supplierName ? `${item.supplierName} · ` : ''}Cost ${formatCurrency(item.unitPrice)} · POS ${formatCurrency(item.posPrice)}`,
                      dateIso: isTrash ? item.deletedAt : item.createdAt,
                      daysRemaining: item.daysRemaining,
                      scheduledDeleteDate: item.scheduledDeleteDate,
                      entity: 'products',
                      id: item.productId,
                      name: item.productName,
                      code: item.sku,
                    })
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="py-3 px-4">SKU</th>
                        <th className="py-3 px-4">Product Name</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Supplier</th>
                        <th className="py-3 px-4 text-right">Unit Cost</th>
                        <th className="py-3 px-4 text-right">POS Price</th>
                        <th className="py-3 px-4">
                          {isTrash ? 'Auto-Delete Schedule' : 'Date Added'}
                        </th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-sm">
                      {productItems.map((item) => (
                        <tr
                          key={item.productId}
                          className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 transition-colors"
                        >
                          <td className="py-3.5 px-4 font-mono font-medium text-foreground whitespace-nowrap tabular-nums">
                            {item.sku}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-foreground">
                            {item.productName}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                            {item.categoryName}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                            {item.supplierName || '—'}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-muted-foreground whitespace-nowrap">
                            {formatCurrency(item.unitPrice)}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-foreground whitespace-nowrap">
                            {formatCurrency(item.posPrice)}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                            {isTrash
                              ? renderDeleteScheduleCell(
                                item.daysRemaining,
                                item.scheduledDeleteDate
                              )
                              : formatDate(item.createdAt)}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                title="Restore product"
                                aria-label={`Restore ${item.productName}`}
                                onClick={() =>
                                  setPendingAction({
                                    entity: 'products',
                                    kind: 'restore',
                                    id: item.productId,
                                    name: item.productName,
                                    code: item.sku,
                                  })
                                }
                                className="rounded-lg p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                              {isTrash && (
                                <button
                                  type="button"
                                  title="Move to Archive"
                                  aria-label={`Move ${item.productName} to Archive`}
                                  onClick={() =>
                                    setPendingAction({
                                      entity: 'products',
                                      kind: 'archive',
                                      id: item.productId,
                                      name: item.productName,
                                      code: item.sku,
                                    })
                                  }
                                  className="rounded-lg p-1.5 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                                >
                                  <Archive className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                title={
                                  isTrash
                                    ? 'Permanently delete'
                                    : 'Move to Deleted Folder'
                                }
                                aria-label={
                                  isTrash
                                    ? `Permanently delete ${item.productName}`
                                    : `Move ${item.productName} to Deleted Folder`
                                }
                                onClick={() =>
                                  setPendingAction({
                                    entity: 'products',
                                    kind: isTrash ? 'delete' : 'trash',
                                    id: item.productId,
                                    name: item.productName,
                                    code: item.sku,
                                  })
                                }
                                className="rounded-lg p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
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
                  itemCount={productsTotal}
                  currentPage={currentPage}
                  itemsPerPage={itemsPerPage}
                  onPageChange={(nextPage) => {
                    setProductsLoading(true);
                    setCurrentPage(nextPage);
                  }}
                  onItemsPerPageChange={(nextSize) => {
                    setProductsLoading(true);
                    setItemsPerPage(nextSize);
                    setCurrentPage(1);
                  }}
                />
              </>
            )}
          </div>
        ) : category === 'suppliers' ? (
          <div role="tabpanel">
            {suppliersLoading ? (
              <TableSkeleton rows={6} columns={SUPPLIER_ARCHIVE_COLUMNS} />
            ) : supplierItems.length === 0 ? (
              <div className="flex min-h-[18rem] flex-col items-center justify-center px-4 py-14 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <EmptyIcon aria-hidden="true" className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-semibold text-foreground">
                  {debouncedSearch
                    ? 'No matching suppliers found'
                    : isTrash
                      ? 'Deleted folder is empty'
                      : 'No archived suppliers'}
                </h2>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  {debouncedSearch
                    ? 'Try adjusting your search query.'
                    : isTrash
                      ? 'Suppliers moved to trash will appear here.'
                      : 'Archived suppliers will appear here and can be restored anytime.'}
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="divide-y divide-border md:hidden">
                  {supplierItems.map((item) =>
                    renderMobileArchiveCard({
                      key: item.supplierId,
                      title: item.supplierName,
                      subtitle: item.contactNumber || item.email || undefined,
                      meta: item.address || undefined,
                      dateIso: isTrash ? item.deletedAt : item.createdAt,
                      daysRemaining: item.daysRemaining,
                      scheduledDeleteDate: item.scheduledDeleteDate,
                      entity: 'suppliers',
                      id: item.supplierId,
                      name: item.supplierName,
                    })
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="py-3 px-4">Supplier Name</th>
                        <th className="py-3 px-4">Contact Number</th>
                        <th className="py-3 px-4">Email</th>
                        <th className="py-3 px-4">Address</th>
                        <th className="py-3 px-4">
                          {isTrash ? 'Auto-Delete Schedule' : 'Date Added'}
                        </th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-sm">
                      {supplierItems.map((item) => (
                        <tr
                          key={item.supplierId}
                          className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 transition-colors"
                        >
                          <td className="py-3.5 px-4 font-medium text-foreground">
                            {item.supplierName}
                          </td>
                          <td className="py-3.5 px-4 tabular-nums text-muted-foreground whitespace-nowrap">
                            {item.contactNumber || '—'}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                            {item.email || '—'}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground max-w-[260px] truncate">
                            {item.address || '—'}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                            {isTrash
                              ? renderDeleteScheduleCell(
                                item.daysRemaining,
                                item.scheduledDeleteDate
                              )
                              : formatDate(item.createdAt)}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                title="Restore supplier"
                                aria-label={`Restore ${item.supplierName}`}
                                onClick={() =>
                                  setPendingAction({
                                    entity: 'suppliers',
                                    kind: 'restore',
                                    id: item.supplierId,
                                    name: item.supplierName,
                                  })
                                }
                                className="rounded-lg p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                              {isTrash && (
                                <button
                                  type="button"
                                  title="Move to Archive"
                                  aria-label={`Move ${item.supplierName} to Archive`}
                                  onClick={() =>
                                    setPendingAction({
                                      entity: 'suppliers',
                                      kind: 'archive',
                                      id: item.supplierId,
                                      name: item.supplierName,
                                    })
                                  }
                                  className="rounded-lg p-1.5 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                                >
                                  <Archive className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                title={
                                  isTrash
                                    ? 'Permanently delete'
                                    : 'Move to Deleted Folder'
                                }
                                aria-label={
                                  isTrash
                                    ? `Permanently delete ${item.supplierName}`
                                    : `Move ${item.supplierName} to Deleted Folder`
                                }
                                onClick={() =>
                                  setPendingAction({
                                    entity: 'suppliers',
                                    kind: isTrash ? 'delete' : 'trash',
                                    id: item.supplierId,
                                    name: item.supplierName,
                                  })
                                }
                                className="rounded-lg p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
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
                  itemCount={suppliersTotal}
                  currentPage={currentPage}
                  itemsPerPage={itemsPerPage}
                  onPageChange={(nextPage) => {
                    setSuppliersLoading(true);
                    setCurrentPage(nextPage);
                  }}
                  onItemsPerPageChange={(nextSize) => {
                    setSuppliersLoading(true);
                    setItemsPerPage(nextSize);
                    setCurrentPage(1);
                  }}
                />
              </>
            )}
          </div>
        ) : category === 'orders' ? (
          <div role="tabpanel">
            {ordersLoading ? (
              <TableSkeleton rows={6} columns={ORDER_ARCHIVE_COLUMNS} />
            ) : orderItems.length === 0 ? (
              <div className="flex min-h-[18rem] flex-col items-center justify-center px-4 py-14 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <EmptyIcon aria-hidden="true" className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-semibold text-foreground">
                  {debouncedSearch
                    ? 'No matching orders found'
                    : isTrash
                      ? 'Deleted folder is empty'
                      : 'No archived orders'}
                </h2>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  {debouncedSearch
                    ? 'Try adjusting your search query.'
                    : isTrash
                      ? 'Purchase orders moved to trash will appear here.'
                      : 'Archived purchase orders will appear here and can be restored anytime.'}
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="divide-y divide-border md:hidden">
                  {orderItems.map((item) =>
                    renderMobileArchiveCard({
                      key: item.orderId,
                      title: item.orderCode,
                      subtitle: item.supplierName,
                      meta: `${item.totalItems} ${item.totalItems === 1 ? 'item' : 'items'}${item.expectedDelivery ? ` · Due ${formatDate(item.expectedDelivery)}` : ''}`,
                      dateIso: isTrash ? item.deletedAt : item.createdAt,
                      daysRemaining: item.daysRemaining,
                      scheduledDeleteDate: item.scheduledDeleteDate,
                      entity: 'orders',
                      id: item.orderId,
                      name: item.orderCode,
                      code: item.orderCode,
                    })
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="py-3 px-4">Order ID</th>
                        <th className="py-3 px-4">Supplier</th>
                        <th className="py-3 px-4">Expected Delivery</th>
                        <th className="py-3 px-4 text-right">Total Items</th>
                        <th className="py-3 px-4">
                          {isTrash ? 'Auto-Delete Schedule' : 'Created Date'}
                        </th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-sm">
                      {orderItems.map((item) => (
                        <tr
                          key={item.orderId}
                          className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 transition-colors"
                        >
                          <td className="py-3.5 px-4 font-mono font-medium text-foreground whitespace-nowrap">
                            {item.orderCode}
                          </td>
                          <td className="py-3.5 px-4 text-foreground">
                            {item.supplierName}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                            {formatDate(item.expectedDelivery)}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-foreground whitespace-nowrap">
                            {item.totalItems}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                            {isTrash
                              ? renderDeleteScheduleCell(
                                item.daysRemaining,
                                item.scheduledDeleteDate
                              )
                              : formatDate(item.createdAt)}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                title="Restore order"
                                aria-label={`Restore ${item.orderCode}`}
                                onClick={() =>
                                  setPendingAction({
                                    entity: 'orders',
                                    kind: 'restore',
                                    id: item.orderId,
                                    name: item.orderCode,
                                  })
                                }
                                className="rounded-lg p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                              {isTrash && (
                                <button
                                  type="button"
                                  title="Move to Archive"
                                  aria-label={`Move ${item.orderCode} to Archive`}
                                  onClick={() =>
                                    setPendingAction({
                                      entity: 'orders',
                                      kind: 'archive',
                                      id: item.orderId,
                                      name: item.orderCode,
                                    })
                                  }
                                  className="rounded-lg p-1.5 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                                >
                                  <Archive className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                title={
                                  isTrash
                                    ? 'Permanently delete'
                                    : 'Move to Deleted Folder'
                                }
                                aria-label={
                                  isTrash
                                    ? `Permanently delete ${item.orderCode}`
                                    : `Move ${item.orderCode} to Deleted Folder`
                                }
                                onClick={() =>
                                  setPendingAction({
                                    entity: 'orders',
                                    kind: isTrash ? 'delete' : 'trash',
                                    id: item.orderId,
                                    name: item.orderCode,
                                  })
                                }
                                className="rounded-lg p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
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
                  itemCount={ordersTotal}
                  currentPage={currentPage}
                  itemsPerPage={itemsPerPage}
                  onPageChange={(nextPage) => {
                    setOrdersLoading(true);
                    setCurrentPage(nextPage);
                  }}
                  onItemsPerPageChange={(nextSize) => {
                    setOrdersLoading(true);
                    setItemsPerPage(nextSize);
                    setCurrentPage(1);
                  }}
                />
              </>
            )}
          </div>
        ) : category === 'supplier-returns' ? (
          <div role="tabpanel">
            {supplierReturnsLoading ? (
              <TableSkeleton
                rows={6}
                columns={SUPPLIER_RETURN_ARCHIVE_COLUMNS}
              />
            ) : supplierReturnItems.length === 0 ? (
              <div className="flex min-h-[18rem] flex-col items-center justify-center px-4 py-14 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <EmptyIcon aria-hidden="true" className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-semibold text-foreground">
                  {debouncedSearch
                    ? 'No matching supplier returns found'
                    : isTrash
                      ? 'Deleted folder is empty'
                      : 'No archived supplier returns'}
                </h2>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  {debouncedSearch
                    ? 'Try adjusting your search query.'
                    : isTrash
                      ? 'Supplier returns moved to trash will appear here.'
                      : 'Archived supplier returns will appear here and can be restored anytime.'}
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="divide-y divide-border md:hidden">
                  {supplierReturnItems.map((item) =>
                    renderMobileArchiveCard({
                      key: item.returnId,
                      title: item.returnCode,
                      subtitle: item.supplierName,
                      meta: `${item.totalItems} ${item.totalItems === 1 ? 'item' : 'items'}${item.reason ? ` · ${item.reason}` : ''}`,
                      dateIso: isTrash ? item.deletedAt : item.createdAt,
                      daysRemaining: item.daysRemaining,
                      scheduledDeleteDate: item.scheduledDeleteDate,
                      entity: 'supplier-returns',
                      id: item.returnId,
                      name: item.returnCode,
                      code: item.returnCode,
                    })
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="py-3 px-4">Return ID</th>
                        <th className="py-3 px-4">Supplier</th>
                        <th className="py-3 px-4 text-right">Total Items</th>
                        <th className="py-3 px-4">Reason</th>
                        <th className="py-3 px-4">
                          {isTrash ? 'Auto-Delete Schedule' : 'Created Date'}
                        </th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-sm">
                      {supplierReturnItems.map((item) => (
                        <tr
                          key={item.returnId}
                          className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 transition-colors"
                        >
                          <td className="py-3.5 px-4 font-mono font-medium text-foreground whitespace-nowrap">
                            {item.returnCode}
                          </td>
                          <td className="py-3.5 px-4 text-foreground">
                            {item.supplierName}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-foreground whitespace-nowrap">
                            {item.totalItems}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground max-w-[260px] truncate">
                            {item.reason || '—'}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                            {isTrash
                              ? renderDeleteScheduleCell(
                                item.daysRemaining,
                                item.scheduledDeleteDate
                              )
                              : formatDate(item.createdAt)}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                title="Restore supplier return"
                                aria-label={`Restore ${item.returnCode}`}
                                onClick={() =>
                                  setPendingAction({
                                    entity: 'supplier-returns',
                                    kind: 'restore',
                                    id: item.returnId,
                                    name: item.returnCode,
                                  })
                                }
                                className="rounded-lg p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                              {isTrash && (
                                <button
                                  type="button"
                                  title="Move to Archive"
                                  aria-label={`Move ${item.returnCode} to Archive`}
                                  onClick={() =>
                                    setPendingAction({
                                      entity: 'supplier-returns',
                                      kind: 'archive',
                                      id: item.returnId,
                                      name: item.returnCode,
                                    })
                                  }
                                  className="rounded-lg p-1.5 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                                >
                                  <Archive className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                title={
                                  isTrash
                                    ? 'Permanently delete'
                                    : 'Move to Deleted Folder'
                                }
                                aria-label={
                                  isTrash
                                    ? `Permanently delete ${item.returnCode}`
                                    : `Move ${item.returnCode} to Deleted Folder`
                                }
                                onClick={() =>
                                  setPendingAction({
                                    entity: 'supplier-returns',
                                    kind: isTrash ? 'delete' : 'trash',
                                    id: item.returnId,
                                    name: item.returnCode,
                                  })
                                }
                                className="rounded-lg p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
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
                  itemCount={supplierReturnsTotal}
                  currentPage={currentPage}
                  itemsPerPage={itemsPerPage}
                  onPageChange={(nextPage) => {
                    setSupplierReturnsLoading(true);
                    setCurrentPage(nextPage);
                  }}
                  onItemsPerPageChange={(nextSize) => {
                    setSupplierReturnsLoading(true);
                    setItemsPerPage(nextSize);
                    setCurrentPage(1);
                  }}
                />
              </>
            )}
          </div>
        ) : category === 'customer-returns' ? (
          <div role="tabpanel">
            {customerReturnsLoading ? (
              <TableSkeleton
                rows={6}
                columns={CUSTOMER_RETURN_ARCHIVE_COLUMNS}
              />
            ) : customerReturnItems.length === 0 ? (
              <div className="flex min-h-[18rem] flex-col items-center justify-center px-4 py-14 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <EmptyIcon aria-hidden="true" className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-semibold text-foreground">
                  {debouncedSearch
                    ? 'No matching customer returns found'
                    : isTrash
                      ? 'Deleted folder is empty'
                      : 'No archived customer returns'}
                </h2>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  {debouncedSearch
                    ? 'Try adjusting your search query.'
                    : isTrash
                      ? 'Customer returns moved to trash will appear here.'
                      : 'Archived customer returns will appear here and can be restored anytime.'}
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="divide-y divide-border md:hidden">
                  {customerReturnItems.map((item) =>
                    renderMobileArchiveCard({
                      key: item.returnId,
                      title: item.rmaNumber,
                      subtitle: `${item.invoiceNumber} · ${item.returnType}`,
                      meta: `${item.totalItems} ${item.totalItems === 1 ? 'item' : 'items'} · Refund ${formatCurrency(item.refundAmount)}`,
                      dateIso: isTrash ? item.deletedAt : item.returnDate,
                      daysRemaining: item.daysRemaining,
                      scheduledDeleteDate: item.scheduledDeleteDate,
                      entity: 'customer-returns',
                      id: item.returnId,
                      name: item.rmaNumber,
                      code: item.rmaNumber,
                    })
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="py-3 px-4">RMA Number</th>
                        <th className="py-3 px-4">Invoice</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4 text-right">Total Items</th>
                        <th className="py-3 px-4 text-right">Refund Amount</th>
                        <th className="py-3 px-4">
                          {isTrash ? 'Auto-Delete Schedule' : 'Return Date'}
                        </th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-sm">
                      {customerReturnItems.map((item) => (
                        <tr
                          key={item.returnId}
                          className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 transition-colors"
                        >
                          <td className="py-3.5 px-4 font-mono font-medium text-foreground whitespace-nowrap">
                            {item.rmaNumber}
                          </td>
                          <td className="py-3.5 px-4 font-mono font-medium text-foreground whitespace-nowrap tabular-nums">
                            {item.invoiceNumber}
                          </td>
                          <td className="py-3.5 px-4 text-foreground whitespace-nowrap">
                            {item.returnType}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-foreground whitespace-nowrap">
                            {item.totalItems}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums text-foreground whitespace-nowrap">
                            {formatCurrency(item.refundAmount)}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                            {isTrash
                              ? renderDeleteScheduleCell(
                                item.daysRemaining,
                                item.scheduledDeleteDate
                              )
                              : formatDate(item.returnDate)}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                title="Restore customer return"
                                aria-label={`Restore ${item.rmaNumber}`}
                                onClick={() =>
                                  setPendingAction({
                                    entity: 'customer-returns',
                                    kind: 'restore',
                                    id: item.returnId,
                                    name: item.rmaNumber,
                                  })
                                }
                                className="rounded-lg p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                              {isTrash && (
                                <button
                                  type="button"
                                  title="Move to Archive"
                                  aria-label={`Move ${item.rmaNumber} to Archive`}
                                  onClick={() =>
                                    setPendingAction({
                                      entity: 'customer-returns',
                                      kind: 'archive',
                                      id: item.returnId,
                                      name: item.rmaNumber,
                                    })
                                  }
                                  className="rounded-lg p-1.5 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                                >
                                  <Archive className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                title={
                                  isTrash
                                    ? 'Permanently delete'
                                    : 'Move to Deleted Folder'
                                }
                                aria-label={
                                  isTrash
                                    ? `Permanently delete ${item.rmaNumber}`
                                    : `Move ${item.rmaNumber} to Deleted Folder`
                                }
                                onClick={() =>
                                  setPendingAction({
                                    entity: 'customer-returns',
                                    kind: isTrash ? 'delete' : 'trash',
                                    id: item.returnId,
                                    name: item.rmaNumber,
                                  })
                                }
                                className="rounded-lg p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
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
                  itemCount={customerReturnsTotal}
                  currentPage={currentPage}
                  itemsPerPage={itemsPerPage}
                  onPageChange={(nextPage) => {
                    setCustomerReturnsLoading(true);
                    setCurrentPage(nextPage);
                  }}
                  onItemsPerPageChange={(nextSize) => {
                    setCustomerReturnsLoading(true);
                    setItemsPerPage(nextSize);
                    setCurrentPage(1);
                  }}
                />
              </>
            )}
          </div>
        ) : category === 'services' ? (
          <div role="tabpanel">
            {servicesLoading ? (
              <TableSkeleton rows={6} columns={SERVICE_ARCHIVE_COLUMNS} />
            ) : serviceItems.length === 0 ? (
              <div className="flex min-h-[18rem] flex-col items-center justify-center px-4 py-14 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <EmptyIcon aria-hidden="true" className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-semibold text-foreground">
                  {debouncedSearch
                    ? 'No matching services or mechanics found'
                    : isTrash
                      ? 'Deleted folder is empty'
                      : 'No archived services or mechanics'}
                </h2>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  {debouncedSearch
                    ? 'Try adjusting your search query.'
                    : isTrash
                      ? 'Services and mechanics moved to trash will appear here.'
                      : 'Archived services and mechanics will appear here and can be restored anytime.'}
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="divide-y divide-border md:hidden">
                  {serviceItems.map((item) =>
                    renderMobileArchiveCard({
                      key: `${item.itemType}-${item.mechanicId}`,
                      title: item.fullName,
                      subtitle: `${item.mechanicCode} · ${item.itemType}`,
                      dateIso: item.deletedAt,
                      daysRemaining: item.daysRemaining,
                      scheduledDeleteDate: item.scheduledDeleteDate,
                      entity: item.itemType === 'Service' ? 'service-catalog' : 'services',
                      id: item.mechanicId,
                      name: item.fullName,
                      code: item.mechanicCode,
                    })
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-zinc-50/70 dark:bg-zinc-900/50 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="py-3 px-4">ID / Code</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4">Name</th>
                        <th className="py-3 px-4">
                          {isTrash ? 'Auto-Delete Schedule' : 'Status'}
                        </th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-sm">
                      {serviceItems.map((item) => {
                        const isServiceItem = item.itemType === 'Service';
                        const actionEntity = isServiceItem
                          ? 'service-catalog'
                          : 'services';
                        return (
                          <tr
                            key={`${item.itemType}-${item.mechanicId}`}
                            className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 transition-colors"
                          >
                            <td className="py-3.5 px-4 font-mono font-medium text-foreground whitespace-nowrap tabular-nums">
                              {item.mechanicCode}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap font-normal text-foreground">
                              {isServiceItem ? 'Service' : 'Mechanic'}
                            </td>
                            <td className="py-3.5 px-4 font-normal text-foreground">
                              {item.fullName}
                            </td>
                            <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                              {isTrash ? (
                                renderDeleteScheduleCell(
                                  item.daysRemaining,
                                  item.scheduledDeleteDate
                                )
                              ) : (
                                <span className="inline-flex items-center rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-400">
                                  Archived
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  title={
                                    isServiceItem
                                      ? 'Restore service'
                                      : 'Restore mechanic'
                                  }
                                  aria-label={`Restore ${item.fullName}`}
                                  onClick={() =>
                                    setPendingAction({
                                      entity: actionEntity,
                                      kind: 'restore',
                                      id: item.mechanicId,
                                      name: item.fullName,
                                      code: item.mechanicCode,
                                    })
                                  }
                                  className="rounded-lg p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                                >
                                  <RotateCcw className="h-4 w-4" />
                                </button>
                                {isTrash && (
                                  <button
                                    type="button"
                                    title="Move to Archive"
                                    aria-label={`Move ${item.fullName} to Archive`}
                                    onClick={() =>
                                      setPendingAction({
                                        entity: actionEntity,
                                        kind: 'archive',
                                        id: item.mechanicId,
                                        name: item.fullName,
                                        code: item.mechanicCode,
                                      })
                                    }
                                    className="rounded-lg p-1.5 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                                  >
                                    <Archive className="h-4 w-4" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  title={
                                    isTrash
                                      ? 'Permanently delete'
                                      : 'Move to Deleted Folder'
                                  }
                                  aria-label={
                                    isTrash
                                      ? `Permanently delete ${item.fullName}`
                                      : `Move ${item.fullName} to Deleted Folder`
                                  }
                                  onClick={() =>
                                    setPendingAction({
                                      entity: actionEntity,
                                      kind: isTrash ? 'delete' : 'trash',
                                      id: item.mechanicId,
                                      name: item.fullName,
                                      code: item.mechanicCode,
                                    })
                                  }
                                  className="rounded-lg p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <TablePagination
                  itemCount={servicesTotal}
                  currentPage={currentPage}
                  itemsPerPage={itemsPerPage}
                  onPageChange={(nextPage) => {
                    setServicesLoading(true);
                    setCurrentPage(nextPage);
                  }}
                  onItemsPerPageChange={(nextSize) => {
                    setServicesLoading(true);
                    setItemsPerPage(nextSize);
                    setCurrentPage(1);
                  }}
                />
              </>
            )}
          </div>
        ) : category === 'users' ? (
          <div role="tabpanel">
            {usersLoading ? (
              <TableSkeleton rows={6} columns={USER_ARCHIVE_COLUMNS} />
            ) : userItems.length === 0 ? (
              <div className="flex min-h-[18rem] flex-col items-center justify-center px-4 py-14 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <EmptyIcon aria-hidden="true" className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-semibold text-foreground">
                  {debouncedSearch
                    ? 'No matching users found'
                    : isTrash
                      ? 'No deleted users'
                      : 'No archived users'}
                </h2>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  {debouncedSearch
                    ? 'Try a different search term.'
                    : isTrash
                      ? 'Users moved to the Deleted Folder will appear here until restored or permanently deleted.'
                      : 'Archived users from User Management will appear here.'}
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="divide-y divide-border/70 md:hidden">
                  {userItems.map((item) =>
                    renderMobileArchiveCard({
                      key: item.userId,
                      title: item.fullName,
                      subtitle: `${item.userCode} · @${item.username}`,
                      meta: `${item.roleName}${item.email ? ` · ${item.email}` : ''}`,
                      dateIso: isTrash ? item.deletedAt : item.createdAt,
                      daysRemaining: item.daysRemaining,
                      scheduledDeleteDate: item.scheduledDeleteDate,
                      entity: 'users',
                      id: item.userId,
                      name: item.fullName,
                      code: item.userCode,
                    })
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-muted/40 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="py-3 pl-5 pr-3">User ID</th>
                        <th className="py-3 px-3">Username</th>
                        <th className="py-3 px-3">Full Name</th>
                        <th className="py-3 px-3">Email</th>
                        <th className="py-3 px-3">Role</th>
                        <th className="py-3 px-3">Status</th>
                        {isTrash && (
                          <>
                            <th className="py-3 px-3">Deleted Date</th>
                            <th className="py-3 px-3">Auto-Delete</th>
                          </>
                        )}
                        <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70 text-sm">
                      {userItems.map((item) => (
                        <tr
                          key={item.userId}
                          className="hover:bg-muted/30 transition-colors"
                        >
                          <td className="py-3.5 pl-5 pr-3 whitespace-nowrap font-mono font-medium text-foreground tabular-nums">
                            {item.userCode}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap font-normal text-foreground">
                            {item.username}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap font-normal text-foreground">
                            {item.fullName}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap font-normal text-muted-foreground">
                            {item.email || '—'}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap font-normal text-foreground">
                            {item.roleName}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            {isTrash ? (
                              <span className="inline-flex items-center rounded-full border border-red-200/80 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-400">
                                Deleted
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-400">
                                Archived
                              </span>
                            )}
                          </td>
                          {isTrash && (
                            <>
                              <td className="py-3.5 px-3 whitespace-nowrap font-normal text-muted-foreground">
                                {formatDate(item.deletedAt)}
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                {renderDeleteScheduleCell(
                                  item.daysRemaining,
                                  item.scheduledDeleteDate
                                )}
                              </td>
                            </>
                          )}
                          <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingAction({
                                    entity: 'users',
                                    kind: 'restore',
                                    id: item.userId,
                                    name: item.fullName,
                                    code: item.username,
                                  })
                                }
                                title="Restore user"
                                aria-label={`Restore ${item.username}`}
                                className="rounded-lg p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                              {isTrash && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingAction({
                                      entity: 'users',
                                      kind: 'archive',
                                      id: item.userId,
                                      name: item.fullName,
                                      code: item.username,
                                    })
                                  }
                                  title="Move to Archive"
                                  aria-label={`Move ${item.username} to Archive`}
                                  className="rounded-lg p-1.5 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                                >
                                  <Archive className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingAction({
                                    entity: 'users',
                                    kind: isTrash ? 'delete' : 'trash',
                                    id: item.userId,
                                    name: item.fullName,
                                    code: item.username,
                                  })
                                }
                                title={
                                  isTrash
                                    ? 'Delete permanently'
                                    : 'Move to Deleted Folder'
                                }
                                aria-label={
                                  isTrash
                                    ? `Permanently delete ${item.username}`
                                    : `Move ${item.username} to Deleted Folder`
                                }
                                className="rounded-lg p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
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
                  itemCount={usersTotal}
                  currentPage={currentPage}
                  itemsPerPage={itemsPerPage}
                  onPageChange={(nextPage) => {
                    setUsersLoading(true);
                    setCurrentPage(nextPage);
                  }}
                  onItemsPerPageChange={(nextSize) => {
                    setUsersLoading(true);
                    setItemsPerPage(nextSize);
                    setCurrentPage(1);
                  }}
                />
              </>
            )}
          </div>
        ) : (
          <div role="tabpanel">
            {rolesLoading ? (
              <TableSkeleton rows={6} columns={ROLE_ARCHIVE_COLUMNS} />
            ) : roleItems.length === 0 ? (
              <div className="flex min-h-[18rem] flex-col items-center justify-center px-4 py-14 text-center">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <EmptyIcon aria-hidden="true" className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-semibold text-foreground">
                  {debouncedSearch
                    ? 'No matching roles found'
                    : isTrash
                      ? 'No deleted roles'
                      : 'No archived roles'}
                </h2>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  {debouncedSearch
                    ? 'Try a different search term.'
                    : isTrash
                      ? 'Roles moved to the Deleted Folder will appear here until restored or permanently deleted.'
                      : 'Archived roles from User Management will appear here.'}
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="divide-y divide-border/70 md:hidden">
                  {roleItems.map((item) =>
                    renderMobileArchiveCard({
                      key: item.roleId,
                      title: item.roleName,
                      subtitle: `${item.permissionCount} ${item.permissionCount === 1 ? 'permission' : 'permissions'}`,
                      dateIso: isTrash ? item.deletedAt : item.createdAt,
                      daysRemaining: item.daysRemaining,
                      scheduledDeleteDate: item.scheduledDeleteDate,
                      entity: 'roles',
                      id: item.roleId,
                      name: item.roleName,
                    })
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-muted/40 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="py-3 pl-5 pr-3">Role Name</th>
                        <th className="py-3 px-3">Description</th>
                        <th className="py-3 px-3 text-right">Permissions</th>
                        <th className="py-3 px-3">Status</th>
                        {isTrash && (
                          <>
                            <th className="py-3 px-3">Deleted Date</th>
                            <th className="py-3 px-3">Auto-Delete</th>
                          </>
                        )}
                        <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70 text-sm">
                      {roleItems.map((item) => (
                        <tr
                          key={item.roleId}
                          className="hover:bg-muted/30 transition-colors"
                        >
                          <td className="py-3.5 pl-5 pr-3 whitespace-nowrap font-normal text-foreground">
                            {item.roleName}
                          </td>
                          <td className="py-3.5 px-3 max-w-xs truncate font-normal text-muted-foreground">
                            {item.description || '—'}
                          </td>
                          <td className="py-3.5 px-3 text-right whitespace-nowrap font-normal text-foreground tabular-nums">
                            {item.permissionCount}{' '}
                            {item.permissionCount === 1
                              ? 'permission'
                              : 'permissions'}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            {isTrash ? (
                              <span className="inline-flex items-center rounded-full border border-red-200/80 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-400">
                                Deleted
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-400">
                                Archived
                              </span>
                            )}
                          </td>
                          {isTrash && (
                            <>
                              <td className="py-3.5 px-3 whitespace-nowrap font-normal text-muted-foreground">
                                {formatDate(item.deletedAt)}
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                {renderDeleteScheduleCell(
                                  item.daysRemaining,
                                  item.scheduledDeleteDate
                                )}
                              </td>
                            </>
                          )}
                          <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingAction({
                                    entity: 'roles',
                                    kind: 'restore',
                                    id: item.roleId,
                                    name: item.roleName,
                                  })
                                }
                                title="Restore role"
                                aria-label={`Restore ${item.roleName}`}
                                className="rounded-lg p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                              {isTrash && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingAction({
                                      entity: 'roles',
                                      kind: 'archive',
                                      id: item.roleId,
                                      name: item.roleName,
                                    })
                                  }
                                  title="Move to Archive"
                                  aria-label={`Move ${item.roleName} to Archive`}
                                  className="rounded-lg p-1.5 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                                >
                                  <Archive className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingAction({
                                    entity: 'roles',
                                    kind: isTrash ? 'delete' : 'trash',
                                    id: item.roleId,
                                    name: item.roleName,
                                  })
                                }
                                title={
                                  isTrash
                                    ? 'Delete permanently'
                                    : 'Move to Deleted Folder'
                                }
                                aria-label={
                                  isTrash
                                    ? `Permanently delete ${item.roleName}`
                                    : `Move ${item.roleName} to Deleted Folder`
                                }
                                className="rounded-lg p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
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
                  itemCount={rolesTotal}
                  currentPage={currentPage}
                  itemsPerPage={itemsPerPage}
                  onPageChange={(nextPage) => {
                    setRolesLoading(true);
                    setCurrentPage(nextPage);
                  }}
                  onItemsPerPageChange={(nextSize) => {
                    setRolesLoading(true);
                    setItemsPerPage(nextSize);
                    setCurrentPage(1);
                  }}
                />
              </>
            )}
          </div>
        )}
      </section>

      {/* Restore / Move to Trash / Permanent Delete Confirmation Modal */}
      <BaseModal
        isOpen={Boolean(pendingAction)}
        onClose={() => {
          if (!actionSubmitting) setPendingAction(null);
        }}
        title={
          pendingAction?.kind === 'restore'
            ? pendingAction.entity === 'products'
              ? 'Restore Product'
              : pendingAction.entity === 'suppliers'
                ? 'Restore Supplier'
                : pendingAction.entity === 'orders'
                  ? 'Restore Purchase Order'
                  : pendingAction.entity === 'supplier-returns'
                    ? 'Restore Supplier Return'
                    : pendingAction.entity === 'customer-returns'
                      ? 'Restore Customer Return'
                      : pendingAction.entity === 'services'
                        ? 'Restore Mechanic'
                        : pendingAction.entity === 'service-catalog'
                          ? 'Restore Service'
                          : pendingAction.entity === 'users'
                            ? 'Restore User'
                            : pendingAction.entity === 'roles'
                              ? 'Restore Role'
                              : 'Restore Inventory Item'
            : pendingAction?.kind === 'archive'
              ? 'Move to Archive'
              : pendingAction?.kind === 'trash'
                ? 'Move to Deleted Folder'
                : pendingAction?.entity === 'products'
                  ? 'Permanently Delete Product'
                  : pendingAction?.entity === 'suppliers'
                    ? 'Permanently Delete Supplier'
                    : pendingAction?.entity === 'orders'
                      ? 'Permanently Delete Order'
                      : pendingAction?.entity === 'supplier-returns'
                        ? 'Permanently Delete Supplier Return'
                        : pendingAction?.entity === 'customer-returns'
                          ? 'Permanently Delete Customer Return'
                          : pendingAction?.entity === 'services'
                            ? 'Permanently Delete Mechanic'
                            : pendingAction?.entity === 'service-catalog'
                              ? 'Permanently Delete Service'
                              : pendingAction?.entity === 'users'
                                ? 'Permanently Delete User'
                                : pendingAction?.entity === 'roles'
                                  ? 'Permanently Delete Role'
                                  : 'Permanently Delete Item'
        }
        maxWidth="md"
      >
        {pendingAction && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground leading-relaxed">
              {pendingAction.kind === 'restore' ? (
                <>
                  Restore{' '}
                  <span className="font-semibold text-foreground">
                    {pendingAction.name}
                  </span>
                  {pendingAction.code ? ` (${pendingAction.code})` : ''} back to{' '}
                  {pendingAction.entity === 'products'
                    ? 'active products'
                    : pendingAction.entity === 'suppliers'
                      ? 'active suppliers'
                      : pendingAction.entity === 'orders'
                        ? 'active orders'
                        : pendingAction.entity === 'supplier-returns'
                          ? 'active supplier returns'
                          : pendingAction.entity === 'customer-returns'
                            ? 'active customer returns'
                            : pendingAction.entity === 'services'
                              ? 'active mechanics'
                              : pendingAction.entity === 'service-catalog'
                                ? 'active service catalog'
                                : pendingAction.entity === 'users'
                                  ? 'active users'
                                  : pendingAction.entity === 'roles'
                                    ? 'active roles'
                                    : 'active inventory'}
                  ?
                </>
              ) : pendingAction.kind === 'archive' ? (
                <>
                  Move{' '}
                  <span className="font-semibold text-foreground">
                    {pendingAction.name}
                  </span>
                  {pendingAction.code ? ` (${pendingAction.code})` : ''} from
                  the Deleted Folder to Archive?
                </>
              ) : pendingAction.kind === 'trash' ? (
                <>
                  Move{' '}
                  <span className="font-semibold text-foreground">
                    {pendingAction.name}
                  </span>
                  {pendingAction.code ? ` (${pendingAction.code})` : ''} to the
                  Deleted Folder?
                </>
              ) : (
                <>
                  Permanently delete{' '}
                  <span className="font-semibold text-foreground">
                    {pendingAction.name}
                  </span>
                  {pendingAction.code ? ` (${pendingAction.code})` : ''}? This
                  action cannot be undone.
                </>
              )}
            </p>

            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <button
                type="button"
                disabled={actionSubmitting}
                onClick={() => setPendingAction(null)}
                className="h-9 rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionSubmitting}
                onClick={() => void handleConfirmAction()}
                className={`h-9 rounded-lg px-4 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer ${pendingAction.kind === 'restore'
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : pendingAction.kind === 'archive'
                      ? 'bg-amber-600 text-white hover:bg-amber-700'
                      : 'bg-red-600 text-white hover:bg-red-700'
                  }`}
              >
                {actionSubmitting
                  ? 'Processing...'
                  : pendingAction.kind === 'restore'
                    ? 'Restore'
                    : pendingAction.kind === 'archive'
                      ? 'Move to Archive'
                      : pendingAction.kind === 'trash'
                        ? 'Move to Trash'
                        : 'Delete Permanently'}
              </button>
            </div>
          </div>
        )}
      </BaseModal>

      {/* Auto-delete Schedule Modal */}
      <BaseModal
        isOpen={deleteScheduleOpen}
        onClose={() => {
          if (!savingSchedule) setDeleteScheduleOpen(false);
        }}
        title="Auto-delete schedule"
        maxWidth="lg"
      >
        <div className="space-y-5">
          <p className="text-sm text-muted-foreground">
            Choose how long deleted items stay before permanent deletion.
          </p>

          <div
            aria-label="Delete after"
            className="grid grid-cols-2 gap-2 sm:grid-cols-3"
          >
            {DELETE_SCHEDULE_OPTIONS.map((option) => {
              const isSelected =
                draftDeleteDays !== '' &&
                Number(draftDeleteDays) === option.days;

              return (
                <button
                  key={option.days}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setDraftDeleteDays(String(option.days));
                    setDeleteScheduleError(null);
                  }}
                  className={`rounded-lg border px-3 py-3 text-left transition-colors cursor-pointer ${isSelected
                      ? 'border-zinc-900 bg-muted/50 dark:border-zinc-100'
                      : 'border-border hover:bg-muted/40'
                    }`}
                >
                  <span className="block text-sm font-semibold text-foreground">
                    {option.label}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:items-center">
            <label
              htmlFor="custom-delete-days"
              className="shrink-0 text-xs font-medium text-muted-foreground"
            >
              Or set custom days
            </label>
            <div className="flex items-center gap-2">
              <input
                id="custom-delete-days"
                type="number"
                min="0"
                max="3650"
                step="1"
                value={draftDeleteDays}
                onChange={(event) => {
                  setDraftDeleteDays(event.target.value);
                  setDeleteScheduleError(null);
                }}
                className="h-9 w-24 rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
              />
              <span className="text-xs text-muted-foreground">
                days (0 means never)
              </span>
            </div>
          </div>

          {deleteScheduleError && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {deleteScheduleError}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              disabled={savingSchedule}
              onClick={() => setDeleteScheduleOpen(false)}
              className="h-9 rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={savingSchedule}
              onClick={() => void saveDeleteSchedule()}
              className="h-9 rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 disabled:opacity-50 cursor-pointer"
            >
              {savingSchedule ? 'Saving...' : 'Save schedule'}
            </button>
          </div>
        </div>
      </BaseModal>
    </div>
  );
}
