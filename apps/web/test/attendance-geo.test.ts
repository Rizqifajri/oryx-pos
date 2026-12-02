import { describe, expect, it } from "vitest"
import { checkGpsQuality, haversineMeters } from "@/features/attendance/lib/geo"

describe("attendance anti-fake GPS & radius helpers", () => {
  it("computes haversine distance in meters", () => {
    expect(haversineMeters(-6.2, 106.8, -6.2, 106.8)).toBe(0)
    const dist = haversineMeters(-6.2, 106.8, -6.201, 106.8)
    expect(dist).toBeGreaterThan(100)
    expect(dist).toBeLessThan(120)
  })

  it("rejects null-island (0,0) and out-of-range coordinates", () => {
    expect(
      checkGpsQuality({
        lat: 0,
        lng: 0,
        accuracyMeters: 10,
        timestamp: Date.now(),
      }).ok,
    ).toBe(false)

    expect(
      checkGpsQuality({
        lat: 95,
        lng: 106.8,
        accuracyMeters: 10,
        timestamp: Date.now(),
      }).ok,
    ).toBe(false)

    expect(
      checkGpsQuality({
        lat: -6.2,
        lng: 190,
        accuracyMeters: 10,
        timestamp: Date.now(),
      }).ok,
    ).toBe(false)
  })

  it("flags zero-accuracy mock locations, low-accuracy readings, and stale timestamps", () => {
    expect(
      checkGpsQuality({
        lat: -6.2,
        lng: 106.8,
        accuracyMeters: 0,
        timestamp: Date.now(),
      }).ok,
    ).toBe(false)

    expect(
      checkGpsQuality(
        {
          lat: -6.2,
          lng: 106.8,
          accuracyMeters: 220,
          timestamp: Date.now(),
        },
        150,
      ).ok,
    ).toBe(false)

    expect(
      checkGpsQuality({
        lat: -6.2,
        lng: 106.8,
        accuracyMeters: 20,
        timestamp: Date.now() - 120_000,
      }).ok,
    ).toBe(false)

    expect(
      checkGpsQuality({
        lat: -6.2,
        lng: 106.8,
        accuracyMeters: 18,
        timestamp: Date.now(),
      }).ok,
    ).toBe(true)
  })
})
