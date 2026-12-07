import { describe, expect, it } from "@jest/globals";
import {
  findContainingLocation,
  haversineMeters,
  isWorkingDay,
  localMinutesOfDay,
  MAX_ACCURACY_M,
  resolveCheckInStatus,
  settingStartMinutes,
  workDateFor,
} from "./attendance-rules.js";

describe("attendance rules", () => {
  it("calculates zero and known short distances", () => {
    expect(haversineMeters(11.5564, 104.9282, 11.5564, 104.9282)).toBe(0);
    expect(haversineMeters(0, 0, 0, 0.001)).toBeCloseTo(111.2, 0);
    expect(MAX_ACCURACY_M).toBe(50);
  });

  it("returns the nearest containing location", () => {
    const locations = [
      { id: 1n, latitude: 0, longitude: 0, radiusM: 200 },
      { id: 2n, latitude: 0, longitude: 0.0005, radiusM: 200 },
    ];
    expect(findContainingLocation(0, 0, locations)?.id).toBe(1n);
    expect(findContainingLocation(0, 0.00045, locations)?.id).toBe(2n);
    expect(findContainingLocation(0, 0.01, locations)).toBeNull();
  });

  it("uses the Phnom Penh calendar date at the UTC boundary", () => {
    expect(workDateFor(new Date("2026-12-07T16:59:59Z")).toISOString())
      .toBe("2026-12-07T00:00:00.000Z");
    expect(workDateFor(new Date("2026-12-07T18:00:00Z")).toISOString())
      .toBe("2026-12-08T00:00:00.000Z");
  });

  it("calculates check-in status using Phnom Penh time and the grace boundary", () => {
    expect(localMinutesOfDay(new Date("2026-12-07T01:20:00Z"))).toBe(8 * 60 + 20);
    expect(resolveCheckInStatus(new Date("2026-12-07T01:15:00Z"), 480, 15)).toBe("PRESENT");
    expect(resolveCheckInStatus(new Date("2026-12-07T01:16:00Z"), 480, 15)).toBe("LATE");
    expect(resolveCheckInStatus(new Date("2026-12-07T00:00:00Z"), 480, 15)).toBe("PRESENT");
  });

  it("converts the configured work start time to minutes", () => {
    expect(settingStartMinutes(new Date("1970-01-01T08:00:00Z"))).toBe(480);
  });

  it("resolves working days and company holidays", () => {
    const workWeek = ["MON", "TUE", "WED", "THU", "FRI"];
    expect(isWorkingDay(new Date("2026-12-05T00:00:00Z"), workWeek, [])).toBe(false);
    expect(isWorkingDay(
      new Date("2026-12-07T00:00:00Z"),
      workWeek,
      [new Date("2026-12-07T00:00:00Z")],
    )).toBe(false);
    expect(isWorkingDay(new Date("2026-12-07T00:00:00Z"), workWeek, [])).toBe(true);
  });
});
