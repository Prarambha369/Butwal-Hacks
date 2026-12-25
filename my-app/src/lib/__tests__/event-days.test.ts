import { describe, expect, it } from "vitest";
import { eventDaysInMonth } from "@/lib/event-days";

const days = (startDate: string, endDate: string | null, year: number, month: number) => [
  ...eventDaysInMonth([{ startDate, endDate }], year, month),
];

describe("eventDaysInMonth", () => {
  it("marks an event only in its own month and year", () => {
    const start = "2027-01-14T04:00:00+00:00";
    expect(days(start, null, 2027, 0)).toEqual([14]);
    expect(days(start, null, 2026, 11)).toEqual([]);
    expect(days(start, null, 2026, 0)).toEqual([]);
  });

  it("marks every day up to the end date", () => {
    expect(days("2027-01-14T04:00:00Z", "2027-01-16T11:00:00Z", 2027, 0)).toEqual([14, 15, 16]);
  });

  it("splits an event across a month end", () => {
    const start = "2026-12-30T04:00:00Z";
    const end = "2027-01-02T11:00:00Z";
    expect(days(start, end, 2026, 11)).toEqual([30, 31]);
    expect(days(start, end, 2027, 0)).toEqual([1, 2]);
  });

  it("counts days in Nepal time, not UTC", () => {
    // 18:30 UTC on 31 December is 00:15 on 1 January in Nepal.
    expect(days("2026-12-31T18:30:00Z", null, 2027, 0)).toEqual([1]);
    expect(days("2026-12-31T18:30:00Z", null, 2026, 11)).toEqual([]);
  });
});
