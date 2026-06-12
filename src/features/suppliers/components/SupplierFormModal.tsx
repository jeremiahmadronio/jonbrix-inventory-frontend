import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import {
  supplierApi,
  type SupplierItem,
} from '../../../config/api/supplier.api';

const MAX_NAME_LENGTH = 100;
const MAX_ADDRESS_LENGTH = 255;
const MAX_EMAIL_LENGTH = 120;
const MAX_CONTACT_LENGTH = 11;

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function isValidPhMobile(digits: string): boolean {
  return digits.length === 11 && digits.startsWith('09');
}

interface SupplierFormModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialSupplier?: SupplierItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function SupplierFormModal({
  isOpen,
  mode,
  initialSupplier,
  onClose,
  onSuccess,
}: SupplierFormModalProps) {
  const [supplierName, setSupplierName] = useState(
    () => initialSupplier?.supplierName ?? ''
  );
  const [address, setAddress] = useState(() => initialSupplier?.address ?? '');
  const [email, setEmail] = useState(() => initialSupplier?.email ?? '');
  const [contactNumber, setContactNumber] = useState(
    () => initialSupplier?.contactNumber ?? ''
  );
  const [status, setStatus] = useState<'Active' | 'Inactive'>(() =>
    initialSupplier?.status === 'Inactive' ? 'Inactive' : 'Active'
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedName = supplierName.trim();
    if (!trimmedName) {
      setError('Supplier name is required.');
      return;
    }

    const trimmedEmail = email.trim();
    if (trimmedEmail && !EMAIL_REGEX.test(trimmedEmail)) {
      setError('Please enter a valid email address (e.g. contact@supplier.com).');
      return;
    }

    const trimmedContact = contactNumber.trim();
    if (trimmedContact && !isValidPhMobile(trimmedContact)) {
      setError(
        'Contact number must be an 11-digit PH mobile number (e.g. 09XXXXXXXXX).'
      );
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        supplierName: trimmedName,
        address: address.trim() || null,
        email: trimmedEmail || null,
        contactNumber: trimmedContact || null,
        status,
      };

      if (mode === 'edit' && initialSupplier) {
        await supplierApi.update(initialSupplier.supplierId, payload);
        toast.success(`Updated supplier "${trimmedName}".`);
      } else {
        await supplierApi.create(payload);
        toast.success(`Added supplier "${trimmedName}".`);
      }
      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save supplier.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={mode === 'edit' ? 'Edit Supplier' : 'Add Supplier'}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Supplier Name */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="supplier-name-input"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Supplier Name <span className="text-red-500">*</span>
            </label>
            <span className="text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
              {supplierName.length}/{MAX_NAME_LENGTH}
            </span>
          </div>
          <input
            id="supplier-name-input"
            type="text"
            maxLength={MAX_NAME_LENGTH}
            value={supplierName}
            onChange={(e) =>
              setSupplierName(e.target.value.slice(0, MAX_NAME_LENGTH))
            }
            placeholder="e.g. Global Parts Co."
            disabled={submitting}
            autoFocus
            className="h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60"
            required
          />
        </div>

        {/* Address */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="supplier-address-input"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Address
            </label>
            <span className="text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
              {address.length}/{MAX_ADDRESS_LENGTH}
            </span>
          </div>
          <input
            id="supplier-address-input"
            type="text"
            maxLength={MAX_ADDRESS_LENGTH}
            value={address}
            onChange={(e) =>
              setAddress(e.target.value.slice(0, MAX_ADDRESS_LENGTH))
            }
            placeholder="Full business address"
            disabled={submitting}
            className="h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60"
          />
        </div>

        {/* Email & Contact Number */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="supplier-email-input"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                Email Address
              </label>
              <span className="text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                {email.length}/{MAX_EMAIL_LENGTH}
              </span>
            </div>
            <input
              id="supplier-email-input"
              type="email"
              maxLength={MAX_EMAIL_LENGTH}
              value={email}
              onChange={(e) =>
                setEmail(e.target.value.slice(0, MAX_EMAIL_LENGTH))
              }
              placeholder="contact@supplier.com"
              disabled={submitting}
              className="h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="supplier-contact-input"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                Contact Number
              </label>
              <span className="text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                {contactNumber.length}/{MAX_CONTACT_LENGTH}
              </span>
            </div>
            <input
              id="supplier-contact-input"
              type="tel"
              inputMode="numeric"
              maxLength={MAX_CONTACT_LENGTH}
              value={contactNumber}
              onChange={(e) =>
                setContactNumber(
                  e.target.value.replace(/\D/g, '').slice(0, MAX_CONTACT_LENGTH)
                )
              }
              placeholder="09XXXXXXXXX"
              disabled={submitting}
              className="h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60"
            />
          </div>
        </div>

        {/* Status */}
        <div>
          <label
            htmlFor="supplier-status-select"
            className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5"
          >
            Status
          </label>
          <select
            id="supplier-status-select"
            value={status}
            onChange={(e) =>
              setStatus(e.target.value === 'Inactive' ? 'Inactive' : 'Active')
            }
            disabled={submitting}
            className="h-10 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-950 dark:text-zinc-100 outline-none transition-colors focus:border-zinc-400 dark:focus:border-zinc-600 disabled:opacity-60 cursor-pointer"
          >
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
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
            <span>{mode === 'edit' ? 'Save Changes' : 'Add Supplier'}</span>
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
