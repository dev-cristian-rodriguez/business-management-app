import { describe, expect, it } from "vitest";
import { redactUrl } from "@/lib/analytics";

const ORIGIN = "https://app.example.com";
const ID = "cmj4x8k2p0001l408abcd1234";

describe("redactUrl", () => {
  it("drops the query string and hash (tokens, searches)", () => {
    expect(redactUrl(`${ORIGIN}/reset-password?token=secret`)).toBe(`${ORIGIN}/reset-password`);
    expect(redactUrl(`${ORIGIN}/login?next=%2Fclients%3Fq%3DAna#s1`)).toBe(`${ORIGIN}/login`);
  });
  it("replaces record ids and keeps the rest of the path", () => {
    expect(redactUrl(`${ORIGIN}/inventory/${ID}/edit`)).toBe(`${ORIGIN}/inventory/[id]/edit`);
    expect(redactUrl(`${ORIGIN}/debts/receivable/${ID}?limit=50`)).toBe(`${ORIGIN}/debts/receivable/[id]`);
  });
  it("leaves ordinary pages alone", () => {
    for (const p of ["/", "/change-password", "/create-business", "/balance/summary"]) expect(redactUrl(ORIGIN + p)).toBe(ORIGIN + p);
  });
});
