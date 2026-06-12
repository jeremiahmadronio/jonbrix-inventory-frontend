import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import {
  productApi,
  type ProductBulkImportResult,
} from '../../../config/api/product.api';
import { cn } from '../../../utils/cn';
import {
  normalizeImportFileToCsv,
  PRODUCT_IMPORT_HEADERS,
} from '../../../utils/productTemplate';

const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.xlsx', '.csv'];

interface ImportProductsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onDownloadTemplate: () => Promise<void>;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ImportProductsModal({
  isOpen,
  onClose,
  onSuccess,
  onDownloadTemplate,
}: ImportProductsModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProductBulkImportResult | null>(null);

  const selectFile = (file: File | null) => {
    setResult(null);
    if (!file) {
      setSelectedFile(null);
      setError(null);
      return;
    }
    const lowerName = file.name.toLowerCase();
    if (!ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
      setSelectedFile(null);
      setError('Only .xlsx or .csv files are supported.');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setSelectedFile(null);
      setError('File must not exceed 2 MB.');
      return;
    }
    setError(null);
    setSelectedFile(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    selectFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (uploading) return;
    const file = e.dataTransfer.files?.[0] ?? null;
    selectFile(file);
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await onDownloadTemplate();
    } finally {
      setDownloading(false);
    }
  };

  const handleImport = async () => {
    if (!selectedFile) {
      setError('Please select a CSV file first.');
      return;
    }

    setError(null);
    setUploading(true);
    try {
      const csvFile = await normalizeImportFileToCsv(selectedFile);
      const res = await productApi.importCsv(csvFile);
      const data = res.data;
      if (data) {
        setResult(data);
        if (data.failedCount === 0 && data.importedCount > 0) {
          onSuccess();
          toast.success(
            `Successfully imported ${data.importedCount} product${data.importedCount === 1 ? '' : 's'}.`
          );
          onClose();
        } else if (data.failedCount > 0) {
          toast.error(
            `Import blocked: ${data.failedCount} validation error${data.failedCount === 1 ? '' : 's'} found. No products were saved.`
          );
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to import CSV.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Bulk Import Products"
      maxWidth="xl"
    >
      <div className="space-y-4">
        {/* Template Columns Info + Download */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-b border-zinc-200/70 dark:border-zinc-800 pb-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              Use the Excel template (up to 500 rows per upload)
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {PRODUCT_IMPORT_HEADERS.join(' · ')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={downloading || uploading}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50 self-start sm:self-center"
          >
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>Download Template</span>
          </button>
        </div>

        {/* File Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!uploading) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => {
            if (!uploading) inputRef.current?.click();
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={cn(
            'flex flex-col items-center justify-center rounded-lg border border-dashed px-5 py-7 text-center transition-colors cursor-pointer',
            isDragging
              ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-50 dark:bg-zinc-900/80'
              : 'border-zinc-300 dark:border-zinc-700 hover:border-zinc-400 dark:hover:border-zinc-600'
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={handleFileChange}
            className="hidden"
          />
          <Upload className="h-5 w-5 text-zinc-400 mb-2" />
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Click to choose an Excel (.xlsx) or CSV file, or drag and drop
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Up to 2 MB. All rows are validated before saving — if any row has an
            error, nothing is saved.
          </p>
        </div>

        {/* Selected File Pill */}
        {selectedFile && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900 px-3.5 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileSpreadsheet className="h-4 w-4 text-zinc-500 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {selectedFile.name}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {formatFileSize(selectedFile.size)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => selectFile(null)}
              disabled={uploading}
              className="rounded-md p-1 text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
              aria-label="Remove selected file"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Import Result / Validation Errors */}
        {result && (
          <div className="space-y-3">
            {result.failedCount === 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 px-3.5 py-2.5 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  Successfully imported {result.importedCount} product
                  {result.importedCount === 1 ? '' : 's'}.
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/50 dark:bg-red-950/30 px-3.5 py-2.5 text-xs">
                <span className="font-medium text-red-700 dark:text-red-400">
                  {result.failedCount} validation error
                  {result.failedCount === 1 ? '' : 's'} found — no products were
                  saved. Fix the rows below and re-upload.
                </span>
              </div>
            )}

            {result.errors.length > 0 && (
              <div className="max-h-56 overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-900/95 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <tr>
                      <th className="px-3 py-2 w-16">Row</th>
                      <th className="px-3 py-2 w-36">Column</th>
                      <th className="px-3 py-2">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80 text-xs">
                    {result.errors.map((err, idx) => (
                      <tr key={`${err.rowNumber}-${err.column}-${idx}`}>
                        <td className="px-3 py-2 font-medium tabular-nums text-zinc-700 dark:text-zinc-300">
                          Row {err.rowNumber}
                        </td>
                        <td className="px-3 py-2 font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                          {err.column}
                        </td>
                        <td className="px-3 py-2 text-red-600 dark:text-red-400">
                          {err.reason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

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
            disabled={uploading}
            className="h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => void handleImport()}
            disabled={!selectedFile || uploading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 text-xs font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{uploading ? 'Importing...' : 'Import Products'}</span>
          </button>
        </div>
      </div>
    </BaseModal>
  );
}
