import { Injectable } from "@nestjs/common";
import { env } from "@dio-sys-be/env/server";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransport,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { jwtVerify, SignJWT } from "jose";
import { AppError } from "../../common/errors/app-error";
import { toImageKey } from "../../common/lib/r2";
import type { UserContext } from "../../common/types/user-context";
import { validateAttendanceGps } from "./attendance.geo";
import { AttendanceRepository } from "./attendance.repository";
import type {
  AdjustSessionInput,
  AssignShiftInput,
  ClockActionInput,
  CreateShiftInput,
  ListSessionsQuery,
  RegisterPasskeyInput,
  UpdateSettingsInput,
} from "./attendance.schema";

const DEFAULT_SETTINGS = {
  requireSelfie: true,
  requireBiometric: false,
  allowBreak: true,
  maxBreakMinutes: 60,
  lateGraceMinutes: 15,
  requireLocation: false,
  geofenceLat: null as number | null,
  geofenceLng: null as number | null,
  geofenceRadiusMeters: 100,
  maxGpsAccuracyMeters: 150,
};

function parseRpFromOrigin(originHeader?: string): {
  rpID: string;
  origin: string;
} {
  const fallbackOrigin = env.CORS_ORIGIN || "http://localhost:3001";
  const rawOrigin = originHeader || fallbackOrigin;
  try {
    const url = new URL(rawOrigin);
    return { rpID: url.hostname, origin: url.origin };
  } catch {
    return { rpID: "localhost", origin: "http://localhost:3001" };
  }
}

function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

@Injectable()
export class AttendanceService {
  private readonly challengeSecret = new TextEncoder().encode(env.JWT_SECRET);

  constructor(private readonly repo: AttendanceRepository) {}

  private requireTenant(ctx: UserContext): string {
    if (!ctx.tenantId) {
      throw new AppError("Attendance requires a tenant context", 400);
    }
    return ctx.tenantId;
  }

  private async signChallengeToken(payload: {
    challenge: string;
    userId: string;
    purpose: "register" | "auth";
  }): Promise<string> {
    return new SignJWT(payload)
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("5m")
      .sign(this.challengeSecret);
  }

  private async verifyChallengeToken(
    token: string,
    expectedUserId: string,
    expectedPurpose: "register" | "auth",
  ): Promise<string> {
    try {
      const { payload } = await jwtVerify(token, this.challengeSecret);
      if (
        payload.userId !== expectedUserId ||
        payload.purpose !== expectedPurpose ||
        typeof payload.challenge !== "string"
      ) {
        throw new AppError("Invalid biometric challenge", 400);
      }
      return payload.challenge;
    } catch {
      throw new AppError(
        "Biometric challenge expired or invalid. Please try again.",
        400,
      );
    }
  }

  async getSettings(ctx: UserContext) {
    const tenantId = this.requireTenant(ctx);
    const existing = await this.repo.findSettings(tenantId);
    return existing ?? { tenantId, ...DEFAULT_SETTINGS };
  }

  async updateSettings(ctx: UserContext, input: UpdateSettingsInput) {
    const tenantId = this.requireTenant(ctx);
    return this.repo.upsertSettings(tenantId, input);
  }

  async getPasskeysOverview(
    ctx: UserContext,
    originHeader?: string,
    mode?: string,
  ) {
    const tenantId = this.requireTenant(ctx);
    const passkeys = await this.repo.listPasskeys(tenantId, ctx.userId);
    const { rpID } = parseRpFromOrigin(originHeader);

    if (mode === "register-options") {
      const user = await this.repo.findUserSummary(ctx.userId);
      const userName = user?.email ?? ctx.userId;
      const userDisplayName = user?.name ?? userName;
      const options = await generateRegistrationOptions({
        rpName: "Oryx POS",
        rpID,
        userName,
        userDisplayName,
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
          residentKey: "preferred",
        },
        excludeCredentials: passkeys.map((pk) => ({
          id: pk.credentialId,
        })),
      });
      const challengeToken = await this.signChallengeToken({
        challenge: options.challenge,
        userId: ctx.userId,
        purpose: "register",
      });
      return { passkeys, options, challengeToken };
    }

    if (mode === "auth-options") {
      const options = await generateAuthenticationOptions({
        rpID,
        userVerification: "required",
        allowCredentials: passkeys.map((pk) => ({
          id: pk.credentialId,
        })),
      });
      const challengeToken = await this.signChallengeToken({
        challenge: options.challenge,
        userId: ctx.userId,
        purpose: "auth",
      });
      return { passkeys, options, challengeToken };
    }

    return { passkeys };
  }

  async registerPasskey(
    ctx: UserContext,
    input: RegisterPasskeyInput,
    originHeader?: string,
  ) {
    const tenantId = this.requireTenant(ctx);
    const expectedChallenge = await this.verifyChallengeToken(
      input.challengeToken,
      ctx.userId,
      "register",
    );
    const { rpID, origin } = parseRpFromOrigin(originHeader);

    const verification = await verifyRegistrationResponse({
      response: input.credential as unknown as RegistrationResponseJSON,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    });

    if (!verification.verified || !verification.registrationInfo) {
      throw new AppError("Biometric device registration failed", 400);
    }

    const { credential } = verification.registrationInfo;
    const publicKeyBase64 = Buffer.from(credential.publicKey).toString(
      "base64url",
    );

    return this.repo.createPasskey({
      tenantId,
      userId: ctx.userId,
      credentialId: credential.id,
      publicKey: publicKeyBase64,
      counter: credential.counter,
      transports: credential.transports
        ? JSON.stringify(credential.transports)
        : null,
      deviceName: input.deviceName,
    });
  }

  async deletePasskey(ctx: UserContext, passkeyId: string) {
    const tenantId = this.requireTenant(ctx);
    const existing = await this.repo.findPasskeyById(passkeyId);
    if (!existing || existing.tenantId !== tenantId) {
      throw new AppError("Passkey not found", 404);
    }
    const canManage = ctx.permissions.includes("attendance:manage");
    if (existing.userId !== ctx.userId && !canManage) {
      throw new AppError("Cannot remove another user's passkey", 403);
    }
    await this.repo.deletePasskey(passkeyId);
  }

  private async verifyBiometricIfProvided(
    ctx: UserContext,
    input: ClockActionInput,
    requireBiometric: boolean,
    originHeader?: string,
  ): Promise<string | null> {
    if (!input.biometricResponse || !input.challengeToken) {
      if (requireBiometric) {
        throw new AppError(
          "Biometric verification (Fingerprint / Face ID) is required by outlet settings.",
          400,
        );
      }
      return null;
    }

    const expectedChallenge = await this.verifyChallengeToken(
      input.challengeToken,
      ctx.userId,
      "auth",
    );
    const authResp =
      input.biometricResponse as unknown as AuthenticationResponseJSON;
    const passkey = await this.repo.findPasskeyByCredentialId(authResp.id);
    if (!passkey || passkey.userId !== ctx.userId) {
      throw new AppError("Biometric credential not registered to your account", 403);
    }

    const { rpID, origin } = parseRpFromOrigin(originHeader);
    const verification = await verifyAuthenticationResponse({
      response: authResp,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
      credential: {
        id: passkey.credentialId,
        publicKey: new Uint8Array(Buffer.from(passkey.publicKey, "base64url")),
        counter: passkey.counter,
        transports: passkey.transports
          ? (JSON.parse(passkey.transports) as AuthenticatorTransport[])
          : undefined,
      },
    });

    if (!verification.verified) {
      throw new AppError("Biometric verification failed", 401);
    }

    await this.repo.updatePasskeyCounter(
      passkey.id,
      verification.authenticationInfo.newCounter,
    );
    return passkey.id;
  }

  async listShifts(ctx: UserContext) {
    const tenantId = this.requireTenant(ctx);
    const canListAll = ctx.permissions.includes("shift:list");
    const [shifts, assignments] = await Promise.all([
      this.repo.listShifts(tenantId),
      this.repo.listShiftAssignments(
        tenantId,
        canListAll ? undefined : ctx.userId,
      ),
    ]);
    return { shifts, assignments };
  }

  async createShift(ctx: UserContext, input: CreateShiftInput) {
    const tenantId = this.requireTenant(ctx);
    return this.repo.createShift({
      tenantId,
      name: input.name,
      startTime: input.startTime,
      endTime: input.endTime,
      graceMinutes: input.graceMinutes,
      breakMinutes: input.breakMinutes,
    });
  }

  async assignShift(ctx: UserContext, input: AssignShiftInput) {
    const tenantId = this.requireTenant(ctx);
    const [shift, user] = await Promise.all([
      this.repo.findShiftById(tenantId, input.shiftId),
      this.repo.findUserSummary(input.userId),
    ]);
    if (!shift) {
      throw new AppError("Shift not found in this outlet", 404);
    }
    if (!user) {
      throw new AppError("Staff user not found", 404);
    }
    return this.repo.assignShift({
      tenantId,
      userId: input.userId,
      shiftId: input.shiftId,
      dayOfWeek: input.dayOfWeek ?? null,
      effectiveDate: input.effectiveDate ?? null,
    });
  }

  async deleteShift(ctx: UserContext, shiftId: string) {
    const tenantId = this.requireTenant(ctx);
    const deactivated = await this.repo.deactivateShift(tenantId, shiftId);
    if (!deactivated) {
      throw new AppError("Shift not found", 404);
    }
    return deactivated;
  }

  async clockIn(
    ctx: UserContext,
    input: ClockActionInput,
    originHeader?: string,
  ) {
    const tenantId = this.requireTenant(ctx);
    const existingOpen = await this.repo.findOpenSession(tenantId, ctx.userId);
    if (existingOpen) {
      throw new AppError("You are already clocked in", 409);
    }

    const settings = await this.getSettings(ctx);
    const selfieKey = toImageKey(input.selfieUrl) ?? null;
    if (settings.requireSelfie && !selfieKey) {
      throw new AppError("Selfie photo is required to clock in", 400);
    }

    const passkeyId = await this.verifyBiometricIfProvided(
      ctx,
      input,
      settings.requireBiometric,
      originHeader,
    );

    const gps = validateAttendanceGps({
      lat: input.lat,
      lng: input.lng,
      accuracyMeters: input.accuracyMeters,
      requireLocation: settings.requireLocation,
      geofenceLat: settings.geofenceLat,
      geofenceLng: settings.geofenceLng,
      geofenceRadiusMeters: settings.geofenceRadiusMeters,
      maxGpsAccuracyMeters: settings.maxGpsAccuracyMeters,
    });

    const now = new Date();
    const workDate = now.toISOString().slice(0, 10);
    const dayOfWeek = now.getDay();
    const shifts = input.shiftId ? await this.repo.listShifts(tenantId) : [];
    const chosenShift = input.shiftId
      ? (shifts.find((s) => s.id === input.shiftId) ?? null)
      : null;
    const assignedShift =
      chosenShift ??
      (await this.repo.findUserShiftForDate(
        tenantId,
        ctx.userId,
        workDate,
        dayOfWeek,
      ));

    let lateMinutes = 0;
    let status: "CLOCKED_IN" | "LATE" = "CLOCKED_IN";
    if (assignedShift) {
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      const shiftStartMinutes = parseTimeToMinutes(assignedShift.startTime);
      const grace = assignedShift.graceMinutes ?? settings.lateGraceMinutes;
      if (nowMinutes > shiftStartMinutes + grace) {
        lateMinutes = nowMinutes - shiftStartMinutes;
        status = "LATE";
      }
    }

    const clockInMethod =
      selfieKey && passkeyId
        ? "SELFIE_BIOMETRIC"
        : passkeyId
          ? "BIOMETRIC"
          : "SELFIE";

    return this.repo.createSession({
      tenantId,
      userId: ctx.userId,
      shiftId: assignedShift?.id ?? null,
      workDate,
      clockInAt: now,
      clockInMethod,
      clockInSelfieUrl: selfieKey,
      passkeyId,
      clockInLat: gps.lat,
      clockInLng: gps.lng,
      clockInAccuracyMeters: gps.accuracyMeters,
      clockInDistanceMeters: gps.distanceMeters,
      isSuspiciousGps: gps.isSuspiciousGps,
      gpsFlagReason: gps.gpsFlagReason,
      status,
      lateMinutes,
      notes: input.notes ?? null,
    });
  }

  async breakStart(ctx: UserContext) {
    const tenantId = this.requireTenant(ctx);
    const settings = await this.getSettings(ctx);
    if (!settings.allowBreak) {
      throw new AppError("Breaks are disabled in outlet attendance settings", 400);
    }

    const session = await this.repo.findOpenSession(tenantId, ctx.userId);
    if (!session) {
      throw new AppError("No active clock-in session found", 400);
    }
    if (session.status === "ON_BREAK") {
      throw new AppError("Break has already started", 409);
    }

    const openBreak = await this.repo.findOpenBreak(session.id);
    if (openBreak) {
      throw new AppError("An open break already exists", 409);
    }

    const breakRecord = await this.repo.createBreak(session.id);
    const updatedSession = await this.repo.updateSession(session.id, {
      status: "ON_BREAK",
    });
    return { session: updatedSession, activeBreak: breakRecord };
  }

  async breakEnd(ctx: UserContext) {
    const tenantId = this.requireTenant(ctx);
    const session = await this.repo.findOpenSession(tenantId, ctx.userId);
    if (!session) {
      throw new AppError("No active clock-in session found", 400);
    }

    const openBreak = await this.repo.findOpenBreak(session.id);
    if (!openBreak) {
      throw new AppError("No active break to end", 400);
    }

    const now = new Date();
    const durationMinutes = Math.max(
      1,
      Math.round((now.getTime() - openBreak.startedAt.getTime()) / 60_000),
    );
    await this.repo.closeBreak(openBreak.id, now, durationMinutes);

    const totalBreakMinutes = session.breakMinutes + durationMinutes;
    const restoredStatus = session.lateMinutes > 0 ? "LATE" : "CLOCKED_IN";
    const updatedSession = await this.repo.updateSession(session.id, {
      breakMinutes: totalBreakMinutes,
      status: restoredStatus,
    });
    return { session: updatedSession, durationMinutes };
  }

  async clockOut(
    ctx: UserContext,
    input: ClockActionInput,
    originHeader?: string,
  ) {
    const tenantId = this.requireTenant(ctx);
    const session = await this.repo.findOpenSession(tenantId, ctx.userId);
    if (!session) {
      throw new AppError("No active clock-in session found", 400);
    }

    const settings = await this.getSettings(ctx);
    const selfieKey = toImageKey(input.selfieUrl) ?? null;
    if (settings.requireSelfie && !selfieKey) {
      throw new AppError("Selfie photo is required to clock out", 400);
    }

    const passkeyId = await this.verifyBiometricIfProvided(
      ctx,
      input,
      settings.requireBiometric,
      originHeader,
    );

    const gps = validateAttendanceGps({
      lat: input.lat,
      lng: input.lng,
      accuracyMeters: input.accuracyMeters,
      requireLocation: settings.requireLocation,
      geofenceLat: settings.geofenceLat,
      geofenceLng: settings.geofenceLng,
      geofenceRadiusMeters: settings.geofenceRadiusMeters,
      maxGpsAccuracyMeters: settings.maxGpsAccuracyMeters,
      previousPoint:
        session.clockInLat !== null && session.clockInLng !== null
          ? {
              lat: session.clockInLat,
              lng: session.clockInLng,
              at: session.clockInAt,
            }
          : null,
    });

    const now = new Date();
    let totalBreakMinutes = session.breakMinutes;
    const openBreak = await this.repo.findOpenBreak(session.id);
    if (openBreak) {
      const extraBreak = Math.max(
        1,
        Math.round((now.getTime() - openBreak.startedAt.getTime()) / 60_000),
      );
      await this.repo.closeBreak(openBreak.id, now, extraBreak);
      totalBreakMinutes += extraBreak;
    }

    const elapsedMinutes = Math.max(
      0,
      Math.round((now.getTime() - session.clockInAt.getTime()) / 60_000),
    );
    const workMinutes = Math.max(0, elapsedMinutes - totalBreakMinutes);

    let overtimeMinutes = 0;
    if (session.shiftId) {
      const shifts = await this.repo.listShifts(tenantId);
      const shift = shifts.find((s) => s.id === session.shiftId);
      if (shift) {
        const shiftMinutes = Math.max(
          0,
          parseTimeToMinutes(shift.endTime) -
            parseTimeToMinutes(shift.startTime) -
            shift.breakMinutes,
        );
        if (workMinutes > shiftMinutes) {
          overtimeMinutes = workMinutes - shiftMinutes;
        }
      }
    }

    const clockOutMethod =
      selfieKey && passkeyId
        ? "SELFIE_BIOMETRIC"
        : passkeyId
          ? "BIOMETRIC"
          : "SELFIE";

    const flagReasons = [session.gpsFlagReason, gps.gpsFlagReason].filter(
      Boolean,
    );

    return this.repo.updateSession(session.id, {
      clockOutAt: now,
      clockOutMethod,
      clockOutSelfieUrl: selfieKey,
      clockOutLat: gps.lat,
      clockOutLng: gps.lng,
      clockOutAccuracyMeters: gps.accuracyMeters,
      clockOutDistanceMeters: gps.distanceMeters,
      isSuspiciousGps: session.isSuspiciousGps || gps.isSuspiciousGps,
      gpsFlagReason: flagReasons.length ? flagReasons.join("; ") : null,
      breakMinutes: totalBreakMinutes,
      workMinutes,
      overtimeMinutes,
      status: "COMPLETED",
      notes: input.notes ?? session.notes,
    });
  }

  async listSessions(ctx: UserContext, query: ListSessionsQuery) {
    const tenantId = this.requireTenant(ctx);
    const canListAll = ctx.permissions.includes("attendance:list");
    const forcedUserId = canListAll ? undefined : ctx.userId;

    const [sessions, openSession] = await Promise.all([
      this.repo.listSessions(tenantId, query, forcedUserId),
      this.repo.findOpenSession(tenantId, ctx.userId),
    ]);

    return { sessions, activeSession: openSession };
  }

  async adjustSession(
    ctx: UserContext,
    sessionId: string,
    input: AdjustSessionInput,
  ) {
    const tenantId = this.requireTenant(ctx);
    const updated = await this.repo.adjustSession(
      tenantId,
      sessionId,
      ctx.userId,
      input,
    );
    if (!updated) {
      throw new AppError("Attendance session not found", 404);
    }
    return updated;
  }
}
