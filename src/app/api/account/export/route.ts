import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { route } from "@/lib/http";
import { requireApi, rateLimit } from "@/server/auth";
import { audit } from "@/server/ledger";
import { exportBusinessData } from "@/server/queries/account-export";

/** Downloads every record of the active business as JSON. Owners only; audited. */
export const GET = route(async () => {
  const { user, business } = await requireApi((role) => role === "OWNER");
  await rateLimit("export-data", { account: user.id, max: 10, accountMax: 10, windowMs: 60 * 60_000 });
  const data = await exportBusinessData(business.id);
  await audit(prisma, { businessId: business.id, userId: user.id }, "account.export", business.id);
  const slug = business.name.normalize("NFKD").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "business";
  const filename = `${slug}-${new Date().toISOString().slice(0, 10)}.json`;
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
});
