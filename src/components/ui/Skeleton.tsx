import type { HTMLAttributes } from 'react';
import { cn } from '../../utils/cn';

/** Base primitive skeleton block. Compose freely with width/height/radius classes. */
export function Skeleton({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-pulse rounded-md bg-zinc-200/80 dark:bg-zinc-800/80',
        className
      )}
      {...props}
    />
  );
}

export interface TableSkeletonColumn {
  header: string;
  align?: 'left' | 'center' | 'right';
  widthClass?: string;
  twoLines?: boolean;
}

export interface TableSkeletonProps {
  columns: TableSkeletonColumn[];
  rows?: number;
}

/** Reusable table loading skeleton built from primitive Skeleton blocks. */
export function TableSkeleton({ columns, rows = 5 }: TableSkeletonProps) {
  return (
    <div className="overflow-x-auto" aria-busy="true" aria-label="Loading table">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-border bg-muted/30 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {columns.map((col) => (
              <th
                key={col.header}
                className={cn(
                  'px-5 py-3',
                  col.align === 'center' && 'text-center',
                  col.align === 'right' && 'text-right'
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {Array.from({ length: rows }).map((_, rowIdx) => (
            <tr key={rowIdx}>
              {columns.map((col) => (
                <td key={col.header} className="px-5 py-3.5">
                  <div
                    className={cn(
                      'flex flex-col gap-1.5',
                      col.align === 'center' && 'items-center',
                      col.align === 'right' && 'items-end'
                    )}
                  >
                    <Skeleton className={cn('h-4', col.widthClass ?? 'w-28')} />
                    {col.twoLines && <Skeleton className="h-3 w-20" />}
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface CardGridSkeletonProps {
  count?: number;
  className?: string;
}

/** Reusable card grid loading skeleton (e.g., category cards). */
export function CardGridSkeleton({
  count = 5,
  className,
}: CardGridSkeletonProps) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading cards"
      className={cn(
        'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3',
        className
      )}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-border bg-background/60 px-3.5 py-3 space-y-2"
        >
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </div>
  );
}

export interface KpiRowSkeletonProps {
  count?: number;
  className?: string;
}

/** Reusable KPI card row loading skeleton. */
export function KpiRowSkeleton({
  count = 4,
  className,
}: KpiRowSkeletonProps) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading summary"
      className={cn('grid grid-cols-2 lg:grid-cols-4 gap-3.5', className)}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-border bg-card px-5 py-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-4 w-4 rounded-sm" />
          </div>
          <Skeleton className="h-7 w-14" />
          <Skeleton className="h-3 w-28" />
        </div>
      ))}
    </div>
  );
}

/** Content-only page skeleton (no sidebar or header). */
export function PageContentSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading page"
      className="p-4 sm:p-6 lg:p-8 space-y-6"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-3.5 w-64" />
        </div>
        <Skeleton className="h-9 w-28 rounded-lg" />
      </div>

      <div className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-9 w-64 rounded-lg" />
          <Skeleton className="h-4 w-20" />
        </div>
        <div className="space-y-3 pt-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-10 w-full rounded-md" />
          ))}
        </div>
      </div>
    </div>
  );
}
