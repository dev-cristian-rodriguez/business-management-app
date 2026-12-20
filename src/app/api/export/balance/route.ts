import { getTranslations } from "next-intl/server";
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
  if (!isDateKey(from) || !isDateKey(to) || from > to) throw new AppError("export.invalidDateRange");
  const [t, tc] = await Promise.all([getTranslations("exports"), getTranslations("catalog")]);
  const b = await getBalance(ctx.business.id, from, to);
  const rows = [...b.income, ...b.expense]
    .sort((a, b2) => a.occurredAt.localeCompare(b2.occurredAt))
    .map((tx) => {
      const d = new Date(tx.occurredAt);
      return [
        tx.number,
        keyOf(d),
        timeOf(d),
        tx.type === "INCOME" ? t("balance.income") : t("balance.expense"),
        tx.description,
        tx.category?.name ?? "",
        tx.status === "CREDIT" ? t("balance.debt") : tx.methods.map((m) => tc(`methodShort.${m}`)).join(" + "),
        tx.client?.name ?? tx.supplier?.name ?? "",
        tx.type === "INCOME" ? tx.amount : -tx.amount,
        countsInBalance(tx) ? t("balance.yes") : t("balance.noDebt"),
      ];
    });
  rows.push(
    [],
    ["", "", "", "", t("balance.totalIncome"), "", "", "", b.totalIncome],
    ["", "", "", "", t("balance.totalExpense"), "", "", "", -b.totalExpense],
    ["", "", "", "", t("balance.balance"), "", "", "", b.balance],
  );
  const slug = ctx.business.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || t("balance.businessFallback");
  const c = (k: string) => t(`balance.columns.${k}`);
  return csvResponse(
    `${t("balance.filename")}_${slug}_${from}${from === to ? "" : `_${to}`}.csv`,
    toCsv([c("number"), c("date"), c("time"), c("type"), c("concept"), c("category"), c("method"), c("party"), c("amount"), c("countsInBalance")], rows),
  );
});
