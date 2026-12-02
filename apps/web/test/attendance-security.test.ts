import { describe, expect, it } from "vitest"
import { PERMISSIONS } from "@/constants/permissions"
import {
  haversineMeters as apiHaversineMeters,
  validateAttendanceGps,
} from "../../api/src/modules/attendance/attendance.geo"
import {
  adjustSessionSchema,
  clockActionSchema,
  createShiftSchema,
  updateSettingsSchema,
} from "../../api/src/modules/attendance/attendance.schema"

describe("attendance backend anti-fake GPS & geofence security", () => {
  const outlet = { lat: -6.2, lng: 106.816666 }

  it("blocks missing GPS when requireLocation is true", () => {
    expect(() =>
      validateAttendanceGps({
        requireLocation: true,
        geofenceLat: outlet.lat,
        geofenceLng: outlet.lng,
        geofenceRadiusMeters: 100,
        maxGpsAccuracyMeters: 150,
      }),
    ).toThrow(/GPS location is required/i)
  })

  it("blocks punches outside outlet geofence radius", () => {
    expect(() =>
      validateAttendanceGps({
        lat: -6.205,
        lng: 106.816666,
        accuracyMeters: 15,
        requireLocation: true,
        geofenceLat: outlet.lat,
        geofenceLng: outlet.lng,
        geofenceRadiusMeters: 100,
        maxGpsAccuracyMeters: 150,
      }),
    ).toThrow(/away from the outlet/i)
  })

  it("blocks low accuracy GPS when requireLocation is true", () => {
    expect(() =>
      validateAttendanceGps({
        lat: outlet.lat,
        lng: outlet.lng,
        accuracyMeters: 500,
        requireLocation: true,
        geofenceLat: outlet.lat,
        geofenceLng: outlet.lng,
        geofenceRadiusMeters: 100,
        maxGpsAccuracyMeters: 150,
      }),
    ).toThrow(/accuracy is too low/i)
  })

  it("flags zero-accuracy mock GPS and impossible travel speed", () => {
    const res = validateAttendanceGps({
      lat: -6.9175, // ~100km away in Bandung
      lng: 107.6191,
      accuracyMeters: 0,
      requireLocation: false,
      geofenceLat: outlet.lat,
      geofenceLng: outlet.lng,
      geofenceRadiusMeters: 100,
      maxGpsAccuracyMeters: 150,
      previousPoint: {
        lat: outlet.lat,
        lng: outlet.lng,
        at: new Date(Date.now() - 60_000), // 1 minute ago
      },
    })

    expect(res.isSuspiciousGps).toBe(true)
    expect(res.gpsFlagReason).toContain("Zero GPS accuracy")
    expect(res.gpsFlagReason).toContain("Impossible travel speed")
  })

  it("allows valid in-radius GPS reading", () => {
    const res = validateAttendanceGps({
      lat: outlet.lat + 0.0002,
      lng: outlet.lng,
      accuracyMeters: 12,
      requireLocation: true,
      geofenceLat: outlet.lat,
      geofenceLng: outlet.lng,
      geofenceRadiusMeters: 100,
      maxGpsAccuracyMeters: 150,
    })

    expect(res.isSuspiciousGps).toBe(false)
    expect(res.distanceMeters).toBeLessThanOrEqual(100)
    expect(apiHaversineMeters(outlet.lat, outlet.lng, outlet.lat, outlet.lng)).toBe(0)
  })
})

describe("attendance Zod schemas & RBAC permissions", () => {
  it("validates shift creation and rejects invalid time formats", () => {
    expect(
      createShiftSchema.safeParse({
        name: "Morning Shift",
        startTime: "08:00",
        endTime: "16:00",
      }).success,
    ).toBe(true)

    expect(
      createShiftSchema.safeParse({
        name: "Bad Shift",
        startTime: "8am",
        endTime: "16:00",
      }).success,
    ).toBe(false)
  })

  it("validates settings bounds and clock action payloads", () => {
    expect(
      updateSettingsSchema.safeParse({
        requireSelfie: true,
        requireBiometric: true,
        geofenceRadiusMeters: 100,
        maxGpsAccuracyMeters: 150,
      }).success,
    ).toBe(true)

    expect(
      updateSettingsSchema.safeParse({
        geofenceRadiusMeters: 2, // below min 10m
      }).success,
    ).toBe(false)

    expect(
      clockActionSchema.safeParse({
        lat: -6.2,
        lng: 106.8,
        accuracyMeters: 15,
      }).success,
    ).toBe(true)

    expect(
      adjustSessionSchema.safeParse({
        status: "COMPLETED",
        notes: "Approved by manager",
      }).success,
    ).toBe(true)
  })

  it("exposes all required attendance & shift RBAC permissions", () => {
    expect(PERMISSIONS.ATTENDANCE_CLOCK).toBe("attendance:clock")
    expect(PERMISSIONS.ATTENDANCE_LIST).toBe("attendance:list")
    expect(PERMISSIONS.ATTENDANCE_MANAGE).toBe("attendance:manage")
    expect(PERMISSIONS.SHIFT_LIST).toBe("shift:list")
    expect(PERMISSIONS.SHIFT_MANAGE).toBe("shift:manage")
  })
})
