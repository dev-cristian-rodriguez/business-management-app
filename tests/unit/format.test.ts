import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv";
import { addDays, addMonths, atBogota, dayEnd, dayStart, keyOf, periodRange } from "@/lib/dates";
import { formatCOP, formatQty, parseCOP, plural } from "@/lib/format";

describe("money & quantity formatting", () => {
  it("formats COP with dot thousands and no decimals", () => {
    expect(formatCOP(201000)).toBe("$201.000");
    expect(formatCOP(0)).toBe("$0");
    expect(formatCOP(-25000)).toBe("-$25.000");
    expect(formatCOP(1234567)).toBe("$1.234.567");
  });
  it("parses user-typed COP", () => {
    expect(parseCOP("$1.500")).toBe(1500);
    expect(parseCOP("12000")).toBe(12000);
    expect(parseCOP("")).toBeNull();
  });
  it("formats decimal quantities with comma", () => {
    expect(formatQty(2.5)).toBe("2,5");
    expect(formatQty(3)).toBe("3");
    expect(formatQty(1.25)).toBe("1,25");
  });
  it("pluralizes", () => {
    expect(plural(1, "deuda", "deudas")).toBe("1 deuda");
    expect(plural(3, "deuda", "deudas")).toBe("3 deudas");
  });
});

describe("business-day dates (America/Bogota, UTC-5)", () => {
  it("maps a local day to UTC instants", () => {
    expect(dayStart("2026-12-19").toISOString()).toBe("2026-12-19T05:00:00.000Z");
    expect(dayEnd("2026-12-19").toISOString()).toBe("2026-12-20T05:00:00.000Z");
    expect(atBogota("2026-12-19", "14:30").toISOString()).toBe("2026-12-19T19:30:00.000Z");
  });
  it("keys an instant by its Bogota calendar day", () => {
    expect(keyOf(new Date("2026-12-20T03:00:00Z"))).toBe("2026-12-19"); // 10 p.m. the day before
    expect(keyOf(new Date("2026-12-20T05:00:00Z"))).toBe("2026-12-20");
  });
  it("does calendar arithmetic", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
    expect(addMonths("2026-01-15", 1)).toBe("2026-02-01");
    expect(addMonths("2026-01-31", -1)).toBe("2025-12-01");
  });
  it("computes Monday-based weeks and whole months", () => {
    expect(periodRange("semana", "2026-12-19")).toEqual({ from: "2026-12-14", to: "2026-12-20" });
    expect(periodRange("mes", "2026-02-10")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
  });
});

describe("CSV export", () => {
  it("adds a BOM, quotes and neutralizes spreadsheet formulas", () => {
    const csv = toCsv(["a", "b"], [["=SUM(A1)", 'He said "hi", ok'], [null, 5]]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("'=SUM(A1)");
    expect(csv).toContain('"He said ""hi"", ok"');
    expect(csv).toContain(",5\r\n");
  });
});
