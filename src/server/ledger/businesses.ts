import "server-only";
import catalogEn from "../../../messages/en/catalog.json";
import catalogEs from "../../../messages/es/catalog.json";
import catalogPt from "../../../messages/pt/catalog.json";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/config";
import { DEFAULT_EXPENSE_CATEGORIES } from "@/lib/catalog";
import { Tx, runTx } from "./core";

/** Creates a business owned by `userId`, with default expense categories named in `locale`. */
export async function createBusiness(userId: string, data: { name: string; category: string; phone?: string | null; address?: string | null; taxId?: string | null }, tx?: Tx, locale: Locale = DEFAULT_LOCALE) {
  const names = CATALOG_MESSAGES[locale].defaultCategory as Record<string, string>;
  const run = async (t: Tx) => {
    const business = await t.business.create({
      data: {
        ...data,
        members: { create: { userId, role: "OWNER" } },
        expenseCategories: { create: DEFAULT_EXPENSE_CATEGORIES.map((c, i) => ({ name: names[c.key] ?? c.key, icon: c.icon, isPurchase: !!c.isPurchase, sortOrder: i })) },
      },
    });
    await t.user.update({ where: { id: userId }, data: { activeBusinessId: business.id } });
    return business;
  };
  return tx ? run(tx) : runTx(run);
}

export const CATALOG_MESSAGES: Record<Locale, typeof catalogEn> = { en: catalogEn, es: catalogEs, pt: catalogPt };
