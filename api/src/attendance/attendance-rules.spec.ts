import { describe, expect, it } from "@jest/globals";
import {
  findContainingLocation,
  haversineMeters,
  MAX_ACCURACY_M,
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
});
