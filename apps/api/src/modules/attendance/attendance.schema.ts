import { z } from "zod";

export const updateSettingsSchema = z.object({
  requireSelfie: z.boolean().optional(),
  requireBiometric: z.boolean().optional(),
  allowBreak: z.boolean().optional(),
  maxBreakMinutes: z.number().int().min(0).max(480).optional(),
  lateGraceMinutes: z.number().int().min(0).max(180).optional(),
  requireLocation: z.boolean().optional(),
  geofenceLat: z.number().min(-90).max(90).nullable().optional(),
  geofenceLng: z.number().min(-180).max(180).nullable().optional(),
  geofenceRadiusMeters: z.number().int().min(10).max(10000).optional(),
  maxGpsAccuracyMeters: z.number().int().min(5).max(5000).optional(),
});

export const createShiftSchema = z.object({
  name: z.string().trim().min(1, "Shift name is required").max(80),
  startTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Start time must be in HH:mm format"),
  endTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "End time must be in HH:mm format"),
  graceMinutes: z.number().int().min(0).max(180).default(15),
  breakMinutes: z.number().int().min(0).max(240).default(60),
});

export const assignShiftSchema = z.object({
  userId: z.string().uuid("Valid userId is required"),
  shiftId: z.string().uuid("Valid shiftId is required"),
  dayOfWeek: z.number().int().min(0).max(6).nullable().optional(),
  effectiveDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

export const registerPasskeySchema = z.object({
  deviceName: z.string().trim().min(1, "Device name is required").max(100),
  challengeToken: z.string().min(1, "Challenge token is required"),
  credential: z.record(z.string(), z.unknown()),
});

export const clockActionSchema = z.object({
  shiftId: z.string().uuid().nullable().optional(),
  selfieUrl: z.string().min(1).optional(),
  challengeToken: z.string().min(1).optional(),
  biometricResponse: z.record(z.string(), z.unknown()).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  accuracyMeters: z.number().min(0).max(100000).optional(),
  notes: z.string().max(500).optional(),
});

export const listSessionsQuerySchema = z.object({
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  userId: z.string().uuid().optional(),
  status: z
    .enum(["CLOCKED_IN", "ON_BREAK", "COMPLETED", "LATE", "ABSENT"])
    .optional(),
  shiftId: z.string().uuid().optional(),
});

export const adjustSessionSchema = z.object({
  status: z
    .enum(["CLOCKED_IN", "ON_BREAK", "COMPLETED", "LATE", "ABSENT"])
    .optional(),
  clockOutAt: z.string().datetime().optional(),
  notes: z.string().max(500).nullable().optional(),
});

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
export type CreateShiftInput = z.infer<typeof createShiftSchema>;
export type AssignShiftInput = z.infer<typeof assignShiftSchema>;
export type RegisterPasskeyInput = z.infer<typeof registerPasskeySchema>;
export type ClockActionInput = z.infer<typeof clockActionSchema>;
export type ListSessionsQuery = z.infer<typeof listSessionsQuerySchema>;
export type AdjustSessionInput = z.infer<typeof adjustSessionSchema>;
