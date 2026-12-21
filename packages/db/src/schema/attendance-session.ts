import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { attendancePasskeys } from "./attendance-passkey";
import { attendanceShifts } from "./attendance-shift";
import { tenants } from "./tenant";
import { users } from "./user";

export const attendanceMethod = pgEnum("attendanceMethod", [
  "SELFIE",
  "BIOMETRIC",
  "SELFIE_BIOMETRIC",
  "MANUAL",
]);

export const attendanceSessionStatus = pgEnum("attendanceSessionStatus", [
  "CLOCKED_IN",
  "ON_BREAK",
  "COMPLETED",
  "LATE",
  "ABSENT",
]);

export const attendanceSessions = pgTable("attendance_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .references(() => tenants.id, { onDelete: "cascade" })
    .notNull(),
  userId: uuid("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  shiftId: uuid("shift_id").references(() => attendanceShifts.id, {
    onDelete: "set null",
  }),
  workDate: date("work_date").notNull(),
  clockInAt: timestamp("clock_in_at").defaultNow().notNull(),
  clockOutAt: timestamp("clock_out_at"),
  clockInMethod: attendanceMethod("clock_in_method").default("SELFIE").notNull(),
  clockOutMethod: attendanceMethod("clock_out_method"),
  clockInSelfieUrl: text("clock_in_selfie_url"),
  clockOutSelfieUrl: text("clock_out_selfie_url"),
  passkeyId: uuid("passkey_id").references(() => attendancePasskeys.id, {
    onDelete: "set null",
  }),
  clockInLat: doublePrecision("clock_in_lat"),
  clockInLng: doublePrecision("clock_in_lng"),
  clockInAccuracyMeters: doublePrecision("clock_in_accuracy_meters"),
  clockInDistanceMeters: doublePrecision("clock_in_distance_meters"),
  clockOutLat: doublePrecision("clock_out_lat"),
  clockOutLng: doublePrecision("clock_out_lng"),
  clockOutAccuracyMeters: doublePrecision("clock_out_accuracy_meters"),
  clockOutDistanceMeters: doublePrecision("clock_out_distance_meters"),
  isSuspiciousGps: boolean("is_suspicious_gps").default(false).notNull(),
  gpsFlagReason: text("gps_flag_reason"),
  status: attendanceSessionStatus("status").default("CLOCKED_IN").notNull(),
  lateMinutes: integer("late_minutes").default(0).notNull(),
  breakMinutes: integer("break_minutes").default(0).notNull(),
  workMinutes: integer("work_minutes").default(0).notNull(),
  overtimeMinutes: integer("overtime_minutes").default(0).notNull(),
  notes: text("notes"),
  adjustedBy: uuid("adjusted_by").references(() => users.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => [
  index("idx_attendance_sessions_tenant_date").on(t.tenantId, t.workDate),
  index("idx_attendance_sessions_user_id").on(t.userId),
]);

export const attendanceBreaks = pgTable("attendance_breaks", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionId: uuid("session_id")
    .references(() => attendanceSessions.id, { onDelete: "cascade" })
    .notNull(),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  endedAt: timestamp("ended_at"),
  durationMinutes: integer("duration_minutes").default(0).notNull(),
}, (t) => [
  index("idx_attendance_breaks_session_id").on(t.sessionId),
]);
