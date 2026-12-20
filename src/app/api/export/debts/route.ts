import { csvResponse, toCsv } from "@/lib/csv";
import { keyOf, todayKey } from "@/lib/dates";
import { route } from "@/lib/http";
import { requireApi } from "@/server/auth";
import { getDebtSummary } from "@/server/queries";

export const GET = route(async (req) => {
  const ctx = await requireApi();
  const kind = new URL(req.url).searchParams.get("kind") === "pagar" ? "PAYABLE" : "RECEIVABLE";
  const { rows, total } = await getDebtSummary(ctx.business.id, kind);
  return csvResponse(
    `deudas_${kind === "RECEIVABLE" ? "por_cobrar" : "por_pagar"}_${todayKey()}.csv`,
    toCsv(
      [kind === "RECEIVABLE" ? "Cliente" : "Proveedor", "Teléfono", "Saldo (COP)", "Deudas pendientes", "Último movimiento"],
      [...rows.map((r) => [r.name, r.phone ?? "", r.balance, r.openCount, r.lastMovement ? keyOf(new Date(r.lastMovement)) : ""]), [], ["Total", "", total]],
    ),
  );
});
