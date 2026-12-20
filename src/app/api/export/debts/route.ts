import { getTranslations } from "next-intl/server";
import { csvResponse, toCsv } from "@/lib/csv";
import { keyOf, todayKey } from "@/lib/dates";
import { route } from "@/lib/http";
import { requireApi } from "@/server/auth";
import { getDebtSummary } from "@/server/queries";

export const GET = route(async (req) => {
  const ctx = await requireApi();
  const kind = new URL(req.url).searchParams.get("kind") === "payable" ? "PAYABLE" : "RECEIVABLE";
  const t = await getTranslations("exports");
  const { rows, total } = await getDebtSummary(ctx.business.id, kind);
  return csvResponse(
    `${kind === "RECEIVABLE" ? t("debts.filenameReceivable") : t("debts.filenamePayable")}_${todayKey()}.csv`,
    toCsv(
      [
        kind === "RECEIVABLE" ? t("debts.columns.client") : t("debts.columns.supplier"),
        t("debts.columns.phone"),
        t("debts.columns.balance"),
        t("debts.columns.openDebts"),
        t("debts.columns.lastMovement"),
      ],
      [...rows.map((r) => [r.name, r.phone ?? "", r.balance, r.openCount, r.lastMovement ? keyOf(new Date(r.lastMovement)) : ""]), [], [t("total"), "", total]],
    ),
  );
});
