import { useEffect, useState, type FormEvent } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import type { CategoryItem } from '../../../config/api/category.api';
import {
  productApi,
  type ProductItem,
} from '../../../config/api/product.api';
import {
  supplierApi,
  type SupplierItem,
} from '../../../config/api/supplier.api';
import { UNIT_MEASUREMENT_OPTIONS } from '../../../config/product.config';

const MAX_PRODUCT_NAME = 120;
const MAX_PRICE_INPUT = 12;
const MAX_STOCK_INPUT = 7;

interface ProductFormModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  categories: CategoryItem[];
  defaultCategoryId?: number | null;
  initialProduct?: ProductItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

function sanitizeDecimal(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length <= 1) return cleaned.slice(0, MAX_PRICE_INPUT);
  return `${parts[0]}.${parts.slice(1).join('').slice(0, 2)}`.slice(
    0,
    MAX_PRICE_INPUT
  );
}

function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ProductFormModal({
  isOpen,
  mode,
  categories,
  defaultCategoryId,
  initialProduct,
  onClose,
  onSuccess,
}: ProductFormModalProps) {
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [loadingSuppliers, setLoadingSuppliers] = useState(true);

  const [productName, setProductName] = useState(
    () => initialProduct?.productName ?? ''
  );
  const [unitOfMeasurement, setUnitOfMeasurement] = useState(
    () => initialProduct?.unitOfMeasurement ?? 'Piece'
  );
  const [categoryId, setCategoryId] = useState<string>(() => {
    if (initialProduct?.categoryId) return String(initialProduct.categoryId);
    if (defaultCategoryId) return String(defaultCategoryId);
    return '';
  });
  const [specificCategoryId, setSpecificCategoryId] = useState<string>(() =>
    initialProduct?.specificCategoryId
      ? String(initialProduct.specificCategoryId)
      : ''
  );
  const [supplierId, setSupplierId] = useState<string>(() =>
    initialProduct?.supplierId ? String(initialProduct.supplierId) : ''
  );
  const [status, setStatus] = useState<'Active' | 'Inactive'>(() =>
    initialProduct?.status === 'Inactive' ? 'Inactive' : 'Active'
  );
  const [unitPrice, setUnitPrice] = useState<string>(() =>
    initialProduct ? String(initialProduct.unitPrice) : ''
  );
  const [posPrice, setPosPrice] = useState<string>(() =>
    initialProduct ? String(initialProduct.posPrice) : ''
  );
  const [initialStock, setInitialStock] = useState<string>(() =>
    initialProduct ? String(initialProduct.stockQuantity) : '0'
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    supplierApi
      .getOptions()
      .then((res) => {
        if (!cancelled) {
          setSuppliers(res.data ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSuppliers([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingSuppliers(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedCategory = categories.find(
    (c) => String(c.categoryId) === categoryId
  );
  const specificOptions = selectedCategory?.specificCategories ?? [];

  const parsedUnitPrice = Number.parseFloat(unitPrice) || 0;
  const parsedStock = Number.parseInt(initialStock, 10) || 0;
  const totalCost = parsedUnitPrice * parsedStock;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedName = productName.trim();
    if (!trimmedName) {
      setError('Product name is required.');
      return;
    }
    if (!categoryId) {
      setError('Please select a category.');
      return;
    }
    if (!supplierId) {
      setError('Please select a supplier.');
      return;
    }

    const costVal = Number.parseFloat(unitPrice);
    if (Number.isNaN(costVal) || costVal < 0) {
      setError('Please enter a valid unit cost (0 or greater).');
      return;
    }

    const retailVal = posPrice.trim() === '' ? costVal : Number.parseFloat(posPrice);
    if (Number.isNaN(retailVal) || retailVal < 0) {
      setError('Please enter a valid retail price (0 or greater).');
      return;
    }
    if (retailVal < costVal) {
      setError('Retail price cannot be lower than unit cost.');
      return;
    }

    const stockVal = Number.parseInt(initialStock || '0', 10);
    if (Number.isNaN(stockVal) || stockVal < 0) {
      setError('Initial stock must be 0 or greater.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        productName: trimmedName,
        categoryId: Number(categoryId),
        specificCategoryId: specificCategoryId
          ? Number(specificCategoryId)
          : null,
        supplierId: Number(supplierId),
        unitOfMeasurement: unitOfMeasurement || 'Piece',
        status,
        unitPrice: costVal,
        posPrice: retailVal,
        initialStock: mode === 'create' ? stockVal : undefined,
        isService: unitOfMeasurement.toLowerCase() === 'service',
      };

      if (mode === 'edit' && initialProduct) {
        await productApi.update(initialProduct.productId, payload);
        toast.success(`Updated product "${trimmedName}".`);
      } else {
        await productApi.create(payload);
        toast.success(`Added product "${trimmedName}".`);
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={mode === 'edit' ? 'Edit Product' : 'Add Product'}
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Row 1: Product Name & Unit Measurement */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="product-name-input"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                Product Name <span className="text-red-500">*</span>
              </label>
              <span className="text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                {productName.length}/{MAX_PRODUCT_NAME}
              </span>
            </div>
            <input
              id="product-name-input"
              type="text"
              maxLength={MAX_PRODUCT_NAME}
              value={productName}
              onChange={(e) =>
                setProductName(e.target.value.slice(0, MAX_PRODUCT_NAME))
              }
              placeholder="Enter product name..."
              disabled={submitting}
              autoFocus
              className="h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="product-unit-select"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Unit Measurement
            </label>
            <div className="relative">
              <select
                id="product-unit-select"
                value={unitOfMeasurement}
                onChange={(e) => setUnitOfMeasurement(e.target.value)}
                disabled={submitting}
                className="h-10 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-zinc-950 dark:text-zinc-100 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60 cursor-pointer"
              >
                {UNIT_MEASUREMENT_OPTIONS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            </div>
          </div>
        </div>

        {/* Row 2: Category & Specific Category */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="product-category-select"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Category <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <select
                id="product-category-select"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSpecificCategoryId('');
                }}
                disabled={submitting}
                className="h-10 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-zinc-950 dark:text-zinc-100 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60 cursor-pointer"
              >
                <option value="">Select Category</option>
                {categories.map((cat) => (
                  <option key={cat.categoryId} value={cat.categoryId}>
                    {cat.categoryName}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            </div>
          </div>

          <div>
            <label
              htmlFor="product-specific-category-select"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Specific Category
            </label>
            <div className="relative">
              <select
                id="product-specific-category-select"
                value={specificCategoryId}
                onChange={(e) => setSpecificCategoryId(e.target.value)}
                disabled={submitting || !categoryId || specificOptions.length === 0}
                className="h-10 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-zinc-950 dark:text-zinc-100 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:bg-zinc-50 dark:disabled:bg-zinc-900/50 disabled:text-zinc-400 disabled:cursor-not-allowed cursor-pointer"
              >
                <option value="">
                  {!categoryId
                    ? 'Select a category first...'
                    : specificOptions.length === 0
                      ? 'No specific categories'
                      : 'Select Specific Category (optional)'}
                </option>
                {specificOptions.map((sc) => (
                  <option
                    key={sc.specificCategoryId}
                    value={sc.specificCategoryId}
                  >
                    {sc.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            </div>
          </div>
        </div>

        {/* Row 3: Supplier & Status */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="product-supplier-select"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Supplier <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <select
                id="product-supplier-select"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                disabled={submitting || loadingSuppliers}
                className="h-10 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-zinc-950 dark:text-zinc-100 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60 cursor-pointer"
              >
                <option value="">
                  {loadingSuppliers
                    ? 'Loading suppliers...'
                    : suppliers.length === 0
                      ? 'No active suppliers available'
                      : 'Select Supplier'}
                </option>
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
              htmlFor="product-status-select"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Status
            </label>
            <div className="relative">
              <select
                id="product-status-select"
                value={status}
                onChange={(e) =>
                  setStatus(
                    e.target.value === 'Inactive' ? 'Inactive' : 'Active'
                  )
                }
                disabled={submitting}
                className="h-10 w-full appearance-none rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-3 pr-8 text-sm text-zinc-950 dark:text-zinc-100 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60 cursor-pointer"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            </div>
          </div>
        </div>

        {/* Row 4: Unit Cost, Retail Price, Initial Stock, Total Cost */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div>
            <label
              htmlFor="product-unit-cost-input"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Unit Cost <span className="text-red-500">*</span>
            </label>
            <input
              id="product-unit-cost-input"
              type="text"
              inputMode="decimal"
              value={unitPrice}
              onChange={(e) => setUnitPrice(sanitizeDecimal(e.target.value))}
              placeholder="0.00"
              disabled={submitting}
              className="h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm tabular-nums text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="product-retail-price-input"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Retail Price <span className="text-red-500">*</span>
            </label>
            <input
              id="product-retail-price-input"
              type="text"
              inputMode="decimal"
              value={posPrice}
              onChange={(e) => setPosPrice(sanitizeDecimal(e.target.value))}
              placeholder="0.00"
              disabled={submitting}
              className="h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm tabular-nums text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="product-stock-input"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              {mode === 'edit' ? 'Current Stock' : 'Initial Stock'}
            </label>
            <input
              id="product-stock-input"
              type="text"
              inputMode="numeric"
              value={
                unitOfMeasurement.toLowerCase() === 'service'
                  ? '0'
                  : initialStock
              }
              onChange={(e) =>
                setInitialStock(
                  e.target.value.replace(/\D/g, '').slice(0, MAX_STOCK_INPUT)
                )
              }
              placeholder="0"
              disabled={
                submitting ||
                mode === 'edit' ||
                unitOfMeasurement.toLowerCase() === 'service'
              }
              className="h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm tabular-nums text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:bg-zinc-50 dark:disabled:bg-zinc-900/50 disabled:text-zinc-500 disabled:cursor-not-allowed"
            />
          </div>

          <div>
            <label
              htmlFor="product-total-cost-input"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Total Cost
            </label>
            <input
              id="product-total-cost-input"
              type="text"
              value={formatPeso(totalCost)}
              readOnly
              tabIndex={-1}
              className="h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 px-3 text-sm tabular-nums text-zinc-600 dark:text-zinc-400 outline-none cursor-default"
            />
          </div>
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
            <span>{mode === 'edit' ? 'Save Changes' : 'Add Product'}</span>
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
