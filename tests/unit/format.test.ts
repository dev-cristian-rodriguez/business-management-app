import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv";
import { addDays, addMonths, atBusinessTime, dayEnd, dayStart, keyOf, periodRange } from "@/lib/dates";
import { formatCOP, formatQty, parseCOP } from "@/lib/format";

describe("money & quantity formatting", () => {
  it("formats COP with dot thousands (es, pt) and no decimals; Spanish is the default", () => {
    expect(formatCOP(201000)).toBe("$201.000");
    expect(formatCOP(201000, "es")).toBe("$201.000");
    expect(formatCOP(0, "es")).toBe("$0");
    expect(formatCOP(-25000, "es")).toBe("-$25.000");
    expect(formatCOP(1234567, "pt")).toBe("$1.234.567");
  });
  it("formats COP with comma thousands in English", () => {
    expect(formatCOP(201000, "en")).toBe("$201,000");
    expect(formatCOP(-25000, "en")).toBe("-$25,000");
  });
  it("parses user-typed COP", () => {
    expect(parseCOP("$1.500")).toBe(1500);
    expect(parseCOP("12000")).toBe(12000);
    expect(parseCOP("")).toBeNull();
  });
  it("formats decimal quantities with comma (es, pt); Spanish is the default", () => {
    expect(formatQty(2.5)).toBe("2,5");
    expect(formatQty(2.5, "es")).toBe("2,5");
    expect(formatQty(3, "es")).toBe("3");
    expect(formatQty(1.25, "pt")).toBe("1,25");
  });
  it("formats decimal quantities with a point in English", () => {
    expect(formatQty(2.5, "en")).toBe("2.5");
    expect(formatQty(1234.5, "en")).toBe("1,234.5");
  });
});

describe("business-day dates (America/Bogota, UTC-5)", () => {
  it("maps a local day to UTC instants", () => {
    expect(dayStart("2026-12-19").toISOString()).toBe("2026-12-19T05:00:00.000Z");
    expect(dayEnd("2026-12-19").toISOString()).toBe("2026-12-20T05:00:00.000Z");
    expect(atBusinessTime("2026-12-19", "14:30").toISOString()).toBe("2026-12-19T19:30:00.000Z");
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
    expect(periodRange("week", "2026-12-19")).toEqual({ from: "2026-12-14", to: "2026-12-20" });
    expect(periodRange("month", "2026-02-10")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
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
