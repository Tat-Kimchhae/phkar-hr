import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "@jest/globals";
import { countLeaveDays } from "./leave-rules.js";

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

  it("counts one half day for a single working day", () => {
    expect(countLeaveDays(date("2026-03-06"), date("2026-03-06"), true, false)).toBe(0.5);
  });

  it("rejects both half-day flags for a single day", () => {
    expect(() => countLeaveDays(date("2026-03-06"), date("2026-03-06"), true, true))
      .toThrow(new BadRequestException("A single day can only be one half day"));
  });
});
