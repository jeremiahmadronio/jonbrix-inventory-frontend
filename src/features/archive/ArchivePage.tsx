import { useState } from 'react';
import {
  Archive,
  FileText,
  History,
  Package,
  Search,
  Shield,
  Trash2,
  Truck,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { BaseModal } from '../../components/ui';

type ArchiveView = 'archive' | 'trash';
type ArchiveCategoryId =
  | 'inventory'
  | 'products'
  | 'suppliers'
  | 'orders'
  | 'supplier-returns'
  | 'services'
  | 'users'
  | 'roles';

const ARCHIVE_CATEGORIES: {
  id: ArchiveCategoryId;
  label: string;
  icon: LucideIcon;
}[] = [
  { id: 'inventory', label: 'Inventory', icon: History },
  { id: 'products', label: 'Products (Master)', icon: Package },
  { id: 'suppliers', label: 'Suppliers', icon: Truck },
  { id: 'orders', label: 'Orders', icon: FileText },
  { id: 'supplier-returns', label: 'Supplier Returns', icon: Archive },
  { id: 'services', label: 'Services', icon: Wrench },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'roles', label: 'Roles', icon: Shield },
];

const DELETE_SCHEDULE_OPTIONS = [
  { days: 7, label: '7 days', description: 'After one week' },
  { days: 14, label: '14 days', description: 'After two weeks' },
  { days: 30, label: '30 days', description: 'Recommended' },
  { days: 60, label: '60 days', description: 'After two months' },
  { days: 90, label: '90 days', description: 'After three months' },
  { days: 0, label: 'Never', description: 'Until manually deleted' },
] as const;

export default function ArchivePage() {
  const [view, setView] = useState<ArchiveView>('archive');
  const [category, setCategory] = useState<ArchiveCategoryId>('inventory');
  const [searchTerm, setSearchTerm] = useState('');
  const [autoDeleteDays, setAutoDeleteDays] = useState(30);
  const [deleteScheduleOpen, setDeleteScheduleOpen] = useState(false);
  const [draftDeleteDays, setDraftDeleteDays] = useState('30');
  const [deleteScheduleError, setDeleteScheduleError] = useState<string | null>(
    null
  );
  const isTrash = view === 'trash';
  const EmptyIcon = isTrash ? Trash2 : Archive;
  const selectedCategory =
    ARCHIVE_CATEGORIES.find((item) => item.id === category) ??
    ARCHIVE_CATEGORIES[0];

  const saveDeleteSchedule = () => {
    const days = Number(draftDeleteDays);
    if (
      draftDeleteDays.trim() === '' ||
      !Number.isInteger(days) ||
      days < 0
    ) {
      setDeleteScheduleError('Enter a whole number of days, or 0 for never.');
      return;
    }

    setAutoDeleteDays(days);
    setDeleteScheduleError(null);
    setDeleteScheduleOpen(false);
    toast.info('Updated in this preview only; backend sync is not connected.');
  };

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {isTrash ? 'Deleted Folder' : 'Archive'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isTrash
              ? 'Review items before permanent deletion'
              : 'Manage and restore archived records'}
          </p>
        </div>

        <div
          aria-label="Archive view"
          className="inline-flex w-fit items-center gap-1 rounded-lg border border-border bg-muted/40 p-1"
        >
          <button
            type="button"
            aria-pressed={!isTrash}
            onClick={() => setView('archive')}
            className={`inline-flex h-9 items-center gap-2 rounded-md px-3.5 text-xs font-semibold transition-colors ${
              !isTrash
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Archive className="h-4 w-4" />
            ARCHIVE
          </button>
          <button
            type="button"
            aria-pressed={isTrash}
            onClick={() => setView('trash')}
            className={`inline-flex h-9 items-center gap-2 rounded-md px-3.5 text-xs font-semibold transition-colors ${
              isTrash
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Trash2 className="h-4 w-4" />
            DELETED FOLDER
          </button>
        </div>
      </header>

      {isTrash && (
        <section className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-foreground">
                Auto-delete timer
              </h2>
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                {autoDeleteDays === 0 ? 'Never' : `${autoDeleteDays} days`}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {autoDeleteDays === 0
                ? 'Deleted items stay here until manually removed.'
                : `Items in this folder are permanently deleted after ${autoDeleteDays} days.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDraftDeleteDays(String(autoDeleteDays));
              setDeleteScheduleError(null);
              setDeleteScheduleOpen(true);
            }}
            className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
          >
            Set Delete Time
          </button>
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div
          role="tablist"
          aria-label="Record category"
          className="flex overflow-x-auto border-b border-border bg-card"
        >
          {ARCHIVE_CATEGORIES.map((item) => {
            const Icon = item.icon;
            const isSelected = category === item.id;

            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setCategory(item.id)}
                className={`inline-flex h-14 shrink-0 items-center gap-2.5 border-b-2 border-r border-r-border px-5 text-[11px] font-semibold uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-400 ${
                  isSelected
                    ? 'border-b-zinc-900 bg-background text-foreground dark:border-b-zinc-100'
                    : 'border-b-transparent text-muted-foreground hover:bg-muted/30 hover:text-foreground'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="border-b border-border px-4 py-4 sm:px-5">
          <div className="relative w-full sm:max-w-[42rem]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder={`Search ${selectedCategory.label.toLowerCase()}...`}
              aria-label={`Search ${selectedCategory.label}`}
              className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-zinc-400 dark:focus:border-zinc-600"
            />
          </div>
        </div>

        <div
          role="tabpanel"
          className="flex min-h-[20rem] flex-col items-center justify-center px-4 py-14 text-center"
        >
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <EmptyIcon aria-hidden="true" className="h-5 w-5" />
          </div>
          <h2 className="text-sm font-semibold text-foreground">
            {searchTerm ? 'No matching records found' : 'No records yet'}
          </h2>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            {searchTerm
              ? 'Try a different search or change the active category.'
              : `${selectedCategory.label} records moved here will appear once archive data is connected.`}
          </p>
        </div>
      </section>

      <BaseModal
        isOpen={deleteScheduleOpen}
        onClose={() => setDeleteScheduleOpen(false)}
        title="Auto-delete schedule"
        maxWidth="lg"
      >
        <div className="space-y-5">
          <p className="text-sm text-muted-foreground">
            Choose how long deleted items stay before permanent deletion.
          </p>

          <div
            aria-label="Delete after"
            className="grid grid-cols-2 gap-2 sm:grid-cols-3"
          >
            {DELETE_SCHEDULE_OPTIONS.map((option) => {
              const isSelected =
                draftDeleteDays !== '' &&
                Number(draftDeleteDays) === option.days;

              return (
                <button
                  key={option.days}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setDraftDeleteDays(String(option.days));
                    setDeleteScheduleError(null);
                  }}
                  className={`rounded-lg border px-3 py-3 text-left transition-colors ${
                    isSelected
                      ? 'border-zinc-900 bg-muted/50 dark:border-zinc-100'
                      : 'border-border hover:bg-muted/40'
                  }`}
                >
                  <span className="block text-sm font-semibold text-foreground">
                    {option.label}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:items-center">
            <label
              htmlFor="custom-delete-days"
              className="shrink-0 text-xs font-medium text-muted-foreground"
            >
              Or set custom days
            </label>
            <div className="flex items-center gap-2">
              <input
                id="custom-delete-days"
                type="number"
                min="0"
                step="1"
                value={draftDeleteDays}
                onChange={(event) => {
                  setDraftDeleteDays(event.target.value);
                  setDeleteScheduleError(null);
                }}
                className="h-9 w-24 rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
              />
              <span className="text-xs text-muted-foreground">
                days (0 means never)
              </span>
            </div>
          </div>

          {deleteScheduleError && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {deleteScheduleError}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setDeleteScheduleOpen(false)}
              className="h-9 rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={saveDeleteSchedule}
              className="h-9 rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              Save schedule
            </button>
          </div>
        </div>
      </BaseModal>
    </div>
  );
}
