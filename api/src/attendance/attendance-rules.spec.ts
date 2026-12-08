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

  it("calculates symmetric distances and matches a known Phnom Penh distance within one percent", () => {
    const monumentToNagaWorld = haversineMeters(11.5564, 104.9282, 11.5497, 104.935);
    const reverse = haversineMeters(11.5497, 104.935, 11.5564, 104.9282);

    expect(monumentToNagaWorld).toBeCloseTo(reverse, 10);
    expect(Math.abs(monumentToNagaWorld - 1053)).toBeLessThan(1053 * 0.01);
  });

  it("calculates distances across the antimeridian and for latitude-only changes", () => {
    expect(haversineMeters(0, 179.9995, 0, -179.9995)).toBeCloseTo(111.2, 0);
    expect(haversineMeters(0, 0, 0.001, 0)).toBeCloseTo(111.2, 0);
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

  it("returns null for no locations and includes points on a zero or exact radius", () => {
    expect(findContainingLocation(0, 0, [])).toBeNull();
    expect(findContainingLocation(0, 0, [
      { id: 1n, latitude: 0, longitude: 0, radiusM: 0 },
    ])?.id).toBe(1n);

    const radiusM = haversineMeters(0, 0, 0, 0.001);
    expect(findContainingLocation(0, 0.001, [
      { id: 2n, latitude: 0, longitude: 0, radiusM },
    ])?.id).toBe(2n);
  });

  it("keeps the first location when multiple containing locations are equally distant", () => {
    const locations = [
      { id: 1n, latitude: 0, longitude: -0.001, radiusM: 200 },
      { id: 2n, latitude: 0, longitude: 0.001, radiusM: 200 },
    ];
    expect(findContainingLocation(0, 0, locations)?.id).toBe(1n);
  });

  it("uses the Phnom Penh calendar date at the UTC boundary", () => {
    expect(workDateFor(new Date("2026-12-07T16:59:59Z")).toISOString())
      .toBe("2026-12-07T00:00:00.000Z");
    expect(workDateFor(new Date("2026-12-07T18:00:00Z")).toISOString())
      .toBe("2026-12-08T00:00:00.000Z");
  });

  it("handles Phnom Penh date rollover at year-end and at the end of February", () => {
    expect(workDateFor(new Date("2026-12-31T17:00:00Z")).toISOString())
      .toBe("2027-01-01T00:00:00.000Z");
    expect(workDateFor(new Date("2026-02-28T17:00:00Z")).toISOString())
      .toBe("2026-03-01T00:00:00.000Z");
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
