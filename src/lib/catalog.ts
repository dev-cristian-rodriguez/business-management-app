import type { PaymentMethod, ProductUnit, Role, StockMovementType } from "@prisma/client";

export const PAYMENT_METHODS = ["CASH", "CARD", "TRANSFER", "NEQUI", "DAVIPLATA", "OTHER"] as const satisfies readonly PaymentMethod[];

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  CASH: "Efectivo",
  CARD: "Tarjeta",
  TRANSFER: "Transferencia bancaria",
  NEQUI: "Nequi",
  DAVIPLATA: "Daviplata",
  OTHER: "Otro",
};
export const PAYMENT_METHOD_SHORT: Record<PaymentMethod, string> = { ...PAYMENT_METHOD_LABEL, TRANSFER: "Transferencia" };

export const UNITS = ["UNIT", "KG", "G", "LB", "L", "ML", "M", "BOX", "PACK", "SERVICE"] as const satisfies readonly ProductUnit[];
export const UNIT_LABEL: Record<ProductUnit, { name: string; short: string; decimals: boolean }> = {
  UNIT: { name: "Unidad", short: "und", decimals: false },
  KG: { name: "Kilogramo", short: "kg", decimals: true },
  G: { name: "Gramo", short: "g", decimals: true },
  LB: { name: "Libra", short: "lb", decimals: true },
  L: { name: "Litro", short: "L", decimals: true },
  ML: { name: "Mililitro", short: "ml", decimals: true },
  M: { name: "Metro", short: "m", decimals: true },
  BOX: { name: "Caja", short: "caja", decimals: false },
  PACK: { name: "Paquete", short: "paq", decimals: false },
  SERVICE: { name: "Servicio", short: "serv", decimals: false },
};

export const ROLE_LABEL: Record<Role, string> = { OWNER: "Propietario", ADMIN: "Administrador", EMPLOYEE: "Empleado" };

export const MOVEMENT_LABEL: Record<StockMovementType, string> = {
  INITIAL: "Inventario inicial",
  SALE: "Venta",
  SALE_REVERSAL: "Venta eliminada",
  PURCHASE: "Compra",
  PURCHASE_REVERSAL: "Compra eliminada",
  ADJUSTMENT: "Ajuste manual",
};

/** Default expense categories created for every new business (generic, any industry). */
export const DEFAULT_EXPENSE_CATEGORIES: { name: string; icon: string; isPurchase?: boolean }[] = [
  { name: "Compra de productos e insumos", icon: "package", isPurchase: true },
  { name: "Arriendo", icon: "home" },
  { name: "Nómina", icon: "users" },
  { name: "Servicios públicos", icon: "zap" },
  { name: "Transporte y domicilios", icon: "truck" },
  { name: "Mantenimiento y reparaciones", icon: "wrench" },
  { name: "Mercadeo y publicidad", icon: "megaphone" },
  { name: "Muebles, equipos o maquinaria", icon: "armchair" },
  { name: "Gastos administrativos", icon: "briefcase" },
  { name: "Impuestos", icon: "landmark" },
  { name: "Otros", icon: "receipt" },
];
export const CATEGORY_ICONS = ["package", "home", "users", "zap", "truck", "wrench", "megaphone", "armchair", "briefcase", "landmark", "receipt", "utensils", "fuel", "phone", "shield"] as const;

export const BUSINESS_CATEGORIES = [
  "Tienda de barrio",
  "Minimercado",
  "Carnicería",
  "Avícola / huevos",
  "Restaurante",
  "Panadería",
  "Ropa y accesorios",
  "Droguería",
  "Ferretería",
  "Belleza y estética",
  "Servicios",
  "Otro",
];

export const can = {
  deleteTransactions: (r: Role) => r !== "EMPLOYEE",
  manageTeam: (r: Role) => r === "OWNER",
  manageBusiness: (r: Role) => r !== "EMPLOYEE",
  manageCatalog: (r: Role) => r !== "EMPLOYEE",
};

export const FREQUENCY_LABEL: Record<"WEEKLY" | "BIWEEKLY" | "MONTHLY", string> = { WEEKLY: "Cada semana", BIWEEKLY: "Cada 15 días", MONTHLY: "Cada mes" };
