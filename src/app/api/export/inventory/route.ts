import { getTranslations } from "next-intl/server";
import { csvResponse, toCsv } from "@/lib/csv";
import { todayKey } from "@/lib/dates";
import { route } from "@/lib/http";
import { requireApi } from "@/server/auth";
import { getInventory } from "@/server/queries";

export const GET = route(async () => {
  const ctx = await requireApi();
  const [t, tc] = await Promise.all([getTranslations("exports"), getTranslations("catalog")]);
  const { products, totalCost } = await getInventory(ctx.business.id, { low: false, q: "", sort: "name" });
  const c = (k: string) => t(`inventory.columns.${k}`);
  return csvResponse(
    `${t("inventory.filename")}_${todayKey()}.csv`,
    toCsv(
      [c("product"), c("sku"), c("category"), c("unit"), c("available"), c("salePrice"), c("unitCost"), c("totalCost")],
      [
        ...products.map((p) => [
          p.name,
          p.sku ?? "",
          p.category ?? "",
          tc(`unit.${p.unit}`),
          p.trackStock ? p.stockQty : t("inventory.notTracked"),
          p.salePrice,
          p.costPrice,
          p.trackStock ? Math.round(p.costPrice * p.stockQty) : 0,
        ]),
        [],
        [t("total"), "", "", "", "", "", "", totalCost],
      ],
    ),
  );
});
