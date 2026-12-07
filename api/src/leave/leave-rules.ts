import { BadRequestException } from "@nestjs/common";

export const WORKING_DAYS: readonly number[] = [1, 2, 3, 4, 5];

export function countWorkingDays(startDate: Date, endDate: Date): number {
  let days = 0;
  for (
    let date = Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate());
    date <= Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate());
    date += 86_400_000
  ) {
    if (WORKING_DAYS.includes(new Date(date).getUTCDay())) days++;
  }
  return days;
}

export function countLeaveDays(
  startDate: Date,
  endDate: Date,
  startHalf: boolean,
  endHalf: boolean,
): number {
  const sameDay =
    startDate.getUTCFullYear() === endDate.getUTCFullYear() &&
    startDate.getUTCMonth() === endDate.getUTCMonth() &&
    startDate.getUTCDate() === endDate.getUTCDate();
  if (sameDay && startHalf && endHalf) {
    throw new BadRequestException("A single day can only be one half day");
  }

  let days = countWorkingDays(startDate, endDate);
  if (startHalf && WORKING_DAYS.includes(startDate.getUTCDay())) days -= 0.5;
  if (endHalf && WORKING_DAYS.includes(endDate.getUTCDay())) days -= 0.5;
  return days;
}

export function validateLeaveDates(startDate: Date, endDate: Date): void {
  const startDay = Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate());
  const endDay = Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate());
  if (startDay > endDay || startDate.getUTCFullYear() !== endDate.getUTCFullYear()) {
    throw new BadRequestException("Leave dates must be ordered within one calendar year");
  }

  const year = new Date().getUTCFullYear();
  if (![year, year + 1].includes(startDate.getUTCFullYear())) {
    throw new BadRequestException("Leave must be in the current or next year");
  }
}

export function datesOverlap(firstStart: Date, firstEnd: Date, secondStart: Date, secondEnd: Date): boolean {
  return firstStart <= secondEnd && secondStart <= firstEnd;
}
