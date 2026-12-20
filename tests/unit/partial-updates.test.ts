import { describe, expect, it } from "vitest";
import { sentOnly } from "@/lib/http";
import { businessSchema, clientSchema, partySchema, productUpdateSchema, recurringUpdateSchema, transactionUpdateSchema } from "@/lib/validators";

/**
 * Zod applies .default() and transforms even inside .partial(), so a PATCH that sends one field
 * would reset others (pausing a recurring expense reset its method to CASH; editing an amount
 * cleared the notes). Every PATCH route parses with `sentOnly`, which must keep only sent keys.
 */
describe("partial updates only touch the fields that were sent", () => {
  // [label, schema, body, does Zod add unsent keys on its own?]
  const cases: [string, { parse: (v: unknown) => object }, Record<string, unknown>, boolean][] = [
    ["recurring pause", recurringUpdateSchema, { active: false }, true],
    ["transaction amount", transactionUpdateSchema, { amount: 12_500 }, true],
    ["product price", productUpdateSchema, { salePrice: 9_000 }, true],
    ["client limit", clientSchema.partial(), { creditLimit: 100_000 }, false],
    ["supplier name", partySchema.partial(), { name: "Nuevo" }, false],
    ["business phone", businessSchema.partial(), { phone: "300 000 0000" }, false],
  ];
  for (const [label, schema, body, leaks] of cases) {
    it(label, () => {
      const parsed = schema.parse(body);
      expect(Object.keys(parsed).length > Object.keys(body).length).toBe(leaks);
      expect(sentOnly(parsed, body)).toEqual(body);
    });
  }
});
