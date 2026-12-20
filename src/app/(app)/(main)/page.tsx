import { AlertCircle, ArrowDownLeft, ArrowUpRight, ChevronRight, FileText, HandCoins, PackagePlus, UserPlus } from "lucide-react";
import Link from "next/link";
import { OpenSaleButton } from "@/components/open-sale-button";
import { ProductThumb } from "@/components/product-thumb";
import { MainHeader } from "@/components/shell/main-header";
import { QuickActions } from "@/components/shell/quick-actions";
import { TransactionList } from "@/components/transaction-list";
import { Card, cn, SectionTitle } from "@/components/ui/core";
import { EmptyState } from "@/components/ui/empty-state";
import { todayKey } from "@/lib/dates";
import { formatCOP, formatDayMonthLong, formatQty, formatWeekday, plural } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { DueRecurring } from "@/components/due-recurring";
import { can } from "@/lib/catalog";
import { getDueRecurring, getHome } from "@/server/queries";

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Bogota", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}

export default async function HomePage() {
  const { business, user, role } = await requirePage();
  const today = todayKey();
  const [h, due] = await Promise.all([getHome(business.id, today), getDueRecurring(business.id, today)]);
  const max = Math.max(1, ...h.days.flatMap((d) => [d.income, d.expense]));
  const todayBalance = h.today.income - h.today.expense;
  const monthBalance = h.month.income - h.month.expense;

  const shortcuts = [
    { label: "Nueva venta", icon: ArrowUpRight, tone: "bg-income-soft text-income", sale: true },
    { label: "Nuevo gasto", icon: ArrowDownLeft, tone: "bg-expense-soft text-expense", href: "/gastos/nuevo" },
    { label: "Producto", icon: PackagePlus, tone: "bg-brand-soft text-amber-800", href: "/inventario/nuevo" },
    { label: "Cliente", icon: UserPlus, tone: "bg-info-soft text-info", href: "/clientes" },
    { label: "Cotización", icon: FileText, tone: "bg-violet-50 text-violet-700", href: "/cotizaciones/nueva" },
  ];

  return (
    <>
      <MainHeader title={`${greeting()}, ${user.name.split(" ")[0]}`} />
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        <div className="overflow-hidden rounded-2xl bg-ink text-white shadow-float">
          <div className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-white/70">Balance de hoy · {formatDayMonthLong(today)}</p>
              <Link href="/balance?periodo=dia" className="flex items-center gap-0.5 text-sm font-medium text-brand">
                Ver <ChevronRight size={16} />
              </Link>
            </div>
            <p className={cn("mt-1 text-[34px] font-bold leading-tight tnum", todayBalance < 0 && "text-rose-300")}>{formatCOP(todayBalance)}</p>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[15px]">
              <span className="flex items-center gap-1.5">
                <ArrowUpRight size={16} className="text-emerald-300" /> <span className="text-white/60">Ingresos</span> <span className="font-semibold tnum">{formatCOP(h.today.income)}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <ArrowDownLeft size={16} className="text-rose-300" /> <span className="text-white/60">Egresos</span> <span className="font-semibold tnum">{formatCOP(h.today.expense)}</span>
              </span>
            </div>
          </div>
          <div className="flex h-24 items-end gap-2 border-t border-white/10 bg-white/[0.03] px-5 pb-3 pt-4" aria-label="Últimos 7 días">
            {h.days.map((d) => (
              <div key={d.key} className="flex flex-1 flex-col items-center gap-1.5" title={`${d.key}: +${formatCOP(d.income)} / -${formatCOP(d.expense)}`}>
                <div className="flex h-14 w-full items-end justify-center gap-1">
                  <span className="w-2 rounded-t-sm bg-emerald-400/90" style={{ height: `${Math.max(3, Math.sqrt(d.income / max) * 100)}%` }} />
                  <span className="w-2 rounded-t-sm bg-rose-400/90" style={{ height: `${Math.max(3, Math.sqrt(d.expense / max) * 100)}%` }} />
                </div>
                <span className={cn("text-[11px] capitalize", d.key === today ? "font-semibold text-white" : "text-white/50")}>{d.key === today ? "hoy" : formatWeekday(d.key)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="no-scrollbar -mx-4 mt-4 flex gap-3 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-5 md:px-0">
          {shortcuts.map((s) => {
            const inner = (
              <>
                <span className={cn("flex h-12 w-12 items-center justify-center rounded-2xl", s.tone)}>
                  <s.icon size={22} />
                </span>
                <span className="text-[13px] font-semibold">{s.label}</span>
              </>
            );
            const cls = "flex w-[84px] shrink-0 flex-col items-center gap-2 rounded-2xl border border-line bg-white py-3 shadow-card transition hover:border-ink/25 md:w-auto";
            return s.sale ? (
              <OpenSaleButton key={s.label} className={cls}>
                {inner}
              </OpenSaleButton>
            ) : (
              <Link key={s.label} href={s.href!} className={cls}>
                {inner}
              </Link>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
          <Link href="/deudas?tab=cobrar">
            <Card className="h-full p-4 transition hover:border-ink/25">
              <p className="flex items-center gap-1.5 text-[13px] font-medium text-muted">
                <HandCoins size={15} /> Por cobrar
              </p>
              <p className="mt-1 text-[20px] font-bold text-income tnum">{formatCOP(h.receivable.total)}</p>
              <p className="text-xs text-subtle">{plural(h.receivable.count, "deuda pendiente", "deudas pendientes")}</p>
            </Card>
          </Link>
          <Link href="/deudas?tab=pagar">
            <Card className="h-full p-4 transition hover:border-ink/25">
              <p className="flex items-center gap-1.5 text-[13px] font-medium text-muted">
                <HandCoins size={15} /> Por pagar
              </p>
              <p className="mt-1 text-[20px] font-bold text-expense tnum">{formatCOP(h.payable.total)}</p>
              <p className="text-xs text-subtle">{plural(h.payable.count, "deuda pendiente", "deudas pendientes")}</p>
            </Card>
          </Link>
          <Link href="/balance" className="col-span-2 md:col-span-1">
            <Card className="h-full p-4 transition hover:border-ink/25">
              <p className="text-[13px] font-medium text-muted">Balance del mes</p>
              <p className={cn("mt-1 text-[20px] font-bold tnum", monthBalance < 0 ? "text-expense" : "text-ink")}>{formatCOP(monthBalance)}</p>
              <p className="text-xs text-subtle">
                {formatCOP(h.month.income)} ingresos · {formatCOP(h.month.expense)} egresos
              </p>
            </Card>
          </Link>
        </div>

        <DueRecurring items={due} canSkip={can.manageCatalog(role)} />

        {h.lowStock.length ? (
          <>
            <SectionTitle
              action={
                <Link href="/inventario?filtro=bajas" className="text-sm font-medium text-info">
                  Ver todos
                </Link>
              }
            >
              <span className="flex items-center gap-2">
                <AlertCircle size={18} className="text-expense" /> Unidades bajas
              </span>
            </SectionTitle>
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 md:mx-0 md:px-0">
              {h.lowStock.map((p) => (
                <Link key={p.id} href="/inventario?filtro=bajas" className="flex w-60 shrink-0 items-center gap-3 rounded-2xl border border-line bg-white p-3 shadow-card">
                  <ProductThumb imageId={p.imageId} name={p.name} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{p.name}</p>
                    <p className="text-xs font-semibold text-expense">{p.stockQty <= 0 ? "Agotado" : `Quedan ${formatQty(p.stockQty)}`}</p>
                  </div>
                </Link>
              ))}
            </div>
          </>
        ) : null}

        <SectionTitle
          action={
            <Link href="/balance" className="text-sm font-medium text-info">
              Ver todo
            </Link>
          }
        >
          Movimientos recientes
        </SectionTitle>
        <Card className="overflow-hidden">
          {h.recent.length ? (
            <TransactionList items={h.recent} />
          ) : (
            <EmptyState compact title="Sin movimientos esta semana" message={h.productCount === 0 ? "Empieza creando tus productos en Inventario o registra una venta libre." : "Registra tu primera venta o gasto."} />
          )}
        </Card>

        <QuickActions mobileOnly />
      </div>
    </>
  );
}
