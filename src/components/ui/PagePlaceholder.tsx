interface PagePlaceholderProps {
  title: string;
  description?: string;
}

export function PagePlaceholder({
  title,
  description = 'This module is ready to be built.',
}: PagePlaceholderProps) {
  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
          {title}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
