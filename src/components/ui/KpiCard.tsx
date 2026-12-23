import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

export type KpiTone = 'default' | 'success' | 'warning' | 'danger';

export interface KpiCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  icon?: ReactNode;
  tone?: KpiTone;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}

const VALUE_TONE_CLASSES: Record<KpiTone, string> = {
  default: 'text-foreground',
  success: 'text-emerald-600 dark:text-emerald-400',
  warning: 'text-amber-600 dark:text-amber-400',
  danger: 'text-red-600 dark:text-red-400',
};

export function KpiCard({
  label,
  value,
  subtitle,
  icon,
  tone = 'default',
  active = false,
  onClick,
  className,
}: KpiCardProps) {
  const isInteractive = Boolean(onClick);
  const Component = isInteractive ? 'button' : 'div';

  return (
    <Component
      type={isInteractive ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'w-full rounded-xl border bg-card px-3.5 py-3.5 sm:px-5 sm:py-4 text-left transition-colors',
        active
          ? 'border-zinc-400 dark:border-zinc-500'
          : 'border-border',
        isInteractive &&
          'cursor-pointer hover:border-zinc-300 dark:hover:border-zinc-700',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground truncate">
          {label}
        </span>
        {icon && (
          <span className="text-muted-foreground/80 shrink-0">{icon}</span>
        )}
      </div>

      <p
        className={cn(
          'mt-2 text-lg sm:text-2xl font-bold tracking-tight tabular-nums truncate',
          VALUE_TONE_CLASSES[tone]
        )}
      >
        {value}
      </p>

      {subtitle && (
        <p className="mt-1 text-xs text-muted-foreground truncate">
          {subtitle}
        </p>
      )}
    </Component>
  );
}
