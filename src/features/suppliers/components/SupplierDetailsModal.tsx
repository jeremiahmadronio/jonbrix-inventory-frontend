import { useEffect, useState } from 'react';
import { Loader2, Pencil, Search } from 'lucide-react';
import { BaseModal } from '../../../components/ui';
import {
  supplierApi,
  type SupplierDetailsItem,
  type SupplierItem,
} from '../../../config/api/supplier.api';

interface SupplierDetailsModalProps {
  isOpen: boolean;
  supplier: SupplierItem;
  onClose: () => void;
  onEdit: (supplier: SupplierItem) => void;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function SupplierDetailsModal({
  isOpen,
  supplier,
  onClose,
  onEdit,
}: SupplierDetailsModalProps) {
  const [details, setDetails] = useState<SupplierDetailsItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [productQuery, setProductQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    supplierApi
      .getById(supplier.supplierId)
      .then((res) => {
        if (!cancelled) {
          setDetails(res.data ?? null);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load supplier details.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [supplier.supplierId]);

  const info = details ?? supplier;
  const products = details?.products ?? [];
  const normalizedQuery = productQuery.trim().toLowerCase();
  const filteredProducts = normalizedQuery
    ? products.filter(
        (p) =>
          p.productName.toLowerCase().includes(normalizedQuery) ||
          p.sku.toLowerCase().includes(normalizedQuery) ||
          (p.categoryName ?? '').toLowerCase().includes(normalizedQuery)
      )
    : products;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Supplier Details"
      maxWidth="xl"
    >
      <div className="space-y-5">
        {/* Supplier Heading */}
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-100">
              {info.supplierName}
            </h3>
            <span
              className={
                info.status === 'Inactive'
                  ? 'inline-flex items-center rounded-md bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-400'
                  : 'inline-flex items-center rounded-md bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400'
              }
            >
              {info.status || 'Active'}
            </span>
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Added {formatDate(info.createdAt)}
          </span>
        </div>

        {/* Contact & Address Metadata */}
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 border-y border-zinc-200/70 dark:border-zinc-800 py-4 text-sm">
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Contact Number
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100 tabular-nums">
              {info.contactNumber || '—'}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Email Address
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100 break-words">
              {info.email || '—'}
            </dd>
          </div>

          <div className="sm:col-span-2">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Address
            </dt>
            <dd className="mt-1 text-zinc-900 dark:text-zinc-100 leading-relaxed">
              {info.address || '—'}
            </dd>
          </div>
        </dl>

        {/* Supplied Products */}
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Supplied Products
              </h4>
              <span className="text-xs font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
                ({loading ? supplier.productCount : products.length})
              </span>
            </div>

            {!loading && products.length > 4 && (
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                <input
                  type="text"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Filter products..."
                  className="h-8 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-8 pr-2.5 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600"
                />
              </div>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-zinc-500 dark:text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading supplied products...</span>
            </div>
          ) : error ? (
            <p
              role="alert"
              className="py-4 text-xs font-medium text-red-600 dark:text-red-400"
            >
              {error}
            </p>
          ) : products.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-lg">
              No products are linked to this supplier yet.
            </p>
          ) : filteredProducts.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800 rounded-lg">
              No matching products found.
            </p>
          ) : (
            <div className="max-h-64 overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
              {/* Mobile Card List */}
              <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80 sm:hidden">
                {filteredProducts.map((product) => (
                  <div key={product.productId} className="space-y-1.5 px-3.5 py-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 leading-snug">
                          {product.productName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {product.sku} · {product.unitOfMeasurement}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatPeso(product.posPrice)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <span className="truncate">
                        {product.categoryName || '—'}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        Cost: {formatPeso(product.unitPrice)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <table className="hidden w-full text-left border-collapse sm:table">
                <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-900/95 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <tr>
                    <th className="px-3.5 py-2.5">Product</th>
                    <th className="px-3 py-2.5">Unit</th>
                    <th className="px-3 py-2.5 text-right">Unit Cost</th>
                    <th className="px-3.5 py-2.5 text-right">Retail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80 text-xs">
                  {filteredProducts.map((product) => (
                    <tr
                      key={product.productId}
                      className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                    >
                      <td className="px-3.5 py-2.5">
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">
                          {product.productName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                          {product.sku}
                          {product.categoryName
                            ? ` · ${product.categoryName}`
                            : ''}
                          {product.specificCategoryName
                            ? ` / ${product.specificCategoryName}`
                            : ''}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-zinc-600 dark:text-zinc-400">
                        {product.unitOfMeasurement}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                        {formatPeso(product.unitPrice)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-medium text-zinc-900 dark:text-zinc-100">
                        {formatPeso(product.posPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-zinc-200/70 dark:border-zinc-800 pt-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit(supplier);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit Supplier</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </BaseModal>
  );
}
