import { readFileSync } from "node:fs";
import path from "node:path";
import { createTranslator } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

/** Real `errors` catalog in Spanish, served through a stand-in for next-intl's server API. */
vi.mock("next-intl/server", () => {
  const messages = { errors: JSON.parse(readFileSync(path.join(process.cwd(), "messages/es/errors.json"), "utf8")) };
  return {
    getLocale: async () => "es",
    getTranslations: async (opts: string | { namespace: string }) => createTranslator({ locale: "es", messages, namespace: (typeof opts === "string" ? opts : opts.namespace) as "errors" }),
  };
});

const { AppError, readJson, toErrorResponse, zodIssueKey } = await import("@/lib/http");

function issueOf(schema: z.ZodType, input: unknown) {
  const r = schema.safeParse(input);
  if (r.success) throw new Error("expected a failure");
  return r.error.issues[0];
}
async function messageOf(schema: z.ZodType, input: unknown) {
  const r = schema.safeParse(input);
  if (r.success) throw new Error("expected a failure");
  const res = await toErrorResponse(r.error);
  expect(res.status).toBe(400);
  return ((await res.json()) as { error: string }).error;
}

describe("zodIssueKey", () => {
  it("maps size limits per kind with their bounds", () => {
    expect(zodIssueKey(issueOf(z.string().min(3), "a"))).toEqual({ key: "validation.zod.tooSmall.string", params: { minimum: 3 } });
    expect(zodIssueKey(issueOf(z.string().min(1), ""))).toEqual({ key: "validation.zod.required", params: {} });
    expect(zodIssueKey(issueOf(z.string().max(5), "abcdefg"))).toEqual({ key: "validation.zod.tooBig.string", params: { maximum: 5 } });
    expect(zodIssueKey(issueOf(z.number().int().min(10), 2))).toEqual({ key: "validation.zod.tooSmall.number", params: { minimum: 10 } });
    expect(zodIssueKey(issueOf(z.number().positive(), 0))).toEqual({ key: "validation.zod.tooSmall.numberExclusive", params: { minimum: 0 } });
    expect(zodIssueKey(issueOf(z.number().max(100), 101))).toEqual({ key: "validation.zod.tooBig.number", params: { maximum: 100 } });
    expect(zodIssueKey(issueOf(z.array(z.string()).min(2), ["a"]))).toEqual({ key: "validation.zod.tooSmall.array", params: { minimum: 2 } });
    expect(zodIssueKey(issueOf(z.array(z.string()).max(1), ["a", "b"]))).toEqual({ key: "validation.zod.tooBig.array", params: { maximum: 1 } });
  });

  it("maps types, missing values, enums and formats", () => {
    expect(zodIssueKey(issueOf(z.number(), "x"))?.key).toBe("validation.zod.invalidType.number");
    expect(zodIssueKey(issueOf(z.string(), 4))?.key).toBe("validation.zod.invalidType.string");
    expect(zodIssueKey(issueOf(z.object({ a: z.string() }), {}))?.key).toBe("validation.zod.required");
    expect(zodIssueKey(issueOf(z.enum(["A", "B"]), "C"))?.key).toBe("validation.zod.invalidValue");
    expect(zodIssueKey(issueOf(z.literal("x"), "y"))?.key).toBe("validation.zod.invalidValue");
    expect(zodIssueKey(issueOf(z.email(), "nope"))?.key).toBe("validation.zod.invalidFormat.email");
    expect(zodIssueKey(issueOf(z.uuid(), "nope"))?.key).toBe("validation.zod.invalidFormat.uuid");
    expect(zodIssueKey(issueOf(z.string().regex(/^\d+$/), "x"))?.key).toBe("validation.zod.invalidFormat.regex");
    expect(zodIssueKey(issueOf(z.number().multipleOf(5), 7))).toEqual({ key: "validation.zod.notMultipleOf", params: { step: 5 } });
  });

  it("returns null when there is nothing more specific", () => {
    expect(zodIssueKey(issueOf(z.string().refine(() => false), "a"))).toBeNull();
  });
});

describe("toErrorResponse", () => {
  it("translates built-in Zod issues with the field name", async () => {
    expect(await messageOf(z.object({ name: z.string().min(3) }), { name: "a" })).toBe("“name” debe tener al menos 3 caracteres");
    expect(await messageOf(z.object({ qty: z.number().max(1) }), { qty: 4 })).toBe("“qty” puede ser como máximo 1");
    expect(await messageOf(z.object({ email: z.email() }), { email: "x" })).toBe("“email” debe ser un correo válido");
    expect(await messageOf(z.object({ role: z.enum(["A"]) }), { role: "B" })).toBe("Elige una opción válida para “role”");
    expect(await messageOf(z.object({ items: z.array(z.number()).min(1) }), { items: [] })).toBe("Agrega al menos 1 elemento en “items”");
  });

  it("uses a generic field name for root-level issues", async () => {
    expect(await messageOf(z.string(), 5)).toBe("“este campo” debe ser texto");
  });

  it("keeps our own message keys and the generic fallback", async () => {
    expect(await messageOf(z.object({ name: z.string().min(1, "validation.nameRequired") }), { name: "" })).toBe("El nombre es obligatorio");
    expect(await messageOf(z.object({ x: z.string().refine(() => false) }), { x: "a" })).toMatch(/“x”/);
  });

  it("still translates AppErrors and hides unexpected errors", async () => {
    const res = await toErrorResponse(new AppError("invalidJson"));
    expect(res.status).toBe(400);
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const boom = await toErrorResponse(new Error("secret detail"));
    expect(boom.status).toBe(500);
    expect(JSON.stringify(await boom.json())).not.toContain("secret detail");
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
  });
});

describe("readJson body limit", () => {
  const json = (body: string, headers: Record<string, string> = {}) => new Request("http://x/api", { method: "POST", body, headers: { "content-type": "application/json", ...headers } });
  const statusOf = (p: Promise<unknown>) => p.then(() => 200, (e) => (e instanceof AppError ? e.status : 500));

  it("parses bodies within the limit", async () => {
    expect(await readJson(json('{"a":1}'), 64)).toEqual({ a: 1 });
  });
  it("rejects a declared Content-Length over the limit without reading it", async () => {
    expect(await statusOf(readJson(json("{}", { "content-length": "1000" }), 64))).toBe(413);
  });
  it("rejects an oversized body even when Content-Length is missing or lies", async () => {
    const big = JSON.stringify({ x: "y".repeat(200) });
    expect(await statusOf(readJson(json(big), 64))).toBe(413);
    expect(await statusOf(readJson(json(big, { "content-length": "10" }), 64))).toBe(413);
  });
  it("still answers 400 for malformed JSON", async () => {
    expect(await statusOf(readJson(json("{nope"), 64))).toBe(400);
  });
});
