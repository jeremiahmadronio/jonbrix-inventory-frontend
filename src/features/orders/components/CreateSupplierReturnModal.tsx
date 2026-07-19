import { useEffect, useState, type FormEvent } from 'react';
import { ChevronDown, Loader2, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import { orderApi } from '../../../config/api/order.api';
import {
  supplierApi,
  type SupplierItem,
  type SupplierProductSummary,
} from '../../../config/api/supplier.api';

const MAX_REASON_LENGTH = 300;

interface DraftReturnRow {
  key: number;
  productId: string;
  quantity: string;
}

interface CreateSupplierReturnModalProps {
  isOpen: boolean;
  suppliers: SupplierItem[];
  onClose: () => void;
  onSuccess: () => void;
}

export function CreateSupplierReturnModal({
  isOpen,
  suppliers,
  onClose,
  onSuccess,
}: CreateSupplierReturnModalProps) {
  const [supplierId, setSupplierId] = useState('');
  const [reason, setReason] = useState(
    'Damaged or defective item returned to supplier.'
  );
  const [bypassInventory, setBypassInventory] = useState(false);
  const [supplierProducts, setSupplierProducts] = useState<
    SupplierProductSummary[]
  >([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const [rows, setRows] = useState<DraftReturnRow[]>([
    { key: 1, productId: '', quantity: '1' },
  ]);
  const [nextRowKey, setNextRowKey] = useState(2);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supplierId) return;
    let cancelled = false;
    supplierApi
      .getById(Number(supplierId))
      .then((res) => {
        if (!cancelled) {
          setSupplierProducts(res.data?.products ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) setSupplierProducts([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingProducts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [supplierId]);

  const handleSupplierChange = (nextId: string) => {
    setSupplierId(nextId);
    setSupplierProducts([]);
    setLoadingProducts(Boolean(nextId));
    setRows([{ key: nextRowKey, productId: '', quantity: '1' }]);
    setNextRowKey((k) => k + 1);
    setError(null);
  };

  const selectedProductIds = new Set(
    rows.map((r) => r.productId).filter(Boolean)
  );

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!supplierId) {
      setError('Please select a supplier.');
      return;
    }
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setError('Please provide a reason for returning these items.');
      return;
    }

    const parsedItems = [];
    const seen = new Set<string>();
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!row.productId) {
        setError(`Row ${i + 1}: Please select a product.`);
        return;
      }
      if (seen.has(row.productId)) {
        setError(`Row ${i + 1}: Duplicate product selected.`);
        return;
      }
      seen.add(row.productId);

      const qty = Number.parseInt(row.quantity, 10);
      if (Number.isNaN(qty) || qty < 1) {
        setError(`Row ${i + 1}: Quantity must be at least 1.`);
        return;
      }
      parsedItems.push({ productId: Number(row.productId), quantity: qty });
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await orderApi.createSupplierReturn({
        supplierId: Number(supplierId),
        reason: trimmedReason,
        bypassInventory,
        items: parsedItems,
      });
      toast.success(
        `Created supplier return ${res.data?.returnCode ?? ''} successfully.`
      );
      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create supplier return.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="New Supplier Return"
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Supplier */}
        <div>
          <label
            htmlFor="sr-supplier-select"
            className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
          >
            Supplier <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <select
              id="sr-supplier-select"
              value={supplierId}
              onChange={(e) => handleSupplierChange(e.target.value)}
              disabled={submitting}
              className="h-10 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-zinc-950 dark:text-zinc-100 outline-none focus:border-zinc-400 dark:focus:border-zinc-600 cursor-pointer"
            >
              <option value="">Select Supplier</option>
              {suppliers.map((sup) => (
                <option key={sup.supplierId} value={sup.supplierId}>
                  {sup.supplierName}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          </div>
        </div>

        {/* Items */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Items to Return <span className="text-red-500">*</span>
            </span>
            <button
              type="button"
              disabled={submitting || !supplierId || supplierProducts.length === 0}
              onClick={() => {
                setRows((prev) => [
                  ...prev,
                  { key: nextRowKey, productId: '', quantity: '1' },
                ]);
                setNextRowKey((k) => k + 1);
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-900 dark:text-zinc-100 hover:underline cursor-pointer disabled:opacity-40 disabled:no-underline"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Item</span>
            </button>
          </div>

          <div className="space-y-2">
            {rows.map((row) => {
              const selectedProd = supplierProducts.find(
                (p) => String(p.productId) === row.productId
              );
              return (
                <div
                  key={row.key}
                  className="grid grid-cols-12 items-center gap-2"
                >
                  <div className="relative col-span-7">
                    <select
                      value={row.productId}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) =>
                            r.key === row.key
                              ? { ...r, productId: e.target.value }
                              : r
                          )
                        )
                      }
                      disabled={submitting || !supplierId || loadingProducts}
                      className="h-9 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-xs font-medium text-zinc-950 dark:text-zinc-100 outline-none focus:border-zinc-400 dark:focus:border-zinc-600 disabled:bg-zinc-50 dark:disabled:bg-zinc-900/50 disabled:text-zinc-400 cursor-pointer"
                    >
                      <option value="">
                        {!supplierId
                          ? 'Select supplier first...'
                          : loadingProducts
                            ? 'Loading products...'
                            : supplierProducts.length === 0
                              ? 'No products linked to this supplier'
                              : 'Select product...'}
                      </option>
                      {supplierProducts.map((prod) => {
                        const taken =
                          selectedProductIds.has(String(prod.productId)) &&
                          row.productId !== String(prod.productId);
                        return (
                          <option
                            key={prod.productId}
                            value={prod.productId}
                            disabled={taken}
                          >
                            {prod.productName} ({prod.sku})
                          </option>
                        );
                      })}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                  </div>

                  <div className="col-span-2">
                    <input
                      type="text"
                      value={selectedProd?.unitOfMeasurement || '—'}
                      readOnly
                      tabIndex={-1}
                      className="h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 px-2 text-center text-xs text-zinc-500 outline-none cursor-default"
                    />
                  </div>

                  <div className="col-span-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={row.quantity}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) =>
                            r.key === row.key
                              ? {
                                  ...r,
                                  quantity: e.target.value
                                    .replace(/\D/g, '')
                                    .slice(0, 6),
                                }
                              : r
                          )
                        )
                      }
                      disabled={submitting || !row.productId}
                      placeholder="Qty"
                      className="h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2 text-center text-xs font-medium tabular-nums text-zinc-950 dark:text-zinc-100 outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                    />
                  </div>

                  <div className="col-span-1 flex justify-end">
                    <button
                      type="button"
                      disabled={submitting || rows.length === 1}
                      onClick={() =>
                        setRows((prev) => prev.filter((r) => r.key !== row.key))
                      }
                      aria-label="Remove item"
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-red-500/10 hover:text-red-600 transition-colors cursor-pointer disabled:opacity-30"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Reason */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="sr-reason-input"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Reason <span className="text-red-500">*</span>
            </label>
            <span className="text-[11px] tabular-nums text-zinc-400">
              {reason.length}/{MAX_REASON_LENGTH}
            </span>
          </div>
          <textarea
            id="sr-reason-input"
            rows={2}
            maxLength={MAX_REASON_LENGTH}
            value={reason}
            onChange={(e) =>
              setReason(e.target.value.slice(0, MAX_REASON_LENGTH))
            }
            placeholder="e.g. Damaged during delivery, factory defect, or wrong item sent..."
            disabled={submitting}
            className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 outline-none focus:border-zinc-400 dark:focus:border-zinc-600 resize-none"
          />
        </div>

        {/* Bypass Inventory Checkbox */}
        <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={bypassInventory}
            onChange={(e) => setBypassInventory(e.target.checked)}
            disabled={submitting}
            className="rounded border-zinc-300 dark:border-zinc-700"
          />
          <span>
            Do not deduct from Inventory on approval (already outside sellable
            stock)
          </span>
        </label>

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
            className="h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 cursor-pointer disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Submit Return</span>
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
