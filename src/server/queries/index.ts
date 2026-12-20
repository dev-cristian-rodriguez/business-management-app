/**
 * Read-side queries, one module per domain. Import from "@/server/queries".
 * Every query is scoped to a businessId.
 */
export { countsInBalance, isLow, toProduct, type ListTx, type PartyBrief, type ProductDTO } from "./shared";
export * from "./products";
export * from "./contacts";
export * from "./balance";
export * from "./debts";
export * from "./home";
export * from "./quotes";
export * from "./search";
export * from "./settings";
export * from "./dashboard";
export * from "./trends";
export { getInventorySaleValue } from "./inventoryTable";
