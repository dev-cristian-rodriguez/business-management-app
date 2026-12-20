import { cn } from "./core";

/** Placeholder block shown while a page loads. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-shimmer rounded-xl bg-line/70", className)} aria-hidden />;
}

/** Generic page skeleton: title row, KPI cards and a table/list, matching the real layouts. */
export function PageSkeleton() {
  return (
    <div className="flex flex-1 flex-col px-4 pt-4 md:px-0 md:pt-6" role="status" aria-busy="true">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="hidden h-10 w-40 md:block" />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className={cn("h-28", i > 1 && "hidden xl:block")} />
        ))}
      </div>
      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <Skeleton className="h-72 xl:col-span-2" />
        <Skeleton className="hidden h-72 xl:block" />
      </div>
      <div className="mt-6 space-y-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-14" />
        ))}
      </div>
    </div>
  );
}
