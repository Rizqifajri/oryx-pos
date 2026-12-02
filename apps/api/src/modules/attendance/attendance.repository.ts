import { Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, gte, isNull, lte, or } from "drizzle-orm";
import type { db as dbClient } from "@dio-sys-be/db";
import {
  attendanceBreaks,
  attendancePasskeys,
  attendanceSessions,
  attendanceSettings,
  attendanceShiftAssignments,
  attendanceShifts,
  users,
} from "@dio-sys-be/db/schema";
import { DRIZZLE } from "../../database/database.module";
import type {
  AdjustSessionInput,
  ListSessionsQuery,
  UpdateSettingsInput,
} from "./attendance.schema";

@Injectable()
export class AttendanceRepository {
  constructor(@Inject(DRIZZLE) private readonly db: typeof dbClient) {}

  async findUserSummary(userId: string) {
    const [row] = await this.db
      .select({ id: users.id, name: users.name, email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return row ?? null;
  }

  async findSettings(tenantId: string) {
    const [row] = await this.db
      .select()
      .from(attendanceSettings)
      .where(eq(attendanceSettings.tenantId, tenantId))
      .limit(1);
    return row ?? null;
  }

  async upsertSettings(tenantId: string, input: UpdateSettingsInput) {
    const existing = await this.findSettings(tenantId);
    if (!existing) {
      const [created] = await this.db
        .insert(attendanceSettings)
        .values({ tenantId, ...input })
        .returning();
      return created!;
    }
    const [updated] = await this.db
      .update(attendanceSettings)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(attendanceSettings.tenantId, tenantId))
      .returning();
    return updated!;
  }

  async listPasskeys(tenantId: string, userId: string) {
    return this.db
      .select({
        id: attendancePasskeys.id,
        tenantId: attendancePasskeys.tenantId,
        userId: attendancePasskeys.userId,
        credentialId: attendancePasskeys.credentialId,
        deviceName: attendancePasskeys.deviceName,
        transports: attendancePasskeys.transports,
        lastUsedAt: attendancePasskeys.lastUsedAt,
        createdAt: attendancePasskeys.createdAt,
      })
      .from(attendancePasskeys)
      .where(
        and(
          eq(attendancePasskeys.tenantId, tenantId),
          eq(attendancePasskeys.userId, userId),
        ),
      )
      .orderBy(desc(attendancePasskeys.createdAt));
  }

  async findPasskeyByCredentialId(credentialId: string) {
    const [row] = await this.db
      .select()
      .from(attendancePasskeys)
      .where(eq(attendancePasskeys.credentialId, credentialId))
      .limit(1);
    return row ?? null;
  }

  async findPasskeyById(id: string) {
    const [row] = await this.db
      .select()
      .from(attendancePasskeys)
      .where(eq(attendancePasskeys.id, id))
      .limit(1);
    return row ?? null;
  }

  async createPasskey(values: {
    tenantId: string;
    userId: string;
    credentialId: string;
    publicKey: string;
    counter: number;
    transports: string | null;
    deviceName: string;
  }) {
    const [created] = await this.db
      .insert(attendancePasskeys)
      .values(values)
      .returning({
        id: attendancePasskeys.id,
        tenantId: attendancePasskeys.tenantId,
        userId: attendancePasskeys.userId,
        credentialId: attendancePasskeys.credentialId,
        deviceName: attendancePasskeys.deviceName,
        lastUsedAt: attendancePasskeys.lastUsedAt,
        createdAt: attendancePasskeys.createdAt,
      });
    return created!;
  }

  async updatePasskeyCounter(id: string, counter: number) {
    await this.db
      .update(attendancePasskeys)
      .set({ counter, lastUsedAt: new Date() })
      .where(eq(attendancePasskeys.id, id));
  }

  async deletePasskey(id: string) {
    await this.db
      .delete(attendancePasskeys)
      .where(eq(attendancePasskeys.id, id));
  }

  async listShifts(tenantId: string) {
    return this.db
      .select()
      .from(attendanceShifts)
      .where(
        and(
          eq(attendanceShifts.tenantId, tenantId),
          eq(attendanceShifts.isActive, true),
        ),
      )
      .orderBy(attendanceShifts.startTime);
  }

  async findShiftById(tenantId: string, shiftId: string) {
    const [row] = await this.db
      .select()
      .from(attendanceShifts)
      .where(
        and(
          eq(attendanceShifts.id, shiftId),
          eq(attendanceShifts.tenantId, tenantId),
          eq(attendanceShifts.isActive, true),
        ),
      )
      .limit(1);
    return row ?? null;
  }

  async createShift(values: {
    tenantId: string;
    name: string;
    startTime: string;
    endTime: string;
    graceMinutes: number;
    breakMinutes: number;
  }) {
    const [created] = await this.db
      .insert(attendanceShifts)
      .values(values)
      .returning();
    return created!;
  }

  async deactivateShift(tenantId: string, shiftId: string) {
    const [updated] = await this.db
      .update(attendanceShifts)
      .set({ isActive: false, updatedAt: new Date() })
      .where(
        and(
          eq(attendanceShifts.id, shiftId),
          eq(attendanceShifts.tenantId, tenantId),
        ),
      )
      .returning();
    return updated ?? null;
  }

  async listShiftAssignments(tenantId: string, userId?: string) {
    return this.db
      .select({
        id: attendanceShiftAssignments.id,
        tenantId: attendanceShiftAssignments.tenantId,
        userId: attendanceShiftAssignments.userId,
        userName: users.name,
        userEmail: users.email,
        shiftId: attendanceShiftAssignments.shiftId,
        shiftName: attendanceShifts.name,
        startTime: attendanceShifts.startTime,
        endTime: attendanceShifts.endTime,
        graceMinutes: attendanceShifts.graceMinutes,
        breakMinutes: attendanceShifts.breakMinutes,
        dayOfWeek: attendanceShiftAssignments.dayOfWeek,
        effectiveDate: attendanceShiftAssignments.effectiveDate,
      })
      .from(attendanceShiftAssignments)
      .innerJoin(users, eq(attendanceShiftAssignments.userId, users.id))
      .innerJoin(
        attendanceShifts,
        eq(attendanceShiftAssignments.shiftId, attendanceShifts.id),
      )
      .where(
        and(
          eq(attendanceShiftAssignments.tenantId, tenantId),
          eq(attendanceShifts.isActive, true),
          userId ? eq(attendanceShiftAssignments.userId, userId) : undefined,
        ),
      );
  }

  async assignShift(values: {
    tenantId: string;
    userId: string;
    shiftId: string;
    dayOfWeek?: number | null;
    effectiveDate?: string | null;
  }) {
    const [created] = await this.db
      .insert(attendanceShiftAssignments)
      .values({
        tenantId: values.tenantId,
        userId: values.userId,
        shiftId: values.shiftId,
        dayOfWeek: values.dayOfWeek ?? null,
        effectiveDate: values.effectiveDate ?? null,
      })
      .returning();
    return created!;
  }

  async findUserShiftForDate(
    tenantId: string,
    userId: string,
    workDate: string,
    dayOfWeek: number,
  ) {
    const rows = await this.db
      .select({
        shift: attendanceShifts,
        effectiveDate: attendanceShiftAssignments.effectiveDate,
        dayOfWeek: attendanceShiftAssignments.dayOfWeek,
      })
      .from(attendanceShiftAssignments)
      .innerJoin(
        attendanceShifts,
        eq(attendanceShiftAssignments.shiftId, attendanceShifts.id),
      )
      .where(
        and(
          eq(attendanceShiftAssignments.tenantId, tenantId),
          eq(attendanceShiftAssignments.userId, userId),
          eq(attendanceShifts.isActive, true),
          or(
            eq(attendanceShiftAssignments.effectiveDate, workDate),
            eq(attendanceShiftAssignments.dayOfWeek, dayOfWeek),
            and(
              isNull(attendanceShiftAssignments.effectiveDate),
              isNull(attendanceShiftAssignments.dayOfWeek),
            ),
          ),
        ),
      )
      .orderBy(desc(attendanceShiftAssignments.createdAt));

    const exactDate = rows.find((r) => r.effectiveDate === workDate);
    if (exactDate) return exactDate.shift;
    const weekdayMatch = rows.find((r) => r.dayOfWeek === dayOfWeek);
    if (weekdayMatch) return weekdayMatch.shift;
    return rows[0]?.shift ?? null;
  }

  async findOpenSession(tenantId: string, userId: string) {
    const [row] = await this.db
      .select()
      .from(attendanceSessions)
      .where(
        and(
          eq(attendanceSessions.tenantId, tenantId),
          eq(attendanceSessions.userId, userId),
          isNull(attendanceSessions.clockOutAt),
        ),
      )
      .orderBy(desc(attendanceSessions.clockInAt))
      .limit(1);
    return row ?? null;
  }

  async findSessionById(tenantId: string, sessionId: string) {
    const [row] = await this.db
      .select()
      .from(attendanceSessions)
      .where(
        and(
          eq(attendanceSessions.id, sessionId),
          eq(attendanceSessions.tenantId, tenantId),
        ),
      )
      .limit(1);
    return row ?? null;
  }

  async createSession(values: typeof attendanceSessions.$inferInsert) {
    const [created] = await this.db
      .insert(attendanceSessions)
      .values(values)
      .returning();
    return created!;
  }

  async updateSession(
    sessionId: string,
    values: Partial<typeof attendanceSessions.$inferInsert>,
  ) {
    const [updated] = await this.db
      .update(attendanceSessions)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(attendanceSessions.id, sessionId))
      .returning();
    return updated!;
  }

  async findOpenBreak(sessionId: string) {
    const [row] = await this.db
      .select()
      .from(attendanceBreaks)
      .where(
        and(
          eq(attendanceBreaks.sessionId, sessionId),
          isNull(attendanceBreaks.endedAt),
        ),
      )
      .orderBy(desc(attendanceBreaks.startedAt))
      .limit(1);
    return row ?? null;
  }

  async createBreak(sessionId: string) {
    const [created] = await this.db
      .insert(attendanceBreaks)
      .values({ sessionId })
      .returning();
    return created!;
  }

  async closeBreak(breakId: string, endedAt: Date, durationMinutes: number) {
    const [updated] = await this.db
      .update(attendanceBreaks)
      .set({ endedAt, durationMinutes })
      .where(eq(attendanceBreaks.id, breakId))
      .returning();
    return updated!;
  }

  async listSessions(tenantId: string, query: ListSessionsQuery, forcedUserId?: string) {
    const targetUserId = forcedUserId ?? query.userId;
    return this.db
      .select({
        id: attendanceSessions.id,
        tenantId: attendanceSessions.tenantId,
        userId: attendanceSessions.userId,
        userName: users.name,
        userEmail: users.email,
        userAvatarUrl: users.avatarUrl,
        shiftId: attendanceSessions.shiftId,
        shiftName: attendanceShifts.name,
        workDate: attendanceSessions.workDate,
        clockInAt: attendanceSessions.clockInAt,
        clockOutAt: attendanceSessions.clockOutAt,
        clockInMethod: attendanceSessions.clockInMethod,
        clockOutMethod: attendanceSessions.clockOutMethod,
        clockInSelfieUrl: attendanceSessions.clockInSelfieUrl,
        clockOutSelfieUrl: attendanceSessions.clockOutSelfieUrl,
        clockInLat: attendanceSessions.clockInLat,
        clockInLng: attendanceSessions.clockInLng,
        clockInAccuracyMeters: attendanceSessions.clockInAccuracyMeters,
        clockInDistanceMeters: attendanceSessions.clockInDistanceMeters,
        clockOutLat: attendanceSessions.clockOutLat,
        clockOutLng: attendanceSessions.clockOutLng,
        clockOutAccuracyMeters: attendanceSessions.clockOutAccuracyMeters,
        clockOutDistanceMeters: attendanceSessions.clockOutDistanceMeters,
        isSuspiciousGps: attendanceSessions.isSuspiciousGps,
        gpsFlagReason: attendanceSessions.gpsFlagReason,
        status: attendanceSessions.status,
        lateMinutes: attendanceSessions.lateMinutes,
        breakMinutes: attendanceSessions.breakMinutes,
        workMinutes: attendanceSessions.workMinutes,
        overtimeMinutes: attendanceSessions.overtimeMinutes,
        notes: attendanceSessions.notes,
        createdAt: attendanceSessions.createdAt,
      })
      .from(attendanceSessions)
      .innerJoin(users, eq(attendanceSessions.userId, users.id))
      .leftJoin(
        attendanceShifts,
        eq(attendanceSessions.shiftId, attendanceShifts.id),
      )
      .where(
        and(
          eq(attendanceSessions.tenantId, tenantId),
          targetUserId ? eq(attendanceSessions.userId, targetUserId) : undefined,
          query.dateFrom
            ? gte(attendanceSessions.workDate, query.dateFrom)
            : undefined,
          query.dateTo
            ? lte(attendanceSessions.workDate, query.dateTo)
            : undefined,
          query.status ? eq(attendanceSessions.status, query.status) : undefined,
          query.shiftId
            ? eq(attendanceSessions.shiftId, query.shiftId)
            : undefined,
        ),
      )
      .orderBy(desc(attendanceSessions.clockInAt));
  }

  async adjustSession(
    tenantId: string,
    sessionId: string,
    adjustedBy: string,
    input: AdjustSessionInput,
  ) {
    const [updated] = await this.db
      .update(attendanceSessions)
      .set({
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.clockOutAt !== undefined
          ? { clockOutAt: new Date(input.clockOutAt) }
          : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        adjustedBy,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(attendanceSessions.id, sessionId),
          eq(attendanceSessions.tenantId, tenantId),
        ),
      )
      .returning();
    return updated ?? null;
  }
}
