export interface GpsReading {
  lat: number
  lng: number
  accuracyMeters: number
  timestamp: number
}

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return Math.round(6_371_000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

export function checkGpsQuality(
  reading: GpsReading,
  maxAccuracyMeters = 150,
): { ok: boolean; reason?: string } {
  if (
    (reading.lat === 0 && reading.lng === 0) ||
    Math.abs(reading.lat) > 90 ||
    Math.abs(reading.lng) > 180
  ) {
    return { ok: false, reason: "Invalid GPS coordinates." }
  }
  if (reading.accuracyMeters <= 0) {
    return {
      ok: false,
      reason: "Suspicious GPS reading (zero accuracy / mock location).",
    }
  }
  if (Date.now() - reading.timestamp > 60_000) {
    return { ok: false, reason: "Stale GPS reading. Please refresh location." }
  }
  if (reading.accuracyMeters > maxAccuracyMeters) {
    return {
      ok: false,
      reason: `GPS accuracy too low (${Math.round(reading.accuracyMeters)}m > ${maxAccuracyMeters}m).`,
    }
  }
  return { ok: true }
}

export function readCurrentGps(): Promise<GpsReading> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Geolocation is not supported on this device."))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyMeters: pos.coords.accuracy,
          timestamp: pos.timestamp || Date.now(),
        })
      },
      (err) => {
        reject(new Error(err.message || "Unable to access GPS location."))
      },
      {
        enableHighAccuracy: true,
        timeout: 10_000,
        maximumAge: 0,
      },
    )
  })
}
