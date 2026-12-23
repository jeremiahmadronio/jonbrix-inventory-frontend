import { useEffect, useState, type FormEvent } from 'react';
import { ChevronDown, Loader2, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import {
  orderApi,
  type PurchaseOrderDetails,
} from '../../../config/api/order.api';
import {
  supplierApi,
  type SupplierItem,
  type SupplierProductSummary,
} from '../../../config/api/supplier.api';

const MAX_NOTES_LENGTH = 500;

interface DraftOrderItem {
  key: number;
  productId: string;
  quantity: string;
  purchaseUnit: string;
  conversionRate: string;
  unitPrice: string;
}

export interface CreateOrderInitialDraft {
  supplierId?: number | null;
  productId: number;
  quantity: number;
  unitPrice: number;
  purchaseUnit?: string;
  conversionRate?: number;
  expectedDelivery?: string;
  notes?: string;
}

interface CreateOrderModalProps {
  isOpen: boolean;
  suppliers: SupplierItem[];
  replacementSource?: PurchaseOrderDetails | null;
  initialDraft?: CreateOrderInitialDraft | null;
  onClose: () => void;
  onSuccess: () => void;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function sanitizeDecimal(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length <= 1) return cleaned.slice(0, 12);
  return `${parts[0]}.${parts.slice(1).join('').slice(0, 2)}`.slice(0, 12);
}

function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function createEmptyRow(key: number): DraftOrderItem {
  return {
    key,
    productId: '',
    quantity: '1',
    purchaseUnit: '',
    conversionRate: '1',
    unitPrice: '',
  };
}

export function CreateOrderModal({
  isOpen,
  suppliers,
  replacementSource,
  initialDraft,
  onClose,
  onSuccess,
}: CreateOrderModalProps) {
  const [supplierId, setSupplierId] = useState(() => {
    if (replacementSource) return String(replacementSource.supplierId);
    if (initialDraft?.supplierId) return String(initialDraft.supplierId);
    return '';
  });
  const [expectedDelivery, setExpectedDelivery] = useState(
    () => initialDraft?.expectedDelivery ?? ''
  );
  const [notes, setNotes] = useState(() => {
    if (replacementSource) return `Replacement for ${replacementSource.orderCode}`;
    if (initialDraft?.notes) return initialDraft.notes;
    return 'Standard restock order.';
  });
  const [supplierProducts, setSupplierProducts] = useState<
    SupplierProductSummary[]
  >([]);
  const [loadingProducts, setLoadingProducts] = useState(() =>
    Boolean(replacementSource?.supplierId || initialDraft?.supplierId)
  );

  const [rows, setRows] = useState<DraftOrderItem[]>(() => {
    if (replacementSource && replacementSource.items.length > 0) {
      return replacementSource.items.map((item, idx) => ({
        key: idx + 1,
        productId: String(item.productId),
        quantity: String(item.quantity),
        purchaseUnit: item.purchaseUnit,
        conversionRate: String(item.conversionRate),
        unitPrice: String(item.unitPrice),
      }));
    }
    if (initialDraft) {
      return [
        {
          key: 1,
          productId: String(initialDraft.productId),
          quantity: String(Math.max(1, initialDraft.quantity)),
          purchaseUnit: initialDraft.purchaseUnit || 'PCS',
          conversionRate: String(initialDraft.conversionRate || 1),
          unitPrice: String(initialDraft.unitPrice ?? 0),
        },
      ];
    }
    return [createEmptyRow(1)];
  });
  const [nextRowKey, setNextRowKey] = useState(() =>
    replacementSource ? replacementSource.items.length + 2 : 2
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supplierId) {
      return;
    }
    let cancelled = false;
    supplierApi
      .getById(Number(supplierId))
      .then((res) => {
        if (!cancelled) {
          setSupplierProducts(res.data?.products ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSupplierProducts([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingProducts(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [supplierId]);

  const handleSupplierChange = (nextSupplierId: string) => {
    setSupplierId(nextSupplierId);
    setSupplierProducts([]);
    setLoadingProducts(Boolean(nextSupplierId));
    setRows([createEmptyRow(nextRowKey)]);
    setNextRowKey((k) => k + 1);
    setError(null);
  };

  const handleAddRow = () => {
    setRows((prev) => [...prev, createEmptyRow(nextRowKey)]);
    setNextRowKey((k) => k + 1);
  };

  const handleRemoveRow = (key: number) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev));
    setError(null);
  };

  const handleProductSelect = (rowKey: number, productId: string) => {
    const prod = supplierProducts.find(
      (p) => String(p.productId) === productId
    );
    setRows((prev) =>
      prev.map((row) => {
        if (row.key !== rowKey) return row;
        return {
          ...row,
          productId,
          purchaseUnit: prod?.unitOfMeasurement || row.purchaseUnit,
          conversionRate: '1',
          unitPrice: prod ? String(prod.unitPrice) : '',
        };
      })
    );
    setError(null);
  };

  const updateRowField = (
    rowKey: number,
    field: keyof Omit<DraftOrderItem, 'key'>,
    value: string
  ) => {
    setRows((prev) =>
      prev.map((row) => (row.key === rowKey ? { ...row, [field]: value } : row))
    );
    setError(null);
  };

  const totalItemsCount = rows.reduce(
    (sum, r) => sum + (Number.parseInt(r.quantity, 10) || 0),
    0
  );
  const grandTotal = rows.reduce((sum, r) => {
    const qty = Number.parseInt(r.quantity, 10) || 0;
    const price = Number.parseFloat(r.unitPrice) || 0;
    return sum + qty * price;
  }, 0);

  const selectedProductIds = new Set(
    rows.map((r) => r.productId).filter(Boolean)
  );

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!supplierId) {
      setError('Please select a supplier.');
      return;
    }
    if (!expectedDelivery) {
      setError('Expected delivery date is required.');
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
        setError(`Row ${i + 1}: Duplicate product in order items.`);
        return;
      }
      seen.add(row.productId);

      const qty = Number.parseInt(row.quantity, 10);
      if (Number.isNaN(qty) || qty < 1) {
        setError(`Row ${i + 1}: Quantity must be at least 1.`);
        return;
      }

      const conv = Number.parseInt(row.conversionRate || '1', 10);
      if (Number.isNaN(conv) || conv < 1) {
        setError(`Row ${i + 1}: Conversion must be at least 1.`);
        return;
      }

      const price = Number.parseFloat(row.unitPrice);
      if (Number.isNaN(price) || price < 0) {
        setError(`Row ${i + 1}: Enter a valid unit price (0 or greater).`);
        return;
      }

      parsedItems.push({
        productId: Number(row.productId),
        quantity: qty,
        purchaseUnit: row.purchaseUnit || 'Piece',
        conversionRate: conv,
        unitPrice: price,
      });
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await orderApi.createOrder({
        supplierId: Number(supplierId),
        expectedDelivery,
        notes: notes.trim() || null,
        items: parsedItems,
      });
      toast.success(
        `Created purchase order ${res.data?.orderCode ?? ''} successfully.`
      );
      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create purchase order.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={
        replacementSource
          ? `Create Replacement PO (${replacementSource.orderCode})`
          : 'Create Purchase Order'
      }
      maxWidth="5xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* Top Row: Supplier & Expected Delivery Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="po-supplier-select"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Supplier <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <select
                id="po-supplier-select"
                value={supplierId}
                onChange={(e) => handleSupplierChange(e.target.value)}
                disabled={submitting}
                className="h-10 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-zinc-950 dark:text-zinc-100 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60 cursor-pointer"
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

          <div>
            <label
              htmlFor="po-delivery-date"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Expected Delivery Date <span className="text-red-500">*</span>
            </label>
            <input
              id="po-delivery-date"
              type="date"
              min={getTodayIso()}
              value={expectedDelivery}
              onChange={(e) => {
                setExpectedDelivery(e.target.value);
                setError(null);
              }}
              disabled={submitting}
              className="h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-950 dark:text-zinc-100 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60"
            />
          </div>
        </div>

        {/* Order Items Section */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Order Items <span className="text-red-500">*</span>
            </span>
            <button
              type="button"
              onClick={handleAddRow}
              disabled={submitting || !supplierId || supplierProducts.length === 0}
              className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-900 dark:text-zinc-100 hover:underline cursor-pointer disabled:opacity-40 disabled:no-underline disabled:cursor-not-allowed"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Item</span>
            </button>
          </div>

          {/* Mobile Order Item Cards */}
          <div className="space-y-3 md:hidden">
            {rows.map((row) => {
              const qty = Number.parseInt(row.quantity, 10) || 0;
              const conv = Number.parseInt(row.conversionRate, 10) || 1;
              const price = Number.parseFloat(row.unitPrice) || 0;
              const lineTotal = qty * price;
              const selectedProd = supplierProducts.find(
                (p) => String(p.productId) === row.productId
              );

              return (
                <div
                  key={row.key}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30 p-3 space-y-2.5"
                >
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 min-w-0">
                      <select
                        value={row.productId}
                        onChange={(e) =>
                          handleProductSelect(row.key, e.target.value)
                        }
                        disabled={submitting || !supplierId || loadingProducts}
                        className="h-9 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-xs font-medium text-zinc-950 dark:text-zinc-100 outline-none disabled:bg-zinc-50 dark:disabled:bg-zinc-900/50 disabled:text-zinc-400 cursor-pointer"
                      >
                        <option value="">
                          {!supplierId
                            ? 'Select supplier first...'
                            : loadingProducts
                              ? 'Loading products...'
                              : supplierProducts.length === 0
                                ? 'No products linked'
                                : 'Select product...'}
                        </option>
                        {supplierProducts.map((prod) => {
                          const alreadyPicked =
                            selectedProductIds.has(String(prod.productId)) &&
                            row.productId !== String(prod.productId);
                          return (
                            <option
                              key={prod.productId}
                              value={prod.productId}
                              disabled={alreadyPicked}
                            >
                              {prod.productName} ({prod.sku})
                            </option>
                          );
                        })}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(row.key)}
                      disabled={submitting || rows.length === 1}
                      aria-label="Remove item"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-400 hover:text-red-600 cursor-pointer disabled:opacity-30"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-1">
                        Qty
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={row.quantity}
                        onChange={(e) =>
                          updateRowField(
                            row.key,
                            'quantity',
                            e.target.value.replace(/\D/g, '').slice(0, 6)
                          )
                        }
                        disabled={submitting}
                        className="h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-center text-xs font-medium tabular-nums text-zinc-950 dark:text-zinc-100 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-1">
                        Unit
                      </label>
                      <input
                        type="text"
                        value={selectedProd?.unitOfMeasurement || '—'}
                        readOnly
                        tabIndex={-1}
                        className="h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 px-2.5 text-center text-xs font-medium text-zinc-600 dark:text-zinc-400 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-1">
                        Conversion
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={row.conversionRate}
                        onChange={(e) =>
                          updateRowField(
                            row.key,
                            'conversionRate',
                            e.target.value.replace(/\D/g, '').slice(0, 5)
                          )
                        }
                        placeholder="1"
                        disabled={submitting}
                        className="h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-center text-xs tabular-nums text-zinc-950 dark:text-zinc-100 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-1">
                        Unit Price
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={row.unitPrice}
                        onChange={(e) =>
                          updateRowField(
                            row.key,
                            'unitPrice',
                            sanitizeDecimal(e.target.value)
                          )
                        }
                        placeholder="0.00"
                        disabled={submitting}
                        className="h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-right text-xs font-medium tabular-nums text-zinc-950 dark:text-zinc-100 outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1.5 border-t border-zinc-200/70 dark:border-zinc-800 text-xs">
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {conv > 1 && qty > 0
                        ? `= ${qty * conv} ${selectedProd?.unitOfMeasurement || 'units'}`
                        : 'Line Total'}
                    </span>
                    <span className="font-semibold tabular-nums text-zinc-950 dark:text-zinc-100">
                      {formatPeso(lineTotal)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Order Items Table */}
          <div className="hidden md:block rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/90 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <th className="px-3.5 py-2.5">Item / Product</th>
                  <th className="px-2.5 py-2.5 w-20 text-center">Qty</th>
                  <th className="px-2.5 py-2.5 w-28 text-center">Unit</th>
                  <th className="px-2.5 py-2.5 w-28 text-center">Conversion</th>
                  <th className="px-2.5 py-2.5 w-32 text-right">Unit Price</th>
                  <th className="px-3 py-2.5 w-32 text-right">Total Price</th>
                  <th className="px-2 py-2.5 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80">
                {rows.map((row) => {
                  const qty = Number.parseInt(row.quantity, 10) || 0;
                  const conv = Number.parseInt(row.conversionRate, 10) || 1;
                  const price = Number.parseFloat(row.unitPrice) || 0;
                  const lineTotal = qty * price;
                  const selectedProd = supplierProducts.find(
                    (p) => String(p.productId) === row.productId
                  );

                  return (
                    <tr key={row.key}>
                      <td className="px-3.5 py-2.5">
                        <div className="relative">
                          <select
                            value={row.productId}
                            onChange={(e) =>
                              handleProductSelect(row.key, e.target.value)
                            }
                            disabled={
                              submitting || !supplierId || loadingProducts
                            }
                            className="h-9 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-xs font-medium text-zinc-950 dark:text-zinc-100 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:bg-zinc-50 dark:disabled:bg-zinc-900/50 disabled:text-zinc-400 cursor-pointer"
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
                              const alreadyPicked =
                                selectedProductIds.has(
                                  String(prod.productId)
                                ) && row.productId !== String(prod.productId);
                              return (
                                <option
                                  key={prod.productId}
                                  value={prod.productId}
                                  disabled={alreadyPicked}
                                >
                                  {prod.productName} ({prod.sku})
                                </option>
                              );
                            })}
                          </select>
                          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                        </div>
                      </td>

                      <td className="px-2.5 py-2.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={row.quantity}
                          onChange={(e) =>
                            updateRowField(
                              row.key,
                              'quantity',
                              e.target.value.replace(/\D/g, '').slice(0, 6)
                            )
                          }
                          disabled={submitting}
                          className="h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2 text-center text-xs font-medium tabular-nums text-zinc-950 dark:text-zinc-100 outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                        />
                      </td>

                      <td className="px-2.5 py-2.5">
                        <input
                          type="text"
                          value={selectedProd?.unitOfMeasurement || '—'}
                          readOnly
                          tabIndex={-1}
                          className="h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 px-2 text-center text-xs font-medium text-zinc-600 dark:text-zinc-400 outline-none cursor-default"
                        />
                      </td>

                      <td className="px-2.5 py-2.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={row.conversionRate}
                          onChange={(e) =>
                            updateRowField(
                              row.key,
                              'conversionRate',
                              e.target.value.replace(/\D/g, '').slice(0, 5)
                            )
                          }
                          placeholder="1"
                          title={
                            selectedProd
                              ? `Base units (${selectedProd.unitOfMeasurement}) per ${row.purchaseUnit}`
                              : 'Base units per purchase unit'
                          }
                          disabled={submitting}
                          className="h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2 text-center text-xs tabular-nums text-zinc-950 dark:text-zinc-100 outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                        />
                        {conv > 1 && qty > 0 && (
                          <p className="mt-0.5 text-center text-[10px] text-zinc-400 tabular-nums">
                            = {qty * conv}{' '}
                            {selectedProd?.unitOfMeasurement || 'units'}
                          </p>
                        )}
                      </td>

                      <td className="px-2.5 py-2.5">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={row.unitPrice}
                          onChange={(e) =>
                            updateRowField(
                              row.key,
                              'unitPrice',
                              sanitizeDecimal(e.target.value)
                            )
                          }
                          placeholder="0.00"
                          disabled={submitting}
                          className="h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-right text-xs font-medium tabular-nums text-zinc-950 dark:text-zinc-100 outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                        />
                      </td>

                      <td className="px-3 py-2.5 text-right text-xs font-semibold tabular-nums text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                        {formatPeso(lineTotal)}
                      </td>

                      <td className="px-2 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(row.key)}
                          disabled={submitting || rows.length === 1}
                          aria-label="Remove item"
                          className="rounded-md p-1 text-zinc-400 hover:bg-red-500/10 hover:text-red-600 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Summary Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 px-4 py-2.5 text-xs">
            <span className="text-zinc-600 dark:text-zinc-400">
              Total Items:{' '}
              <strong className="font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
                {totalItemsCount}
              </strong>
            </span>
            <span className="text-zinc-600 dark:text-zinc-400">
              Grand Total:{' '}
              <strong className="text-sm font-bold text-zinc-950 dark:text-zinc-100 tabular-nums">
                {formatPeso(grandTotal)}
              </strong>
            </span>
          </div>
        </div>

        {/* Notes */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="po-notes-input"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Notes{' '}
              <span className="font-normal text-zinc-400">(optional)</span>
            </label>
            <span className="text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
              {notes.length}/{MAX_NOTES_LENGTH}
            </span>
          </div>
          <textarea
            id="po-notes-input"
            rows={3}
            maxLength={MAX_NOTES_LENGTH}
            value={notes}
            onChange={(e) => setNotes(e.target.value.slice(0, MAX_NOTES_LENGTH))}
            placeholder="Optional delivery instructions or supplier reference..."
            disabled={submitting}
            className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2.5 text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60 resize-none"
          />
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
            type="submit"
            disabled={submitting}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Create Order</span>
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
