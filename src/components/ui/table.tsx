import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./core";

/**
 * Desktop data tables (server-safe: no hooks). Pages show them from `md` up and keep their
 * card lists on mobile. Sorting is URL-driven: pass each sortable header its `href`.
 */
export function TableCard({ title, actions, footer, children, className }: { title?: ReactNode; actions?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border border-line bg-card shadow-card", className)}>
      {title || actions ? (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          {typeof title === "string" ? <h2 className="text-[15px] font-semibold">{title}</h2> : title}
          {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className="thin-scrollbar overflow-x-auto">{children}</div>
      {footer ? <div className="border-t border-line bg-surface/50 px-5 py-3 text-sm">{footer}</div> : null}
    </div>
  );
}

export function Table({ className, ...p }: ComponentProps<"table">) {
  return <table className={cn("w-full border-collapse text-left text-sm", className)} {...p} />;
}

export function THead({ children, sticky }: { children: ReactNode; sticky?: boolean }) {
  return (
    <thead className={cn("bg-surface/60 text-xs font-semibold uppercase tracking-wide text-muted", sticky && "sticky top-0 z-10 backdrop-blur")}>
      <tr className="border-b border-line">{children}</tr>
    </thead>
  );
}

type Align = "left" | "right" | "center";
const ALIGN: Record<Align, string> = { left: "text-left", right: "text-right", center: "text-center" };

/** Header cell; with `sort` it becomes a link that toggles the column's order. */
export function Th({ children, align = "left", className, sort }: { children?: ReactNode; align?: Align; className?: string; sort?: { href: string; active: boolean; dir?: "asc" | "desc" } }) {
  const content = sort ? (
    <Link href={sort.href} replace scroll={false} className={cn("inline-flex items-center gap-1 transition hover:text-ink", sort.active && "text-ink", align === "right" && "flex-row-reverse")}>
      {children}
      {sort.active ? sort.dir === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} /> : <ArrowUpDown size={13} className="opacity-40" />}
    </Link>
  ) : (
    children
  );
  return (
    <th scope="col" aria-sort={sort?.active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined} className={cn("whitespace-nowrap px-4 py-3 first:pl-5 last:pr-5", ALIGN[align], className)}>
      {content}
    </th>
  );
}

/**
 * Body row. With `href` the whole row is clickable (an overlay link on the first cell keeps the
 * markup valid and the row keyboard-reachable); buttons inside cells stay clickable above it.
 */
export function Tr({ children, href, className, label }: { children: ReactNode; href?: string; className?: string; label?: string }) {
  return (
    <tr className={cn("group relative border-b border-line/70 transition last:border-0", href && "cursor-pointer hover:bg-surface/70", className)}>
      {children}
      {href ? (
        <td className="w-0 p-0" data-row-link="">
          <Link href={href} className="absolute inset-0 z-0 rounded-none focus-visible:outline-offset-[-2px]" aria-label={label} />
        </td>
      ) : null}
    </tr>
  );
}

export function Td({ children, align = "left", className, ...p }: Omit<ComponentProps<"td">, "align"> & { align?: Align }) {
  return (
    <td className={cn("px-4 py-3 align-middle first:pl-5 last:pr-5 [&:has(+[data-row-link])]:pr-5", ALIGN[align], className)} {...p}>
      {children}
    </td>
  );
}

/** Wraps interactive content inside a clickable row so it sits above the row's link. */
export function CellAction({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("relative z-10 inline-flex items-center gap-1", className)}>{children}</div>;
}

/** Builds a sort header link: same URL, `sortKey` column, toggling asc/desc on the active one. */
export function sortHref(base: string, params: Record<string, string | undefined>, sortKey: string, current: { key: string; dir: "asc" | "desc" }, defaultDir: "asc" | "desc" = "asc") {
  const dir = current.key === sortKey ? (current.dir === "asc" ? "desc" : "asc") : defaultDir;
  const q = new URLSearchParams(Object.entries({ ...params, sort: sortKey, dir }).filter((e): e is [string, string] => Boolean(e[1])));
  return `${base}?${q.toString()}`;
}
