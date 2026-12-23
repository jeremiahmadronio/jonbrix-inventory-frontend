import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronDown,
  Loader2,
  LogOut,
  Minus,
  PauseCircle,
  Play,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal, Skeleton } from '../../components/ui';
import {
  posApi,
  type PosCatalogItem,
  type PosCheckoutReceipt,
  type PosMechanicOption,
} from '../../config/api/pos.api';
import type { CashierShiftRow } from '../../config/api/sales.api';
import {
  settingsApi,
  type SystemSettings,
} from '../../config/api/settings.api';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import {
  getNonPosFallbackRoute,
  isPosOnlyUser,
} from '../../utils/permissions';
import AssignServiceModal from './components/AssignServiceModal';
import CloseShiftModal from './components/CloseShiftModal';
import ConfirmSaleModal from './components/ConfirmSaleModal';
import PosReceiptModal from './components/PosReceiptModal';
import StartShiftModal from './components/StartShiftModal';

const DEFAULT_TAX_RATE = 3;
const HELD_ORDERS_STORAGE_KEY = 'jonbrix_pos_held_orders';

interface CartItem {
  cartId: string;
  product: PosCatalogItem;
  quantity: number;
  mechanicId: number | null;
  customPrice?: number;
}

interface HeldOrder {
  id: string;
  customerName: string;
  contactNumber: string;
  paymentMethod: 'Cash' | 'GCash' | 'PayMaya';
  items: CartItem[];
  totalAmount: number;
  heldAt: string;
}

function formatCurrency(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function loadHeldOrders(): HeldOrder[] {
  try {
    const raw = localStorage.getItem(HELD_ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function PosTerminalPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { can } = usePermissions();
  const canProcessSale = can('pos', 'process-sale');
  const canManageShift = can('pos', 'manage-shift');
  const posOnly = isPosOnlyUser(user);
  const backRoute = getNonPosFallbackRoute(user);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout('Manual logout from POS Terminal');
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
      setLogoutModalOpen(false);
    }
  };

  // Data state
  const [catalog, setCatalog] = useState<PosCatalogItem[]>([]);
  const [mechanics, setMechanics] = useState<PosMechanicOption[]>([]);
  const [systemSettings, setSystemSettings] = useState<SystemSettings | null>(
    null
  );
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [activeShift, setActiveShift] = useState<CashierShiftRow | null>(null);
  const [shiftChecked, setShiftChecked] = useState(false);

  // Filters
  const [mobileView, setMobileView] = useState<'catalog' | 'checkout'>(
    'catalog'
  );
  const [catalogMode, setCatalogMode] = useState<'products' | 'services'>(
    'products'
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedSupplier, setSelectedSupplier] = useState('ALL');

  // Checkout state
  const [customerName, setCustomerName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [contactError, setContactError] = useState(false);
  const contactInputRef = useRef<HTMLInputElement | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<
    'Cash' | 'GCash' | 'PayMaya'
  >('Cash');
  const [tenderedInput, setTenderedInput] = useState('');
  const [submittingSale, setSubmittingSale] = useState(false);

  // Modals & Held Orders
  const [startShiftOpen, setStartShiftOpen] = useState(false);
  const [closeShiftOpen, setCloseShiftOpen] = useState(false);
  const [confirmSaleOpen, setConfirmSaleOpen] = useState(false);
  const [pendingService, setPendingService] = useState<PosCatalogItem | null>(
    null
  );
  const [receipt, setReceipt] = useState<PosCheckoutReceipt | null>(null);
  const [heldOrders, setHeldOrders] = useState<HeldOrder[]>(loadHeldOrders);
  const [heldModalOpen, setHeldModalOpen] = useState(false);

  const persistHeldOrders = (next: HeldOrder[]) => {
    setHeldOrders(next);
    try {
      localStorage.setItem(HELD_ORDERS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const refreshCatalogAndShift = async () => {
    try {
      const [catRes, mechRes, shiftRes] = await Promise.all([
        posApi.getCatalog(),
        posApi.getMechanics(),
        posApi.getActiveShift(),
      ]);
      if (catRes.data) setCatalog(catRes.data);
      if (mechRes.data) setMechanics(mechRes.data);
      const shift = shiftRes.data ?? null;
      setActiveShift(shift);
      if (!shift && canManageShift) {
        setStartShiftOpen(true);
      }
    } catch {
      toast.error('Failed to load POS terminal data.');
    } finally {
      setCatalogLoading(false);
      setShiftChecked(true);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const loadInitial = async () => {
      try {
        const [catRes, mechRes, shiftRes, settingsRes] = await Promise.all([
          posApi.getCatalog(),
          posApi.getMechanics(),
          posApi.getActiveShift(),
          settingsApi.getSystemSettings().catch(() => null),
        ]);
        if (cancelled) return;
        if (catRes.data) setCatalog(catRes.data);
        if (mechRes.data) setMechanics(mechRes.data);
        if (settingsRes?.data) setSystemSettings(settingsRes.data);
        const shift = shiftRes.data ?? null;
        setActiveShift(shift);
        if (!shift && canManageShift) {
          setStartShiftOpen(true);
        }
      } catch {
        if (!cancelled) toast.error('Failed to load POS terminal data.');
      } finally {
        if (!cancelled) {
          setCatalogLoading(false);
          setShiftChecked(true);
        }
      }
    };
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [canManageShift]);

  // Derived filter options (physical products only)
  const categoryOptions = useMemo(() => {
    const names = new Set<string>();
    for (const item of catalog) {
      if (!item.isService && item.categoryName) names.add(item.categoryName);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [catalog]);

  const supplierOptions = useMemo(() => {
    const names = new Set<string>();
    for (const item of catalog) {
      if (!item.isService && item.supplierName && item.supplierName !== '—') {
        names.add(item.supplierName);
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [catalog]);

  const filteredCatalog = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return catalog.filter((item) => {
      if (catalogMode === 'products' && item.isService) return false;
      if (catalogMode === 'services' && !item.isService) return false;
      if (
        catalogMode === 'products' &&
        selectedCategory !== 'ALL' &&
        item.categoryName !== selectedCategory
      ) {
        return false;
      }
      if (
        catalogMode === 'products' &&
        selectedSupplier !== 'ALL' &&
        item.supplierName !== selectedSupplier
      ) {
        return false;
      }
      if (q) {
        const hay = `${item.productName} ${item.sku} ${item.categoryName} ${item.supplierName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog, catalogMode, selectedCategory, selectedSupplier, searchTerm]);

  // Cart calculations
  const subtotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) =>
          sum +
          (item.customPrice ?? Number(item.product.posPrice)) * item.quantity,
        0
      ),
    [cart]
  );
  const activeTaxRate =
    systemSettings?.taxRate !== undefined && systemSettings?.taxRate !== null
      ? Number(systemSettings.taxRate)
      : DEFAULT_TAX_RATE;
  const taxAmount = useMemo(
    () => Math.round(subtotal * (activeTaxRate / 100) * 100) / 100,
    [subtotal, activeTaxRate]
  );
  const grandTotal = useMemo(
    () => Math.round((subtotal + taxAmount) * 100) / 100,
    [subtotal, taxAmount]
  );

  const amountTendered =
    paymentMethod === 'Cash'
      ? Number(tenderedInput || 0)
      : grandTotal;
  const changeAmount =
    paymentMethod === 'Cash'
      ? Math.max(0, Math.round((amountTendered - grandTotal) * 100) / 100)
      : 0;

  // Cart actions
  const addToCart = (item: PosCatalogItem) => {
    if (item.isService) {
      setPendingService(item);
      return;
    }
    if (item.stockQuantity <= 0) {
      toast.error(`${item.productName} is out of stock.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find(
        (c) => !c.product.isService && c.product.productId === item.productId
      );
      if (existing) {
        if (existing.quantity >= item.stockQuantity) {
          toast.error(
            `Only ${item.stockQuantity} in stock for ${item.productName}.`
          );
          return prev;
        }
        return prev.map((c) =>
          c.cartId === existing.cartId
            ? { ...c, quantity: c.quantity + 1 }
            : c
        );
      }
      return [
        ...prev,
        {
          cartId: `${item.productId}-${Date.now()}`,
          product: item,
          quantity: 1,
          mechanicId: null,
        },
      ];
    });
  };

  const addServiceToCart = (
    service: PosCatalogItem,
    mechanicId: number,
    customPrice: number
  ) => {
    const cartKey = `${service.productId}-${mechanicId}-${customPrice}`;
    setCart((prev) => {
      const existing = prev.find((c) => c.cartId === cartKey);
      if (existing) {
        return prev.map((c) =>
          c.cartId === cartKey ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [
        ...prev,
        {
          cartId: cartKey,
          product: service,
          quantity: 1,
          mechanicId,
          customPrice,
        },
      ];
    });
  };

  const updateCartQty = (cartId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.cartId !== cartId) return c;
          const nextQty = c.quantity + delta;
          if (nextQty <= 0) return null;
          if (!c.product.isService && nextQty > c.product.stockQuantity) {
            toast.error(`Maximum stock reached (${c.product.stockQuantity}).`);
            return c;
          }
          return { ...c, quantity: nextQty };
        })
        .filter((c): c is CartItem => c !== null)
    );
  };

  const updateCartMechanic = (cartId: string, mechanicId: number | null) => {
    setCart((prev) =>
      prev.map((c) => (c.cartId === cartId ? { ...c, mechanicId } : c))
    );
  };

  const removeFromCart = (cartId: string) => {
    setCart((prev) => prev.filter((c) => c.cartId !== cartId));
  };

  // Keypad handlers
  const handleKeypadPress = (key: string) => {
    if (paymentMethod !== 'Cash') setPaymentMethod('Cash');
    if (key === 'CLR') {
      setTenderedInput('');
      return;
    }
    if (key === 'DEL') {
      setTenderedInput((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '.') {
      setTenderedInput((prev) => {
        if (prev.includes('.')) return prev;
        return prev === '' ? '0.' : `${prev}.`;
      });
      return;
    }
    setTenderedInput((prev) => {
      if (prev.includes('.')) {
        const [, dec] = prev.split('.');
        if (dec.length >= 2) return prev;
      }
      if (prev === '0' && key === '0') return prev;
      if (prev === '0' && key === '00') return '0';
      return `${prev}${key}`;
    });
  };

  const handleHoldOrder = () => {
    if (cart.length === 0) {
      toast.error('Cart is empty.');
      return;
    }
    const nextOrder: HeldOrder = {
      id: `HOLD-${Date.now()}`,
      customerName: customerName.trim() || 'Walk-in Customer',
      contactNumber: contactNumber.trim(),
      paymentMethod,
      items: cart,
      totalAmount: grandTotal,
      heldAt: new Date().toLocaleTimeString('en-PH', {
        hour: 'numeric',
        minute: '2-digit',
      }),
    };
    persistHeldOrders([nextOrder, ...heldOrders]);
    setCart([]);
    setCustomerName('');
    setContactNumber('');
    setTenderedInput('');
    toast.success('Order placed on hold.');
  };

  const handleResumeHeld = (held: HeldOrder) => {
    setCart(held.items);
    setCustomerName(
      held.customerName === 'Walk-in Customer' ? '' : held.customerName
    );
    setContactNumber(held.contactNumber);
    setPaymentMethod(held.paymentMethod);
    persistHeldOrders(heldOrders.filter((h) => h.id !== held.id));
    setHeldModalOpen(false);
    toast.success('Held order resumed.');
  };

  const handleDeleteHeld = (heldId: string) => {
    persistHeldOrders(heldOrders.filter((h) => h.id !== heldId));
  };

  const handleRequestCompleteSale = () => {
    if (submittingSale) return;
    if (!activeShift) {
      toast.error('Please start your shift first.');
      setStartShiftOpen(true);
      return;
    }
    if (cart.length === 0) {
      toast.error('Add at least one item to checkout.');
      return;
    }
    const cleanContact = contactNumber.trim();
    if (!/^09\d{9}$/.test(cleanContact)) {
      setContactError(true);
      contactInputRef.current?.focus();
      toast.error('Please enter a valid 11-digit contact number (09XXXXXXXXX).');
      return;
    }
    setContactError(false);
    if (paymentMethod === 'Cash' && amountTendered < grandTotal) {
      toast.error('Amount tendered is less than the grand total.');
      return;
    }
    setConfirmSaleOpen(true);
  };

  const handleConfirmCompleteSale = async () => {
    if (submittingSale) return;
    setSubmittingSale(true);
    try {
      const res = await posApi.checkout({
        customerName: customerName.trim() || undefined,
        contactNumber: contactNumber.trim() || undefined,
        paymentMethod,
        amountTendered: paymentMethod === 'Cash' ? amountTendered : grandTotal,
        taxRate: activeTaxRate,
        items: cart.map((c) => ({
          productId: c.product.productId,
          quantity: c.quantity,
          customPrice: c.customPrice,
          mechanicId: c.mechanicId,
        })),
      });

      setConfirmSaleOpen(false);
      if (res.data) {
        setReceipt(res.data);
      }
      toast.success('Sale completed!');
      setCart([]);
      setCustomerName('');
      setContactNumber('');
      setTenderedInput('');
      void refreshCatalogAndShift();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to complete sale.';
      toast.error(msg);
    } finally {
      setSubmittingSale(false);
    }
  };

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col lg:flex-row bg-background text-foreground">
      {/* MOBILE TOP BAR: Catalog / Checkout switcher */}
      <div className="lg:hidden shrink-0 border-b border-border bg-card px-3 py-2 flex items-center justify-between gap-2">
        <div className="inline-flex flex-1 rounded-lg border border-border bg-zinc-50 dark:bg-zinc-900 p-0.5">
          <button
            type="button"
            onClick={() => setMobileView('catalog')}
            className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              mobileView === 'catalog'
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Catalog
          </button>
          <button
            type="button"
            onClick={() => setMobileView('checkout')}
            className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              mobileView === 'checkout'
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Checkout{cart.length > 0 ? ` (${cart.reduce((s, c) => s + c.quantity, 0)})` : ''}
          </button>
        </div>

        {posOnly ? (
          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 cursor-pointer"
            title="Log out"
            aria-label="Log out"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate(backRoute)}
            className="inline-flex h-8 items-center gap-1 shrink-0 rounded-lg border border-border bg-white dark:bg-zinc-900 px-2.5 text-xs font-semibold text-foreground cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>
        )}
      </div>

      {/* LEFT PANEL: Product & Service Catalog */}
      <div
        className={`flex-1 flex-col min-w-0 min-h-0 ${
          mobileView === 'catalog' ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {/* Top Filter Bar */}
        <div className="p-3.5 border-b border-border bg-card flex flex-wrap items-center gap-2.5">
          {/* Products / Services Segmented Toggle */}
          <div className="inline-flex items-center rounded-lg border border-border bg-zinc-50 dark:bg-zinc-900 p-0.5">
            <button
              type="button"
              onClick={() => {
                setCatalogMode('products');
                setSelectedCategory('ALL');
                setSelectedSupplier('ALL');
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                catalogMode === 'products'
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Products
            </button>
            <button
              type="button"
              onClick={() => {
                setCatalogMode('services');
                setSelectedCategory('ALL');
                setSelectedSupplier('ALL');
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                catalogMode === 'services'
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              All Services
            </button>
          </div>

          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={
                catalogMode === 'services'
                  ? 'Search service or code...'
                  : 'Search product or SKU...'
              }
              className="h-9 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 pl-9 pr-8 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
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

          {catalogMode === 'products' && (
            <div className="grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex sm:items-center sm:gap-2.5">
              {/* Category Filter */}
              <div className="relative min-w-0 sm:w-44">
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="h-9 w-full appearance-none rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-8 text-xs sm:text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 cursor-pointer truncate"
                >
                  <option value="ALL">All Categories</option>
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              </div>

              {/* Supplier Filter */}
              <div className="relative min-w-0 sm:w-44">
                <select
                  value={selectedSupplier}
                  onChange={(e) => setSelectedSupplier(e.target.value)}
                  className="h-9 w-full appearance-none rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-8 text-xs sm:text-sm text-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 cursor-pointer truncate"
                >
                  <option value="ALL">All Suppliers</option>
                  {supplierOptions.map((sup) => (
                    <option key={sup} value={sup}>
                      {sup}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              </div>
            </div>
          )}
        </div>

        {/* Product List Table / Mobile Cards */}
        <div className="flex-1 overflow-y-auto">
          {catalogLoading ? (
            <div className="p-4 space-y-2.5">
              {Array.from({ length: 8 }).map((_, idx) => (
                <Skeleton key={idx} className="h-14 w-full rounded-lg" />
              ))}
            </div>
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="divide-y divide-border sm:hidden">
                {filteredCatalog.length === 0 ? (
                  <div className="py-16 px-4 text-center text-muted-foreground">
                    <p className="text-sm font-medium text-foreground">
                      No {catalogMode === 'services' ? 'services' : 'products'} found
                    </p>
                    <p className="text-xs mt-1">
                      {catalogMode === 'services'
                        ? 'Add services in Services → Service Catalog to see them here.'
                        : 'Try clearing your search or category filter.'}
                    </p>
                  </div>
                ) : (
                  filteredCatalog.map((item) => {
                    const outOfStock = !item.isService && item.stockQuantity <= 0;
                    return (
                      <div
                        key={item.productId}
                        onClick={() => !outOfStock && addToCart(item)}
                        className={`flex items-center justify-between gap-3 px-4 py-3.5 transition-colors ${
                          outOfStock
                            ? 'opacity-50 cursor-not-allowed'
                            : 'active:bg-muted/50 cursor-pointer'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground truncate">
                            {item.productName}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground truncate tabular-nums">
                            {item.sku}
                            {!item.isService && (
                              <>
                                {' · '}
                                <span
                                  className={
                                    outOfStock
                                      ? 'text-red-600 dark:text-red-400 font-medium'
                                      : 'text-emerald-600 dark:text-emerald-400 font-medium'
                                  }
                                >
                                  {item.stockQuantity} in stock
                                </span>
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5">
                          <span className="text-sm font-semibold tabular-nums text-foreground">
                            {formatCurrency(item.posPrice)}
                          </span>
                          <button
                            type="button"
                            disabled={outOfStock}
                            onClick={(e) => {
                              e.stopPropagation();
                              addToCart(item);
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-white dark:bg-zinc-900 text-foreground active:bg-zinc-900 active:text-white dark:active:bg-zinc-100 dark:active:text-zinc-900 transition-colors cursor-pointer disabled:opacity-40"
                            aria-label={`Add ${item.productName}`}
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Desktop Table */}
              <table className="hidden w-full text-left border-collapse sm:table">
              <thead className="sticky top-0 z-10 bg-zinc-50/95 dark:bg-zinc-900/95 backdrop-blur-xs border-b border-border">
                {catalogMode === 'services' ? (
                  <tr className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="py-2.5 px-4">Service Code</th>
                    <th className="py-2.5 px-4">Service Name</th>
                    <th className="py-2.5 px-4 text-right">Default Fee</th>
                    <th className="py-2.5 px-4 text-right w-16">Action</th>
                  </tr>
                ) : (
                  <tr className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="py-2.5 px-4">Product Details</th>
                    <th className="py-2.5 px-4">Category</th>
                    <th className="py-2.5 px-4 hidden xl:table-cell">
                      Supplier
                    </th>
                    <th className="py-2.5 px-4 text-center">Stock</th>
                    <th className="py-2.5 px-4 text-right">Price</th>
                    <th className="py-2.5 px-4 text-right w-14"></th>
                  </tr>
                )}
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {filteredCatalog.length === 0 ? (
                  <tr>
                    <td
                      colSpan={catalogMode === 'services' ? 4 : 6}
                      className="py-16 px-4 text-center text-muted-foreground"
                    >
                      <p className="text-sm font-medium text-foreground">
                        No {catalogMode === 'services' ? 'services' : 'products'}{' '}
                        found
                      </p>
                      <p className="text-xs mt-1">
                        {catalogMode === 'services'
                          ? 'Add services in Services → Service Catalog to see them here.'
                          : 'Try clearing your search or category filter.'}
                      </p>
                    </td>
                  </tr>
                ) : catalogMode === 'services' ? (
                  filteredCatalog.map((item) => (
                    <tr
                      key={item.productId}
                      onClick={() => addToCart(item)}
                      className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-4 text-[15px] font-normal tabular-nums text-foreground whitespace-nowrap">
                        {item.sku}
                      </td>
                      <td className="py-3.5 px-4 text-[15px] font-normal text-foreground">
                        {item.productName}
                      </td>
                      <td className="py-3.5 px-4 text-right text-[15px] font-normal tabular-nums text-foreground">
                        {formatCurrency(item.posPrice)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            addToCart(item);
                          }}
                          title={`Assign ${item.productName}`}
                          aria-label={`Assign ${item.productName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-white dark:bg-zinc-900 text-foreground hover:bg-zinc-900 hover:text-white dark:hover:bg-zinc-100 dark:hover:text-zinc-900 transition-colors cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  filteredCatalog.map((item) => {
                    const outOfStock = item.stockQuantity <= 0;
                    return (
                      <tr
                        key={item.productId}
                        onClick={() => !outOfStock && addToCart(item)}
                        className={`transition-colors ${
                          outOfStock
                            ? 'opacity-50 cursor-not-allowed'
                            : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/50 cursor-pointer'
                        }`}
                      >
                        <td className="py-3.5 px-4">
                          <p className="text-[15px] font-normal text-foreground">
                            {item.productName}
                          </p>
                          <p className="text-xs font-normal text-muted-foreground tabular-nums">
                            {item.sku}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-[15px] font-normal text-foreground">
                          {item.categoryName}
                        </td>
                        <td className="py-3.5 px-4 text-[15px] font-normal text-foreground hidden xl:table-cell truncate max-w-[180px]">
                          {item.supplierName}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`text-[15px] font-normal tabular-nums ${
                              outOfStock
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {item.stockQuantity}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right text-[15px] font-normal tabular-nums text-foreground">
                          {formatCurrency(item.posPrice)}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            disabled={outOfStock}
                            onClick={(e) => {
                              e.stopPropagation();
                              addToCart(item);
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-white dark:bg-zinc-900 text-foreground hover:bg-zinc-900 hover:text-white dark:hover:bg-zinc-100 dark:hover:text-zinc-900 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            aria-label={`Add ${item.productName}`}
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            </>
          )}
        </div>

        {/* Sticky Mobile Cart Bar */}
        {cart.length > 0 && (
          <div className="lg:hidden shrink-0 border-t border-border bg-card px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setMobileView('checkout')}
              className="flex h-11 w-full items-center justify-between rounded-xl bg-zinc-900 dark:bg-zinc-100 px-4 text-sm font-semibold text-white dark:text-zinc-900 shadow-sm cursor-pointer active:opacity-90"
            >
              <span className="inline-flex items-center gap-2">
                <ShoppingCart className="h-4 w-4" />
                <span className="tabular-nums">
                  {cart.reduce((s, c) => s + c.quantity, 0)}{' '}
                  {cart.reduce((s, c) => s + c.quantity, 0) === 1 ? 'item' : 'items'}
                </span>
              </span>
              <span className="tabular-nums">
                Checkout • {formatCurrency(grandTotal)}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* RIGHT PANEL: Checkout & Keypad */}
      <div
        className={`w-full flex-1 lg:flex-none lg:w-[480px] xl:w-[540px] border-t lg:border-t-0 lg:border-l border-border bg-card flex-col shrink-0 min-h-0 overflow-hidden ${
          mobileView === 'checkout' ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {/* Checkout Header */}
        <div className="px-3.5 py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-2 shrink-0">
          <h2 className="text-sm font-bold uppercase tracking-wider text-foreground whitespace-nowrap">
            Checkout
          </h2>

          <div className="flex items-center gap-1.5">
            {canManageShift &&
              (activeShift ? (
                <button
                  type="button"
                  onClick={() => setCloseShiftOpen(true)}
                  className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 text-[11px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 transition-colors cursor-pointer"
                  title="Active shift open — click to close shift"
                >
                  <Wallet className="h-3 w-3 shrink-0" />
                  <span>
                    Shift • {formatCurrency(activeShift.totalExpected)}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStartShiftOpen(true)}
                  className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 transition-colors cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  <span>Start Shift</span>
                </button>
              ))}

            <button
              type="button"
              onClick={() => setHeldModalOpen(true)}
              className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 px-2 text-[11px] font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
            >
              <PauseCircle className="h-3 w-3" />
              <span>Held ({heldOrders.length})</span>
            </button>

            {posOnly ? (
              <button
                type="button"
                onClick={() => setLogoutModalOpen(true)}
                className="hidden lg:inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-2.5 text-[11px] font-semibold text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors cursor-pointer"
                title="Log out"
              >
                <LogOut className="h-3 w-3" />
                <span>Log out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate(backRoute)}
                className="hidden lg:inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-border bg-white dark:bg-zinc-900 px-2 text-[11px] font-semibold text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>Back</span>
              </button>
            )}
          </div>
        </div>

        {/* Customer Info */}
        <div className="px-4 py-2.5 border-b border-border grid grid-cols-2 items-end gap-2.5 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1 mb-1">
              <label className="block truncate text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Customer Name
              </label>
              <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
                {customerName.length}/80
              </span>
            </div>
            <input
              type="text"
              value={customerName}
              maxLength={80}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Optional"
              className="h-9 sm:h-8 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1 mb-1">
              <label className="block truncate text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Contact No. <span className="text-red-500">*</span>
              </label>
              <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
                {contactNumber.length}/11
              </span>
            </div>
            <input
              ref={contactInputRef}
              type="text"
              value={contactNumber}
              maxLength={11}
              required
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '');
                setContactNumber(digits);
                if (contactError && /^09\d{9}$/.test(digits)) {
                  setContactError(false);
                }
              }}
              placeholder="09XXXXXXXXX"
              className={`h-9 sm:h-8 w-full rounded-lg border bg-white dark:bg-zinc-900 px-2.5 text-xs tabular-nums text-foreground placeholder:text-muted-foreground focus:outline-none transition-colors ${
                contactError
                  ? 'border-red-500 dark:border-red-500 focus:border-red-500 dark:focus:border-red-500'
                  : 'border-border focus:border-zinc-400 dark:focus:border-zinc-500'
              }`}
            />
          </div>
        </div>

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto px-3.5 py-2 space-y-2 min-h-[72px]">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground py-4">
              <ShoppingCart className="h-6 w-6 opacity-30 mb-1" />
              <p className="text-[11px] font-semibold uppercase tracking-wider">
                Cart is empty
              </p>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.cartId}
                className="rounded-lg border border-border bg-zinc-50/60 dark:bg-zinc-900/40 p-2.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">
                      {item.product.productName}
                    </p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      {formatCurrency(
                        item.customPrice ?? Number(item.product.posPrice)
                      )}{' '}
                      each
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.cartId)}
                    className="text-muted-foreground hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {item.product.isService && mechanics.length > 0 && (
                  <div className="relative">
                    <select
                      value={item.mechanicId ?? ''}
                      onChange={(e) =>
                        updateCartMechanic(
                          item.cartId,
                          e.target.value ? Number(e.target.value) : null
                        )
                      }
                      className="h-7 w-full appearance-none rounded-md border border-border bg-white dark:bg-zinc-900 pl-2.5 pr-7 text-[11px] text-foreground focus:outline-none"
                    >
                      <option value="">Assign mechanic...</option>
                      {mechanics.map((m) => (
                        <option key={m.mechanicId} value={m.mechanicId}>
                          Mechanic: {m.fullName}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center rounded-md border border-border bg-white dark:bg-zinc-900">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.cartId, -1)}
                      className="h-6 w-6 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="px-2.5 text-xs font-semibold tabular-nums text-foreground">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.cartId, 1)}
                      className="h-6 w-6 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>

                  <span className="text-xs font-bold tabular-nums text-foreground">
                    {formatCurrency(
                      (item.customPrice ?? Number(item.product.posPrice)) *
                        item.quantity
                    )}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Totals & Payment Controls */}
        <div className="border-t border-border px-4 py-2 space-y-1.5 bg-zinc-50/40 dark:bg-zinc-900/30 shrink-0">
          {/* Totals */}
          <div className="space-y-0.5 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>SUBTOTAL</span>
              <span className="tabular-nums text-foreground">
                {formatCurrency(subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>TAX ({activeTaxRate}%)</span>
              <span className="tabular-nums text-foreground">
                {formatCurrency(taxAmount)}
              </span>
            </div>
            <div className="flex justify-between items-baseline pt-1 border-t border-border">
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                Grand Total
              </span>
              <span className="text-base font-bold tabular-nums text-foreground">
                {formatCurrency(grandTotal)}
              </span>
            </div>
          </div>

          {/* Amount Tendered + Change */}
          <div className="grid grid-cols-5 gap-2">
            <div className="col-span-3">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">
                Amount Tendered
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                  ₱
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={
                    paymentMethod === 'Cash'
                      ? tenderedInput
                      : grandTotal.toFixed(2)
                  }
                  disabled={paymentMethod !== 'Cash'}
                  onChange={(e) =>
                    setTenderedInput(
                      e.target.value.replace(/[^0-9.]/g, '')
                    )
                  }
                  placeholder="0.00"
                  className="h-8 w-full rounded-lg border border-zinc-400 dark:border-zinc-600 bg-white dark:bg-zinc-900 pl-6 pr-2.5 text-sm font-bold tabular-nums text-foreground focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>
            <div className="col-span-2">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">
                Change
              </label>
              <div className="h-8 rounded-lg border border-border bg-zinc-100/80 dark:bg-zinc-900 px-2.5 flex items-center text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatCurrency(changeAmount)}
              </div>
            </div>
          </div>

          {/* Payment Methods */}
          <div className="grid grid-cols-3 gap-1.5">
            {(['Cash', 'GCash', 'PayMaya'] as const).map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => setPaymentMethod(method)}
                className={`h-7 rounded-lg text-[11px] font-semibold uppercase tracking-wider border transition-colors cursor-pointer ${
                  paymentMethod === method
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
                    : 'bg-white dark:bg-zinc-900 text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {method}
              </button>
            ))}
          </div>

          {/* Quick Cash Presets */}
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPaymentMethod('Cash');
                setTenderedInput(grandTotal.toFixed(2));
              }}
              className="h-6 rounded-md border border-border bg-white dark:bg-zinc-900 text-[10px] font-semibold uppercase text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Exact
            </button>
            {[100, 500, 1000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setPaymentMethod('Cash');
                  setTenderedInput(String(preset));
                }}
                className="h-6 rounded-md border border-border bg-white dark:bg-zinc-900 text-[10px] font-semibold tabular-nums text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                ₱{preset}
              </button>
            ))}
          </div>

          {/* Numeric Keypad */}
          <div className="grid grid-cols-4 gap-1">
            {['7', '8', '9', 'CLR', '4', '5', '6', 'DEL', '1', '2', '3', '.'].map(
              (key) => {
                const isDestructive = key === 'CLR' || key === 'DEL';
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleKeypadPress(key)}
                    className={`h-8 rounded-md border text-xs font-bold transition-colors cursor-pointer ${
                      isDestructive
                        ? 'border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50'
                        : 'border-border bg-white dark:bg-zinc-900 text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {key}
                  </button>
                );
              }
            )}
            <button
              type="button"
              onClick={() => handleKeypadPress('0')}
              className="col-span-2 h-8 rounded-md border border-border bg-white dark:bg-zinc-900 text-xs font-bold text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => handleKeypadPress('00')}
              className="col-span-2 h-8 rounded-md border border-border bg-white dark:bg-zinc-900 text-xs font-bold text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              00
            </button>
          </div>

          {/* Hold + Complete Sale */}
          {canProcessSale && (
            <div className="grid grid-cols-3 gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleHoldOrder}
                disabled={cart.length === 0 || submittingSale}
                className="h-9 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/60 transition-colors cursor-pointer disabled:opacity-40"
              >
                Hold
              </button>
              <button
                type="button"
                onClick={handleRequestCompleteSale}
                disabled={cart.length === 0 || submittingSale || !activeShift}
                className="col-span-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-xs font-semibold uppercase tracking-wider text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-40"
              >
                {submittingSale && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>Complete Sale</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Start Shift Modal */}
      {shiftChecked && (
        <StartShiftModal
          isOpen={startShiftOpen}
          onClose={() => setStartShiftOpen(false)}
          onBack={() => {
            if (posOnly) {
              setStartShiftOpen(false);
              setLogoutModalOpen(true);
            } else {
              navigate(backRoute);
            }
          }}
          onStarted={(shift) => setActiveShift(shift)}
        />
      )}

      {/* Close Shift Modal */}
      <CloseShiftModal
        key={activeShift?.shiftId ?? 'none'}
        shift={activeShift}
        isOpen={closeShiftOpen}
        onClose={() => setCloseShiftOpen(false)}
        onClosed={() => {
          setActiveShift(null);
          if (!posOnly) {
            navigate(backRoute);
          }
        }}
      />

      {/* POS-only Logout Confirmation Modal */}
      <BaseModal
        isOpen={logoutModalOpen}
        onClose={() => {
          if (!loggingOut) setLogoutModalOpen(false);
        }}
        title="Log out"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {activeShift
              ? 'You still have an active shift open. Are you sure you want to log out of the POS Terminal?'
              : 'Are you sure you want to log out of your account?'}
          </p>
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setLogoutModalOpen(false)}
              disabled={loggingOut}
              className="h-9 cursor-pointer rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmLogout()}
              disabled={loggingOut}
              className="h-9 cursor-pointer rounded-lg bg-red-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
            >
              {loggingOut ? 'Logging out...' : 'Log out'}
            </button>
          </div>
        </div>
      </BaseModal>

      {/* Review & Confirm Sale Modal */}
      <ConfirmSaleModal
        isOpen={confirmSaleOpen}
        submitting={submittingSale}
        customerName={customerName.trim() || 'Walk-in Customer'}
        contactNumber={contactNumber.trim()}
        paymentMethod={paymentMethod}
        items={cart.map((c) => {
          const unitPrice = c.customPrice ?? Number(c.product.posPrice);
          return {
            cartId: c.cartId,
            productName: c.product.productName,
            sku: c.product.sku,
            quantity: c.quantity,
            unitPrice,
            lineTotal: unitPrice * c.quantity,
            mechanicName:
              mechanics.find((m) => m.mechanicId === c.mechanicId)?.fullName ??
              null,
          };
        })}
        subtotal={subtotal}
        taxRate={activeTaxRate}
        taxAmount={taxAmount}
        grandTotal={grandTotal}
        amountTendered={amountTendered}
        changeAmount={changeAmount}
        onClose={() => setConfirmSaleOpen(false)}
        onConfirm={() => void handleConfirmCompleteSale()}
      />

      {/* Assign Service Modal */}
      {pendingService && (
        <AssignServiceModal
          key={pendingService.productId}
          service={pendingService}
          mechanics={mechanics}
          onClose={() => setPendingService(null)}
          onConfirm={addServiceToCart}
        />
      )}

      {/* Receipt Modal */}
      <PosReceiptModal
        receipt={receipt}
        storeSettings={systemSettings}
        onClose={() => setReceipt(null)}
      />

      {/* Held Orders Modal */}
      <BaseModal
        isOpen={heldModalOpen}
        onClose={() => setHeldModalOpen(false)}
        title={`Held Orders (${heldOrders.length})`}
        maxWidth="md"
      >
        {heldOrders.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No orders currently on hold.
          </p>
        ) : (
          <div className="space-y-2.5">
            {heldOrders.map((held) => (
              <div
                key={held.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">
                    {held.customerName}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {held.items.length} item(s) •{' '}
                    {formatCurrency(held.totalAmount)} • Held at {held.heldAt}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleResumeHeld(held)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-3 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 cursor-pointer"
                  >
                    <Play className="h-3 w-3" />
                    <span>Resume</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteHeld(held.id)}
                    className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    aria-label="Delete held order"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </BaseModal>
    </div>
  );
}

export default PosTerminalPage;
