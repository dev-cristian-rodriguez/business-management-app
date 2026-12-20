import { PAYMENT_METHOD_SHORT } from "@/lib/catalog";
import { csvResponse, toCsv } from "@/lib/csv";
import { isDateKey, keyOf, timeOf, todayKey } from "@/lib/dates";
import { AppError, route } from "@/lib/http";
import { requireApi } from "@/server/auth";
import { countsInBalance, getBalance } from "@/server/queries";

/** GET /api/export/balance?from=YYYY-MM-DD&to=YYYY-MM-DD */
export const GET = route(async (req) => {
  const ctx = await requireApi();
  const url = new URL(req.url);
  const from = url.searchParams.get("from") ?? todayKey();
  const to = url.searchParams.get("to") ?? from;
  if (!isDateKey(from) || !isDateKey(to) || from > to) throw new AppError("Rango de fechas inválido");
  const b = await getBalance(ctx.business.id, from, to);
  const rows = [...b.income, ...b.expense]
    .sort((a, b2) => a.occurredAt.localeCompare(b2.occurredAt))
    .map((t) => {
      const d = new Date(t.occurredAt);
      return [
        t.number,
        keyOf(d),
        timeOf(d),
        t.type === "INCOME" ? "Ingreso" : "Egreso",
        t.description,
        t.category?.name ?? "",
        t.status === "CREDIT" ? "Deuda" : t.methods.map((m) => PAYMENT_METHOD_SHORT[m]).join(" + "),
        t.client?.name ?? t.supplier?.name ?? "",
        t.type === "INCOME" ? t.amount : -t.amount,
        countsInBalance(t) ? "Sí" : "No (deuda)",
      ];
    });
  rows.push([], ["", "", "", "", "Total ingresos", "", "", "", b.totalIncome], ["", "", "", "", "Total egresos", "", "", "", -b.totalExpense], ["", "", "", "", "Balance", "", "", "", b.balance]);
  const slug = ctx.business.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "negocio";
  return csvResponse(
    `balance_${slug}_${from}${from === to ? "" : `_${to}`}.csv`,
    toCsv(["#", "Fecha", "Hora", "Tipo", "Concepto", "Categoría", "Método de pago", "Cliente / Proveedor", "Valor (COP)", "Suma al balance"], rows),
  );
});
