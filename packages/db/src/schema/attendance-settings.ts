import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { tenants } from "./tenant";

export const attendanceSettings = pgTable("attendance_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .references(() => tenants.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  requireSelfie: boolean("require_selfie").default(true).notNull(),
  requireBiometric: boolean("require_biometric").default(false).notNull(),
  allowBreak: boolean("allow_break").default(true).notNull(),
  maxBreakMinutes: integer("max_break_minutes").default(60).notNull(),
  lateGraceMinutes: integer("late_grace_minutes").default(15).notNull(),
  requireLocation: boolean("require_location").default(false).notNull(),
  geofenceLat: doublePrecision("geofence_lat"),
  geofenceLng: doublePrecision("geofence_lng"),
  geofenceRadiusMeters: integer("geofence_radius_meters").default(100).notNull(),
  maxGpsAccuracyMeters: integer("max_gps_accuracy_meters").default(150).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
