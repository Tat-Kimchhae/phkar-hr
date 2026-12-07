export const MAX_ACCURACY_M = 50;

const EARTH_RADIUS_M = 6_371_000;
const PHNOM_PENH_OFFSET_MS = 7 * 60 * 60 * 1000;

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRadians = (degrees: number) => degrees * Math.PI / 180;
  const latitudeDelta = toRadians(lat2 - lat1);
  const longitudeDelta = toRadians(lng2 - lng1);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(haversine));
}

export function workDateFor(now: Date): Date {
  const localDate = new Date(now.getTime() + PHNOM_PENH_OFFSET_MS);
  return new Date(Date.UTC(
    localDate.getUTCFullYear(),
    localDate.getUTCMonth(),
    localDate.getUTCDate(),
  ));
}

export function localMinutesOfDay(date: Date): number {
  const localTime = new Date(date.getTime() + PHNOM_PENH_OFFSET_MS);
  return localTime.getUTCHours() * 60 + localTime.getUTCMinutes();
}

export function settingStartMinutes(workStartTime: Date): number {
  return workStartTime.getUTCHours() * 60 + workStartTime.getUTCMinutes();
}

export function resolveCheckInStatus(
  checkIn: Date,
  startMinutes: number,
  graceMinutes: number,
): "PRESENT" | "LATE" {
  return localMinutesOfDay(checkIn) > startMinutes + graceMinutes ? "LATE" : "PRESENT";
}

export function isWorkingDay(
  workDate: Date,
  workWeek: string[],
  holidayDates: Date[],
): boolean {
  const dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const dayName = dayNames[workDate.getUTCDay()];
  if (!workWeek.includes(dayName)) return false;
  const date = workDate.toISOString().slice(0, 10);
  return !holidayDates.some((holidayDate) => holidayDate.toISOString().slice(0, 10) === date);
}

export function findContainingLocation(
  lat: number,
  lng: number,
  locations: { id: bigint; latitude: number; longitude: number; radiusM: number }[],
) {
  let nearest: (typeof locations)[number] | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const location of locations) {
    const distance = haversineMeters(lat, lng, location.latitude, location.longitude);
    if (distance <= location.radiusM && distance < nearestDistance) {
      nearest = location;
      nearestDistance = distance;
    }
  }
  return nearest;
}
