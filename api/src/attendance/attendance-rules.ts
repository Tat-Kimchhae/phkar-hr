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
