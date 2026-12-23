import { useEffect, useState } from 'react';
import {
  ChevronDown,
  Loader2,
  Minus,
  PackageCheck,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import {
  inventoryApi,
  type InventoryItem,
} from '../../../config/api/inventory.api';

interface BulkReasonOption {
  label: string;
  type: 'RESTOCK' | 'DEDUCT';
}

const BULK_REASONS: BulkReasonOption[] = [
  { label: 'Restock', type: 'RESTOCK' },
  { label: 'Lost', type: 'DEDUCT' },
  { label: 'Damaged', type: 'DEDUCT' },
];

interface SelectedRow {
  item: InventoryItem;
  quantity: number;
  reason: string;
}

interface BulkAdjustInventoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function getReasonType(reason: string): 'RESTOCK' | 'DEDUCT' {
  return BULK_REASONS.find((r) => r.label === reason)?.type ?? 'RESTOCK';
}

export function BulkAdjustInventoryModal({
  isOpen,
  onClose,
  onSuccess,
}: BulkAdjustInventoryModalProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [searchResults, setSearchResults] = useState<InventoryItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const [rows, setRows] = useState<SelectedRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    let cancelled = false;
    inventoryApi
      .getAll({ page: 1, size: 15, search: debouncedSearch })
      .then((res) => {
        if (!cancelled) {
          setSearchResults(res.data?.items ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSearchResults([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setSearching(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch]);

  const selectedIds = new Set(rows.map((r) => r.item.inventoryId));
  const availableResults = searchResults.filter(
    (item) => !selectedIds.has(item.inventoryId)
  );

  const addRow = (item: InventoryItem) => {
    setRows((prev) => [
      ...prev,
      {
        item,
        quantity: 1,
        reason: 'Restock',
      },
    ]);
    setSearchTerm('');
    setDropdownOpen(false);
    setError(null);
  };

  const removeRow = (inventoryId: number) => {
    setRows((prev) => prev.filter((r) => r.item.inventoryId !== inventoryId));
    setError(null);
  };

  const updateRowQty = (inventoryId: number, nextQty: number) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.item.inventoryId !== inventoryId) return row;
        const type = getReasonType(row.reason);
        const clamped =
          type === 'DEDUCT'
            ? Math.max(0, Math.min(nextQty, row.item.quantity))
            : Math.max(0, Math.min(nextQty, 999999));
        return { ...row, quantity: clamped };
      })
    );
    setError(null);
  };

  const updateRowReason = (inventoryId: number, nextReason: string) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.item.inventoryId !== inventoryId) return row;
        const type = getReasonType(nextReason);
        const clampedQty =
          type === 'DEDUCT'
            ? Math.min(row.quantity, row.item.quantity)
            : Math.max(1, row.quantity);
        return { ...row, reason: nextReason, quantity: clampedQty };
      })
    );
    setError(null);
  };

  const totalRestocked = rows.reduce(
    (sum, r) => (getReasonType(r.reason) === 'RESTOCK' ? sum + r.quantity : sum),
    0
  );
  const totalDeducted = rows.reduce(
    (sum, r) => (getReasonType(r.reason) === 'DEDUCT' ? sum + r.quantity : sum),
    0
  );

  const handleSubmit = async () => {
    if (rows.length === 0) {
      setError('Select at least one product to adjust.');
      return;
    }

    for (const row of rows) {
      const type = getReasonType(row.reason);
      if (row.quantity <= 0) {
        setError(
          `Quantity for "${row.item.productName}" must be at least 1.`
        );
        return;
      }
      if (type === 'DEDUCT' && row.quantity > row.item.quantity) {
        setError(
          `Cannot deduct ${row.quantity} from "${row.item.productName}" (current stock: ${row.item.quantity}).`
        );
        return;
      }
    }

    setError(null);
    setSubmitting(true);
    try {
      await inventoryApi.bulkAdjust({
        items: rows.map((row) => ({
          inventoryId: row.item.inventoryId,
          adjustmentType: getReasonType(row.reason),
          quantity: row.quantity,
          reason: row.reason,
        })),
      });
      toast.success(
        `Adjusted ${rows.length} inventory item${rows.length === 1 ? '' : 's'} successfully.`
      );
      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to apply adjustments.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Bulk Adjust / Restock Inventory"
      maxWidth="5xl"
    >
      <div className="space-y-4">
        {/* Search & Select Products */}
        <div className="relative">
          <label
            htmlFor="bulk-inventory-search"
            className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
          >
            Search &amp; Select Products
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <input
              id="bulk-inventory-search"
              type="text"
              value={searchTerm}
              onFocus={() => setDropdownOpen(true)}
              onBlur={() => {
                window.setTimeout(() => setDropdownOpen(false), 150);
              }}
              onChange={(e) => {
                setSearching(true);
                setSearchTerm(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder="Search products by name or SKU..."
              disabled={submitting}
              className="h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-9 pr-3 text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60"
            />
          </div>

          {dropdownOpen && (
            <div className="absolute z-30 mt-1.5 w-full max-h-56 overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-lg">
              {searching ? (
                <div className="flex items-center justify-center gap-2 py-4 text-xs text-zinc-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Searching...</span>
                </div>
              ) : availableResults.length === 0 ? (
                <p className="py-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  No matching products available to add.
                </p>
              ) : (
                <ul className="divide-y divide-zinc-200/70 dark:divide-zinc-800">
                  {availableResults.map((item) => (
                    <li key={item.inventoryId}>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => addRow(item)}
                        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {item.productName}
                          </p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                            {item.sku} · {item.categoryName}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300 tabular-nums shrink-0">
                          Stock: {item.quantity}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Selected Items List (Mobile Cards + Desktop Table) */}
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          {/* Mobile Card List */}
          <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80 max-h-72 overflow-y-auto md:hidden">
            {rows.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                Search and select products above to queue bulk restock or
                deduction adjustments.
              </p>
            ) : (
              rows.map((row) => {
                const type = getReasonType(row.reason);
                const maxDeduct = row.item.quantity;
                return (
                  <div key={row.item.inventoryId} className="space-y-2.5 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-950 dark:text-zinc-100 leading-snug">
                          {row.item.productName}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {row.item.sku} · Stock: {row.item.quantity}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => removeRow(row.item.inventoryId)}
                        aria-label={`Remove ${row.item.productName}`}
                        className="shrink-0 rounded-md p-1.5 text-zinc-400 hover:bg-red-500/10 hover:text-red-600 transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={submitting || row.quantity <= 1}
                          onClick={() =>
                            updateRowQty(row.item.inventoryId, row.quantity - 1)
                          }
                          aria-label="Decrease quantity"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 cursor-pointer disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={row.quantity}
                          disabled={submitting}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '');
                            updateRowQty(
                              row.item.inventoryId,
                              digits === '' ? 0 : Number.parseInt(digits, 10)
                            );
                          }}
                          className="h-8 w-14 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-center text-sm font-medium tabular-nums text-zinc-950 dark:text-zinc-100 outline-none"
                        />
                        <button
                          type="button"
                          disabled={
                            submitting ||
                            (type === 'DEDUCT' && row.quantity >= maxDeduct)
                          }
                          onClick={() =>
                            updateRowQty(row.item.inventoryId, row.quantity + 1)
                          }
                          aria-label="Increase quantity"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 cursor-pointer disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="relative flex-1 max-w-[140px]">
                        <select
                          value={row.reason}
                          disabled={submitting}
                          onChange={(e) =>
                            updateRowReason(row.item.inventoryId, e.target.value)
                          }
                          className="h-8 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-2.5 pr-7 text-xs font-medium text-zinc-950 dark:text-zinc-100 outline-none cursor-pointer"
                        >
                          {BULK_REASONS.map((opt) => (
                            <option key={opt.label} value={opt.label}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto max-h-72 md:block">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-900/95 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Product Description</th>
                  <th className="px-4 py-3 text-center">Current Stock</th>
                  <th className="px-4 py-3 text-center">Quantity</th>
                  <th className="px-4 py-3">Reason for Adjustment</th>
                  <th className="px-4 py-3 text-center w-20">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80 text-sm">
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-xs text-zinc-500 dark:text-zinc-400"
                    >
                      Search and select products above to queue bulk restock or
                      deduction adjustments.
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => {
                    const type = getReasonType(row.reason);
                    const maxDeduct = row.item.quantity;
                    return (
                      <tr key={row.item.inventoryId}>
                        <td className="px-4 py-3">
                          <p className="text-sm font-medium text-zinc-950 dark:text-zinc-100">
                            {row.item.productName}
                          </p>
                          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                            {row.item.sku}
                          </p>
                        </td>

                        <td className="px-4 py-3 text-center text-sm font-medium text-zinc-900 dark:text-zinc-100 tabular-nums">
                          {row.item.quantity}
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              disabled={submitting || row.quantity <= 1}
                              onClick={() =>
                                updateRowQty(
                                  row.item.inventoryId,
                                  row.quantity - 1
                                )
                              }
                              aria-label="Decrease quantity"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={row.quantity}
                              disabled={submitting}
                              onChange={(e) => {
                                const digits = e.target.value.replace(
                                  /\D/g,
                                  ''
                                );
                                updateRowQty(
                                  row.item.inventoryId,
                                  digits === '' ? 0 : Number.parseInt(digits, 10)
                                );
                              }}
                              className="h-8 w-16 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-center text-sm font-medium tabular-nums text-zinc-950 dark:text-zinc-100 outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                            />
                            <button
                              type="button"
                              disabled={
                                submitting ||
                                (type === 'DEDUCT' && row.quantity >= maxDeduct)
                              }
                              onClick={() =>
                                updateRowQty(
                                  row.item.inventoryId,
                                  row.quantity + 1
                                )
                              }
                              aria-label="Increase quantity"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <div className="relative w-48">
                            <select
                              value={row.reason}
                              disabled={submitting}
                              onChange={(e) =>
                                updateRowReason(
                                  row.item.inventoryId,
                                  e.target.value
                                )
                              }
                              className="h-9 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-xs font-medium text-zinc-950 dark:text-zinc-100 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 cursor-pointer"
                            >
                              {BULK_REASONS.map((opt) => (
                                <option key={opt.label} value={opt.label}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                          </div>
                        </td>

                        <td className="px-4 py-3 text-center">
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => removeRow(row.item.inventoryId)}
                            aria-label={`Remove ${row.item.productName}`}
                            className="rounded-md p-1.5 text-zinc-400 hover:bg-red-500/10 hover:text-red-600 transition-colors cursor-pointer disabled:opacity-40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 px-4 py-3 text-xs">
          <span className="text-zinc-600 dark:text-zinc-400">
            Products Selected:{' '}
            <strong className="font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
              {rows.length}
            </strong>
          </span>
          <span className="text-zinc-600 dark:text-zinc-400">
            Total Restock Units:{' '}
            <strong className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
              +{totalRestocked}
            </strong>
          </span>
          <span className="text-zinc-600 dark:text-zinc-400">
            Total Deducted Units:{' '}
            <strong className="font-semibold text-red-600 dark:text-red-400 tabular-nums">
              -{totalDeducted}
            </strong>
          </span>
        </div>

        {error && (
          <p
            role="alert"
            className="text-xs font-medium text-red-600 dark:text-red-400"
          >
            {error}
          </p>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-zinc-200/70 dark:border-zinc-800 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={submitting || rows.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <PackageCheck className="h-4 w-4" />
            )}
            <span>{submitting ? 'Applying...' : 'Confirm Adjustments'}</span>
          </button>
        </div>
      </div>
    </BaseModal>
  );
}
