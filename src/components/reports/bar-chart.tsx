import { cn } from "../ui/core";

export type Bar = { label: string; value: number; /** Accessible / hover text, e.g. "Mon: $120.000 · 8 sales". */ title: string };

/**
 * Minimal vertical bar chart in plain CSS (no chart library). Heights are relative to the
 * largest bar; the peak is highlighted. `every` shows only every n-th label (dense charts).
 */
export function BarChart({ bars, every = 1, height = 140 }: { bars: Bar[]; every?: number; height?: number }) {
  const max = Math.max(0, ...bars.map((b) => b.value));
  return (
    <div className="px-4 pb-3 pt-5">
      <div className="flex items-end gap-[3px]" style={{ height }} role="list">
        {bars.map((b, i) => {
          const h = max > 0 ? Math.max(b.value > 0 ? 4 : 0, Math.round((b.value / max) * 100)) : 0;
          return (
            <div key={i} role="listitem" title={b.title} aria-label={b.title} className="group flex h-full min-w-0 flex-1 flex-col justify-end">
              <div
                className={cn("w-full rounded-t-md transition group-hover:opacity-80", b.value === max && max > 0 ? "bg-income" : "bg-income/35", h === 0 && "bg-line")}
                style={{ height: h === 0 ? 2 : `${h}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-[3px] border-t border-line pt-1.5">
        {bars.map((b, i) => (
          <span key={i} className="min-w-0 flex-1 truncate text-center text-[11px] text-muted">
            {i % every === 0 ? b.label : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
