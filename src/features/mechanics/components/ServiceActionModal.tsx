import { useState } from 'react';
import { Archive, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../../components/ui';
import {
  serviceCatalogApi,
  type ServiceCatalogItem,
} from '../../../config/api/serviceCatalog.api';

interface ServiceActionModalProps {
  service: ServiceCatalogItem | null;
  mode: 'archive' | 'trash' | null;
  onClose: () => void;
  onCompleted: () => void;
}

function ServiceActionModal({
  service,
  mode,
  onClose,
  onCompleted,
}: ServiceActionModalProps) {
  const [submitting, setSubmitting] = useState(false);

  const isOpen = Boolean(service && mode);
  const isArchive = mode === 'archive';

  const handleConfirm = async () => {
    if (!service || !mode || submitting) return;

    setSubmitting(true);
    try {
      if (isArchive) {
        await serviceCatalogApi.archiveService(service.serviceId);
        toast.success(`Service "${service.serviceName}" archived.`);
      } else {
        await serviceCatalogApi.trashService(service.serviceId);
        toast.success(`Service "${service.serviceName}" moved to trash.`);
      }
      onCompleted();
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : `Failed to ${isArchive ? 'archive' : 'trash'} service.`;
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={isArchive ? 'Archive Service' : 'Move Service to Trash'}
      maxWidth="sm"
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground leading-relaxed">
          {isArchive ? (
            <>
              Are you sure you want to archive{' '}
              <span className="font-semibold text-foreground">
                {service?.serviceName}
              </span>
              ? It will be hidden from the POS Terminal and Service Catalog.
            </>
          ) : (
            <>
              Are you sure you want to move{' '}
              <span className="font-semibold text-foreground">
                {service?.serviceName}
              </span>{' '}
              to Trash? Past sales records will remain intact.
            </>
          )}
        </p>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-9 rounded-lg border border-border bg-white dark:bg-zinc-900 px-4 text-xs font-semibold text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className={
              isArchive
                ? 'inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 px-4 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50'
                : 'inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 px-4 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50'
            }
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isArchive ? (
              <Archive className="h-3.5 w-3.5" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            <span>{isArchive ? 'Archive' : 'Move to Trash'}</span>
          </button>
        </div>
      </div>
    </BaseModal>
  );
}

export default ServiceActionModal;
