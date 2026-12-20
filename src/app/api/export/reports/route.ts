import { getTranslations } from "next-intl/server";
import { can } from "@/lib/catalog";
import { csvResponse, toCsv } from "@/lib/csv";
import { isDateKey, todayKey } from "@/lib/dates";
import { AppError, route } from "@/lib/http";
import { requireApi } from "@/server/auth";
import { getProductProfit, isProductSort } from "@/server/queries/reports";

/** CSV of the profit-per-product table (/reportes). Employees get it without cost/profit/margin. */
export const GET = route(async (req) => {
  const ctx = await requireApi();
  const showCost = can.manageCatalog(ctx.role);
  const sp = new URL(req.url).searchParams;
  const today = todayKey();
  const from = sp.get("from") ?? today;
  const to = sp.get("to") ?? today;
  if (!isDateKey(from) || !isDateKey(to) || from > to) throw new AppError("reports.invalidRange");
  const raw = sp.get("orden");
  const sort = isProductSort(raw) && (showCost || raw !== "profit") ? raw : showCost ? "profit" : "revenue";

  const [t, tc] = await Promise.all([getTranslations("reports"), getTranslations("catalog")]);
  const rows = await getProductProfit(ctx.business.id, from, to, sort, 10_000);
  const c = (k: string) => t(`csv.${k}`);
  const headers = [c("product"), c("unit"), c("units"), c("sales"), c("revenue"), ...(showCost ? [c("cost"), c("profit"), c("margin")] : [])];
  const body = rows.map((r) => [r.name, tc(`unit.${r.unit}`), r.units, r.sales, r.revenue, ...(showCost ? [r.cost, r.profit, r.margin ?? ""] : [])]);
  const total = rows.reduce((s, r) => ({ revenue: s.revenue + r.revenue, cost: s.cost + r.cost, profit: s.profit + r.profit }), { revenue: 0, cost: 0, profit: 0 });
  return csvResponse(
    `${c("filename")}_${from}_${to}.csv`,
    toCsv(headers, [...body, [], [c("total"), "", "", "", total.revenue, ...(showCost ? [total.cost, total.profit, ""] : [])]]),
  );
});
