import { BadRequestException } from "@nestjs/common";
import { afterEach, describe, expect, it, jest } from "@jest/globals";
import {
  countLeaveDays,
  countWorkingDays,
  datesOverlap,
  validateLeaveDates,
} from "./leave-rules.js";

describe("countLeaveDays", () => {
  const date = (value: string) => new Date(`${value}T00:00:00.000Z`);

  it("counts a full working-day range", () => {
    expect(countLeaveDays(date("2026-03-02"), date("2026-03-06"), false, false)).toBe(5);
  });

  it("subtracts a half day at the start", () => {
    expect(countLeaveDays(date("2026-03-02"), date("2026-03-06"), true, false)).toBe(4.5);
  });

  it("subtracts a half day at the end", () => {
    expect(countLeaveDays(date("2026-03-02"), date("2026-03-06"), false, true)).toBe(4.5);
  });

  it("subtracts both half days", () => {
    expect(countLeaveDays(date("2026-03-02"), date("2026-03-06"), true, true)).toBe(4);
  });

  it("does not subtract a half day for a weekend date", () => {
    expect(countLeaveDays(date("2026-03-07"), date("2026-03-09"), true, false)).toBe(1);
  });

  it("does not subtract a half day for a weekend end date", () => {
    expect(countLeaveDays(date("2026-03-06"), date("2026-03-08"), false, true)).toBe(1);
  });

  it("subtracts both half days from a Friday-to-Monday range", () => {
    expect(countLeaveDays(date("2026-03-06"), date("2026-03-09"), true, true)).toBe(1);
  });

  it("counts one half day for a single working day", () => {
    expect(countLeaveDays(date("2026-03-06"), date("2026-03-06"), true, false)).toBe(0.5);
  });

  it("rejects both half-day flags for a single day", () => {
    expect(() => countLeaveDays(date("2026-03-06"), date("2026-03-06"), true, true))
      .toThrow(new BadRequestException("A single day can only be one half day"));
  });
});

describe("countWorkingDays", () => {
  const date = (value: string) => new Date(value);

  it("counts a single weekday and excludes Saturday", () => {
    expect(countWorkingDays(date("2026-03-06T00:00:00Z"), date("2026-03-06T00:00:00Z"))).toBe(1);
    expect(countWorkingDays(date("2026-03-07T00:00:00Z"), date("2026-03-07T00:00:00Z"))).toBe(0);
  });

  it("counts Friday to Monday as two days and a full week as five", () => {
    expect(countWorkingDays(date("2026-03-06T00:00:00Z"), date("2026-03-09T00:00:00Z"))).toBe(2);
    expect(countWorkingDays(date("2026-03-02T00:00:00Z"), date("2026-03-08T00:00:00Z"))).toBe(5);
  });

  it("returns the same count regardless of time of day", () => {
    expect(countWorkingDays(
      date("2026-03-06T00:00:00Z"),
      date("2026-03-09T00:00:00Z"),
    )).toBe(countWorkingDays(
      date("2026-03-06T23:59:59Z"),
      date("2026-03-09T01:23:45Z"),
    ));
  });
});

describe("validateLeaveDates", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  const date = (value: string) => new Date(`${value}T00:00:00.000Z`);

  it("rejects reversed and cross-year ranges", () => {
    jest.useFakeTimers({ now: new Date("2026-12-08T03:00:00Z") });
    expect(() => validateLeaveDates(date("2026-03-02"), date("2026-03-01")))
      .toThrow(BadRequestException);
    expect(() => validateLeaveDates(date("2026-12-31"), date("2027-01-01")))
      .toThrow(BadRequestException);
  });

  it("rejects a past year and a year two ahead", () => {
    jest.useFakeTimers({ now: new Date("2026-12-08T03:00:00Z") });
    expect(() => validateLeaveDates(date("2025-03-02"), date("2025-03-03")))
      .toThrow(BadRequestException);
    expect(() => validateLeaveDates(date("2028-03-02"), date("2028-03-03")))
      .toThrow(BadRequestException);
  });

  it("allows the current year and next year", () => {
    jest.useFakeTimers({ now: new Date("2026-12-08T03:00:00Z") });
    expect(() => validateLeaveDates(date("2026-12-08"), date("2026-12-09"))).not.toThrow();
    expect(() => validateLeaveDates(date("2027-01-01"), date("2027-01-02"))).not.toThrow();
  });
});

describe("datesOverlap", () => {
  const date = (value: string) => new Date(`${value}T00:00:00.000Z`);

  it.each([
    ["overlapping", "2026-03-02", "2026-03-05", "2026-03-04", "2026-03-08", true],
    ["touching on one inclusive day", "2026-03-02", "2026-03-05", "2026-03-05", "2026-03-08", true],
    ["fully contained", "2026-03-02", "2026-03-10", "2026-03-04", "2026-03-08", true],
    ["identical", "2026-03-02", "2026-03-08", "2026-03-02", "2026-03-08", true],
    ["one day apart", "2026-03-02", "2026-03-05", "2026-03-06", "2026-03-08", false],
  ])("detects %s ranges symmetrically", (_label, firstStart, firstEnd, secondStart, secondEnd, expected) => {
    const first = [date(firstStart), date(firstEnd)] as const;
    const second = [date(secondStart), date(secondEnd)] as const;
    expect(datesOverlap(...first, ...second)).toBe(expected);
    expect(datesOverlap(...second, ...first)).toBe(expected);
  });
});
