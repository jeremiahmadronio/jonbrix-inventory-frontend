import { useEffect, useState } from 'react';
import {
  Bell,
  ChevronDown,
  Loader2,
  Lock,
  Receipt,
  Save,
  Store,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  settingsApi,
  type UpdateSystemSettingsPayload,
} from '../../config/api/settings.api';

type SettingsSectionId = 'store' | 'pos' | 'notifications' | 'security';

const SETTINGS_SECTIONS: {
  id: SettingsSectionId;
  label: string;
  description: string;
  icon: LucideIcon;
}[] = [
  {
    id: 'store',
    label: 'Store & General',
    description: 'Business info, address, and locale',
    icon: Store,
  },
  {
    id: 'pos',
    label: 'POS & Checkout',
    description: 'Tax rate, receipt format, and checkout defaults',
    icon: Receipt,
  },
  {
    id: 'notifications',
    label: 'Notifications',
    description: 'Stock alerts, order updates, and emails',
    icon: Bell,
  },
  {
    id: 'security',
    label: 'Security',
    description: 'Session timeout, password rules, and 2FA',
    icon: Lock,
  },
];

function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
          checked
            ? 'bg-zinc-900 dark:bg-zinc-100'
            : 'bg-zinc-200 dark:bg-zinc-700'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white dark:bg-zinc-950 transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const [activeSection, setActiveSection] =
    useState<SettingsSectionId>('store');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Store & General
  const [storeName, setStoreName] = useState(
    'JONBRIX Motorcycle Parts & Accessories'
  );
  const [storeAddress, setStoreAddress] = useState(
    'Blk 77 Lot 68 Ascencion Ave., Greater Lagro, Quezon City'
  );
  const [storePhone, setStorePhone] = useState('0917-000-0000');
  const [timezone, setTimezone] = useState('Asia/Manila');

  // POS & Checkout
  const [taxRate, setTaxRate] = useState('3');
  const [receiptFooter, setReceiptFooter] = useState(
    'Thank you for shopping with us!'
  );
  const [autoPrintReceipt, setAutoPrintReceipt] = useState(false);
  const [warnLowStockPos, setWarnLowStockPos] = useState(true);

  // Notifications
  const [notifyLowStock, setNotifyLowStock] = useState(true);
  const [notifyOrders, setNotifyOrders] = useState(true);
  const [notifyReturns, setNotifyReturns] = useState(true);
  const [notifySecurity, setNotifySecurity] = useState(true);

  // Security
  const [sessionTimeout, setSessionTimeout] = useState('30');
  const [singleSession, setSingleSession] = useState(true);
  const [enforceStrongPwd, setEnforceStrongPwd] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await settingsApi.getSystemSettings();
        if (cancelled || !res.data) return;
        const s = res.data;
        setStoreName(s.storeName);
        setStoreAddress(s.storeAddress);
        setStorePhone(s.storePhone);
        setTimezone(s.timezone);
        setTaxRate(String(s.taxRate));
        setReceiptFooter(s.receiptFooter);
        setAutoPrintReceipt(Boolean(s.autoPrintReceipt));
        setWarnLowStockPos(Boolean(s.warnLowStockPos));
        setNotifyLowStock(Boolean(s.notifyLowStock));
        setNotifyOrders(Boolean(s.notifyOrders));
        setNotifyReturns(Boolean(s.notifyReturns));
        setNotifySecurity(Boolean(s.notifySecurity));
        setSessionTimeout(String(s.sessionTimeoutMinutes));
        setSingleSession(Boolean(s.singleSession));
        setEnforceStrongPwd(Boolean(s.enforceStrongPassword));
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error ? err.message : 'Failed to load settings.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = async (
    sectionLabel: string,
    payload: UpdateSystemSettingsPayload
  ) => {
    setSaving(true);
    try {
      const res = await settingsApi.updateSystemSettings(payload);
      if (res.data) {
        window.dispatchEvent(
          new CustomEvent('jonbrix:settings-updated', { detail: res.data })
        );
      }
      toast.success(`${sectionLabel} settings saved.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to save settings.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Navigation */}
        <nav
          aria-label="Settings sections"
          className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-card p-2 lg:col-span-3 lg:flex lg:flex-col"
        >
          {SETTINGS_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const isActive = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`flex min-w-0 cursor-pointer items-center gap-2 rounded-lg px-2.5 sm:px-3 py-2.5 text-left text-xs sm:text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{sec.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Panel */}
        <section className="rounded-xl border border-border bg-card p-5 sm:p-6 lg:col-span-9">
          {activeSection === 'store' && (
            <div className="space-y-5">
              <div className="border-b border-border pb-4">
                <h2 className="text-base font-semibold text-foreground">
                  Store &amp; General
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Business details shown on receipts and system reports
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-sm font-medium text-foreground">
                    Store Name
                  </label>
                  <input
                    type="text"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-sm text-foreground outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-sm font-medium text-foreground">
                    Store Address
                  </label>
                  <input
                    type="text"
                    value={storeAddress}
                    onChange={(e) => setStoreAddress(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-sm text-foreground outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-foreground">
                    Contact Number
                  </label>
                  <input
                    type="text"
                    value={storePhone}
                    onChange={(e) => setStorePhone(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-sm text-foreground outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-foreground">
                    Timezone
                  </label>
                  <div className="relative">
                    <select
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="h-10 w-full cursor-pointer appearance-none rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-foreground outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                    >
                      <option value="Asia/Manila">
                        Asia/Manila (GMT+8, PHP ₱)
                      </option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  </div>
                </div>
              </div>

              <div className="flex justify-end border-t border-border pt-4">
                <button
                  type="button"
                  disabled={loading || saving}
                  onClick={() =>
                    void handleSave('Store & General', {
                      storeName: storeName.trim(),
                      storeAddress: storeAddress.trim(),
                      storePhone: storePhone.trim(),
                      timezone,
                    })
                  }
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>Save Changes</span>
                </button>
              </div>
            </div>
          )}

          {activeSection === 'pos' && (
            <div className="space-y-5">
              <div className="border-b border-border pb-4">
                <h2 className="text-base font-semibold text-foreground">
                  POS &amp; Checkout
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Tax calculation and 80mm thermal receipt defaults
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-foreground">
                    Default Tax Rate (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={taxRate}
                    onChange={(e) => setTaxRate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-sm text-foreground outline-none focus:border-zinc-400 dark:focus:border-zinc-500 tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-foreground">
                    Thermal Receipt Paper
                  </label>
                  <input
                    type="text"
                    value="80mm Thermal Roll"
                    disabled
                    className="h-10 w-full rounded-lg border border-border bg-muted/50 px-3 text-sm text-muted-foreground"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-sm font-medium text-foreground">
                    Receipt Footer Message
                  </label>
                  <input
                    type="text"
                    value={receiptFooter}
                    onChange={(e) => setReceiptFooter(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-white dark:bg-zinc-900 px-3 text-sm text-foreground outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                  />
                </div>
              </div>

              <div className="divide-y divide-border/70 border-t border-border pt-4">
                <ToggleSwitch
                  checked={autoPrintReceipt}
                  onChange={setAutoPrintReceipt}
                  label="Auto-open print dialog after checkout"
                  description="Immediately open the 80mm thermal receipt print preview when a sale is completed."
                />
                <ToggleSwitch
                  checked={warnLowStockPos}
                  onChange={setWarnLowStockPos}
                  label="Highlight low-stock items in POS"
                  description="Show amber stock warnings when an item is at or below its reorder level."
                />
              </div>

              <div className="flex justify-end border-t border-border pt-4">
                <button
                  type="button"
                  disabled={loading || saving}
                  onClick={() => {
                    const parsedTax = Number(taxRate);
                    if (
                      Number.isNaN(parsedTax) ||
                      parsedTax < 0 ||
                      parsedTax > 100
                    ) {
                      toast.error('Tax rate must be between 0 and 100.');
                      return;
                    }
                    void handleSave('POS & Checkout', {
                      taxRate: parsedTax,
                      receiptFooter: receiptFooter.trim(),
                      autoPrintReceipt,
                      warnLowStockPos,
                    });
                  }}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>Save Changes</span>
                </button>
              </div>
            </div>
          )}

          {activeSection === 'notifications' && (
            <div className="space-y-5">
              <div className="border-b border-border pb-4">
                <h2 className="text-base font-semibold text-foreground">
                  Notification Preferences
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Choose which store events generate alerts in your Notification
                  Center
                </p>
              </div>

              <div className="divide-y divide-border/70">
                <ToggleSwitch
                  checked={notifyLowStock}
                  onChange={setNotifyLowStock}
                  label="Low stock & out-of-stock alerts"
                  description="Alert when any tracked product falls at or below its reorder level."
                />
                <ToggleSwitch
                  checked={notifyOrders}
                  onChange={setNotifyOrders}
                  label="Purchase order updates"
                  description="Notify when purchase orders are created, received, or voided."
                />
                <ToggleSwitch
                  checked={notifyReturns}
                  onChange={setNotifyReturns}
                  label="Customer & supplier returns"
                  description="Notify when new return or refund requests are logged."
                />
                <ToggleSwitch
                  checked={notifySecurity}
                  onChange={setNotifySecurity}
                  label="Security & user account alerts"
                  description="Notify on failed login lockouts, new accounts, and role changes."
                />
              </div>

              <div className="flex justify-end border-t border-border pt-4">
                <button
                  type="button"
                  disabled={loading || saving}
                  onClick={() =>
                    void handleSave('Notification', {
                      notifyLowStock,
                      notifyOrders,
                      notifyReturns,
                      notifySecurity,
                    })
                  }
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>Save Changes</span>
                </button>
              </div>
            </div>
          )}

          {activeSection === 'security' && (
            <div className="space-y-5">
              <div className="border-b border-border pb-4">
                <h2 className="text-base font-semibold text-foreground">
                  Security
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Session policies and password requirements across the system
                </p>
              </div>

              <div className="divide-y divide-border/70">
                <div className="flex flex-col gap-3 py-3 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <label
                      htmlFor="idle-session-timeout"
                      className="text-sm font-medium text-foreground"
                    >
                      Idle Session Timeout
                    </label>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Automatically sign out inactive users after the selected
                      duration.
                    </p>
                  </div>
                  <div className="relative w-full shrink-0 sm:w-64">
                    <select
                      id="idle-session-timeout"
                      value={sessionTimeout}
                      onChange={(e) => setSessionTimeout(e.target.value)}
                      className="h-9 w-full cursor-pointer appearance-none rounded-lg border border-border bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-foreground outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                    >
                      <option value="15">15 minutes</option>
                      <option value="30">30 minutes (Recommended)</option>
                      <option value="60">1 hour</option>
                      <option value="0">Never</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  </div>
                </div>
                <ToggleSwitch
                  checked={singleSession}
                  onChange={setSingleSession}
                  label="Single active session per account"
                  description="Prevent simultaneous logins from multiple devices without confirmation."
                />
                <ToggleSwitch
                  checked={enforceStrongPwd}
                  onChange={setEnforceStrongPwd}
                  label="Enforce strong password policy"
                  description="Require at least 8 characters with uppercase, lowercase, number, and special character."
                />
              </div>

              <div className="flex justify-end border-t border-border pt-4">
                <button
                  type="button"
                  disabled={loading || saving}
                  onClick={() =>
                    void handleSave('Security', {
                      sessionTimeoutMinutes: Number(sessionTimeout) || 0,
                      singleSession,
                      enforceStrongPassword: enforceStrongPwd,
                    })
                  }
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>Save Changes</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
