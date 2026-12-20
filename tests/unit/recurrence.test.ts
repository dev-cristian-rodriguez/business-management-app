import { describe, expect, it } from "vitest";
import { nextOccurrence } from "@/lib/dates";

describe("recurring dates", () => {
  it("weekly / biweekly", () => {
    expect(nextOccurrence("2026-12-28", "WEEKLY")).toBe("2027-01-04");
    expect(nextOccurrence("2026-12-28", "BIWEEKLY")).toBe("2027-01-11");
  });
  it("monthly keeps the anchor day, clamped to short months", () => {
    expect(nextOccurrence("2027-01-31", "MONTHLY", 31)).toBe("2027-02-28");
    expect(nextOccurrence("2027-02-28", "MONTHLY", 31)).toBe("2027-03-31");
    expect(nextOccurrence("2028-01-30", "MONTHLY", 30)).toBe("2028-02-29"); // leap year
    expect(nextOccurrence("2026-12-15", "MONTHLY")).toBe("2027-01-15");
  });
});
