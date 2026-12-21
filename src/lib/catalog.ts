import type { PaymentMethod, ProductUnit, Role, StockMovementType } from "@prisma/client";

export const PAYMENT_METHODS = ["CASH", "CARD", "TRANSFER", "NEQUI", "DAVIPLATA", "OTHER"] as const satisfies readonly PaymentMethod[];

export const UNITS = ["UNIT", "KG", "G", "LB", "L", "ML", "M", "BOX", "PACK", "SERVICE"] as const satisfies readonly ProductUnit[];
/** Units that accept decimal quantities (kg, lb, litres...). Names/abbreviations: messages `catalog.unit.*` / `catalog.unitShort.*`. */
export const UNIT_DECIMALS: Record<ProductUnit, boolean> = { UNIT: false, KG: true, G: true, LB: true, L: true, ML: true, M: true, BOX: false, PACK: false, SERVICE: false };

export const ROLES = ["OWNER", "ADMIN", "EMPLOYEE"] as const satisfies readonly Role[];
export const MOVEMENT_TYPES = ["INITIAL", "SALE", "SALE_REVERSAL", "PURCHASE", "PURCHASE_REVERSAL", "ADJUSTMENT"] as const satisfies readonly StockMovementType[];

/**
 * Default expense categories created for every new business (generic, any industry).
 * Names come from messages `catalog.defaultCategory.<key>` in the creator's language.
 */
export const DEFAULT_EXPENSE_CATEGORIES: { key: string; icon: string; isPurchase?: boolean }[] = [
  { key: "purchases", icon: "package", isPurchase: true },
  { key: "rent", icon: "home" },
  { key: "payroll", icon: "users" },
  { key: "utilities", icon: "zap" },
  { key: "transport", icon: "truck" },
  { key: "maintenance", icon: "wrench" },
  { key: "marketing", icon: "megaphone" },
  { key: "equipment", icon: "armchair" },
  { key: "admin", icon: "briefcase" },
  { key: "taxes", icon: "landmark" },
  { key: "other", icon: "receipt" },
];
export const CATEGORY_ICONS = ["package", "home", "users", "zap", "truck", "wrench", "megaphone", "armchair", "briefcase", "landmark", "receipt", "utensils", "fuel", "phone", "shield"] as const;
/** Icons a product can show instead of a photo (lucide keys, mapped in src/components/productThumb.tsx). */
export const PRODUCT_ICONS = [
  "package", "boxes", "shopping-bag", "gift", "tag",
  "egg", "egg-fried", "bird", "drumstick", "beef", "ham", "fish", "milk",
  "wheat", "bean", "sprout", "leaf", "flower", "carrot", "apple", "banana", "citrus", "grape", "cherry",
  "croissant", "cake-slice", "cookie", "candy", "pizza", "sandwich", "soup", "utensils",
  "coffee", "cup-soda", "beer", "wine",
  "paw-print", "bone", "tractor", "shovel",
  "pill", "syringe", "spray-can", "sparkles", "scissors", "shirt",
  "wrench", "hammer", "lightbulb", "smartphone", "book",
] as const;
export type ProductIcon = (typeof PRODUCT_ICONS)[number];

/** Business types offered at sign-up; labels: messages `catalog.businessType.<key>` (stored as the translated label). */
export const BUSINESS_TYPES = ["corner_store", "minimarket", "butcher", "poultry", "restaurant", "bakery", "clothing", "pharmacy", "hardware", "beauty", "services", "other"] as const;

export const can = {
  deleteTransactions: (r: Role) => r !== "EMPLOYEE",
  manageTeam: (r: Role) => r === "OWNER",
  manageBusiness: (r: Role) => r !== "EMPLOYEE",
  manageCatalog: (r: Role) => r !== "EMPLOYEE",
};

export const FREQUENCIES = ["WEEKLY", "BIWEEKLY", "MONTHLY"] as const; // labels: messages `catalog.frequency.*`
