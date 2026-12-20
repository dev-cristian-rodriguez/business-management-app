import { readFileSync } from "node:fs";
import path from "node:path";
import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import { LOCALES, NAMESPACES, matchAcceptLanguage } from "@/i18n/config";
import { formatCOP, formatDate, formatQty, formatTime } from "@/lib/format";

type Tree = { [k: string]: string | Tree };
const load = (l: string, ns: string): Tree => JSON.parse(readFileSync(path.join(process.cwd(), "messages", l, `${ns}.json`), "utf8"));
const flatten = (t: Tree, p = ""): [string, string][] => Object.entries(t).flatMap(([k, v]) => (typeof v === "string" ? [[p + k, v] as [string, string]] : flatten(v, `${p}${k}.`)));

describe("message catalogs", () => {
  for (const ns of NAMESPACES) {
    it(`${ns}: same keys in every language, valid ICU`, () => {
      const [base, ...rest] = LOCALES.map((l) => ({ l, entries: flatten(load(l, ns)) }));
      const keys = base.entries.map(([k]) => k).sort();
      expect(keys.length).toBeGreaterThan(0);
      for (const r of rest) expect(r.entries.map(([k]) => k).sort(), `${r.l}/${ns}.json`).toEqual(keys);
      for (const { l, entries } of [base, ...rest]) for (const [k, v] of entries) expect(() => new IntlMessageFormat(v, l), `${l}/${ns}:${k}`).not.toThrow();
    });
  }
});

describe("locale helpers", () => {
  it("matches Accept-Language", () => {
    expect(matchAcceptLanguage("pt-BR,pt;q=0.9,en;q=0.8")).toBe("pt");
    expect(matchAcceptLanguage("fr-FR,es;q=0.5")).toBe("es");
    expect(matchAcceptLanguage("de")).toBeNull();
  });
  it("formats per locale (money stays COP)", () => {
    expect([formatCOP(1234567, "en"), formatCOP(1234567, "es"), formatCOP(-80000, "pt")]).toEqual(["$1,234,567", "$1.234.567", "-$80.000"]);
    expect([formatQty(2.5, "en"), formatQty(2.5, "es")]).toEqual(["2.5", "2,5"]);
    expect([formatDate("2026-12-07", "en"), formatDate("2026-12-07", "es"), formatDate("2026-12-07", "pt")]).toEqual(["Dec 07, 2026", "07 dic 2026", "07 dez 2026"]);
    const at = new Date("2026-12-07T19:10:00Z"); // 14:10 Bogotá
    expect([formatTime(at, "en"), formatTime(at, "es"), formatTime(at, "pt")]).toEqual(["02:10 PM", "02:10 p.m.", "14:10"]);
  });
});
