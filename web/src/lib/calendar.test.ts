import { describe, expect, it } from "vitest";
import { parseCalendarDate, shiftCalendarMonth } from "./calendar";

describe("calendar dates", () => {
  it("rejects invalid and noncanonical date strings", () => {
    for (const invalid of [
      "2025-02-29",
      "2024-02-30",
      "2026-13-01",
      "2026-2-01",
      "junk",
      "2026-01-00",
    ]) {
      expect(parseCalendarDate(invalid)).toBeNull();
    }
    expect(parseCalendarDate("2024-02-29")?.getDate()).toBe(29);
  });
  it("clamps January 31 to the last day of February", () => {
    const date = shiftCalendarMonth(new Date(2024, 0, 31), 1);
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([
      2024, 1, 29,
    ]);
  });
  it("moves backwards and crosses a year boundary without overflowing", () => {
    const date = shiftCalendarMonth(new Date(2025, 0, 31), -1);
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([
      2024, 11, 31,
    ]);
    expect(shiftCalendarMonth(new Date(2025, 2, 31), -1).getDate()).toBe(28);
  });
});
