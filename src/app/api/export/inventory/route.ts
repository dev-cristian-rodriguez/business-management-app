import { UNIT_LABEL } from "@/lib/catalog";
import { csvResponse, toCsv } from "@/lib/csv";
import { todayKey } from "@/lib/dates";
import { route } from "@/lib/http";
import { requireApi } from "@/server/auth";
import { getInventory } from "@/server/queries";

export const GET = route(async () => {
  const ctx = await requireApi();
  const { products, totalCost } = await getInventory(ctx.business.id, { low: false, q: "", sort: "name" });
  return csvResponse(
    `inventario_${todayKey()}.csv`,
    toCsv(
      ["Producto", "Código", "Categoría", "Unidad", "Disponibles", "Precio venta", "Costo unitario", "Costo total"],
      [
        ...products.map((p) => [p.name, p.sku ?? "", p.category ?? "", UNIT_LABEL[p.unit].name, p.trackStock ? p.stockQty : "N/A", p.salePrice, p.costPrice, p.trackStock ? Math.round(p.costPrice * p.stockQty) : 0]),
        [],
        ["Total", "", "", "", "", "", "", totalCost],
      ],
    ),
  );
});
