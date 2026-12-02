import { AppError } from "../../common/errors/app-error";

const EARTH_RADIUS_METERS = 6_371_000;

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

export interface GpsValidationInput {
  lat?: number;
  lng?: number;
  accuracyMeters?: number;
  requireLocation: boolean;
  geofenceLat: number | null;
  geofenceLng: number | null;
  geofenceRadiusMeters: number;
  maxGpsAccuracyMeters: number;
  previousPoint?: {
    lat: number;
    lng: number;
    at: Date;
  } | null;
}

export interface GpsValidationResult {
  lat: number | null;
  lng: number | null;
  accuracyMeters: number | null;
  distanceMeters: number | null;
  isSuspiciousGps: boolean;
  gpsFlagReason: string | null;
}

export function validateAttendanceGps(
  input: GpsValidationInput,
): GpsValidationResult {
  const hasCoords =
    typeof input.lat === "number" &&
    typeof input.lng === "number" &&
    Number.isFinite(input.lat) &&
    Number.isFinite(input.lng);

  if (!hasCoords) {
    if (input.requireLocation) {
      throw new AppError(
        "GPS location is required to clock in/out at this outlet.",
        400,
      );
    }
    return {
      lat: null,
      lng: null,
      accuracyMeters: null,
      distanceMeters: null,
      isSuspiciousGps: false,
      gpsFlagReason: null,
    };
  }

  const lat = input.lat!;
  const lng = input.lng!;
  const accuracy =
    typeof input.accuracyMeters === "number" &&
    Number.isFinite(input.accuracyMeters)
      ? input.accuracyMeters
      : null;

  if ((lat === 0 && lng === 0) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new AppError("Invalid GPS coordinates detected.", 400);
  }

  let isSuspiciousGps = false;
  const flagReasons: string[] = [];

  if (accuracy !== null && accuracy <= 0) {
    isSuspiciousGps = true;
    flagReasons.push("Zero GPS accuracy reported (possible mock location)");
  }

  if (accuracy !== null && accuracy > input.maxGpsAccuracyMeters) {
    if (input.requireLocation) {
      throw new AppError(
        `GPS accuracy is too low (${Math.round(accuracy)}m > max ${input.maxGpsAccuracyMeters}m). Enable high-accuracy GPS.`,
        400,
      );
    }
    isSuspiciousGps = true;
    flagReasons.push(`Low GPS accuracy (${Math.round(accuracy)}m)`);
  }

  let distanceMeters: number | null = null;
  if (input.geofenceLat !== null && input.geofenceLng !== null) {
    distanceMeters = haversineMeters(
      lat,
      lng,
      input.geofenceLat,
      input.geofenceLng,
    );

    if (input.requireLocation && distanceMeters > input.geofenceRadiusMeters) {
      throw new AppError(
        `You are ${distanceMeters}m away from the outlet (allowed radius: ${input.geofenceRadiusMeters}m).`,
        403,
      );
    }
  }

  if (input.previousPoint) {
    const elapsedHours = Math.max(
      (Date.now() - input.previousPoint.at.getTime()) / 3_600_000,
      1 / 3600,
    );
    const jumpMeters = haversineMeters(
      input.previousPoint.lat,
      input.previousPoint.lng,
      lat,
      lng,
    );
    const speedKmh = jumpMeters / 1000 / elapsedHours;
    if (jumpMeters > 2000 && speedKmh > 200) {
      isSuspiciousGps = true;
      flagReasons.push(
        `Impossible travel speed detected (${Math.round(speedKmh)} km/h)`,
      );
    }
  }

  return {
    lat,
    lng,
    accuracyMeters: accuracy,
    distanceMeters,
    isSuspiciousGps,
    gpsFlagReason: flagReasons.length ? flagReasons.join("; ") : null,
  };
}
