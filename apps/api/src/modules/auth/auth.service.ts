import { Inject, Injectable, Logger } from "@nestjs/common";
import type { Db } from "@dio-sys-be/db";
import { env } from "@dio-sys-be/env/server";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import bcrypt from "bcrypt";
import { jwtVerify, SignJWT } from "jose";
import { GLOBAL_ONLY_PERMISSIONS, isPlatformPermission } from "../../common/constants/permissions";
import { isUniqueViolation, USER_EMAIL_INDEX } from "../../common/utils/unique-violation";
import { AppError } from "../../common/errors/app-error";
import { deleteFromR2, toImageKey } from "../../common/lib/r2";
import type { UserContext } from "../../common/types/user-context";
import { findFreeSlug, generateSlug } from "../../common/utils/slug";
import { DRIZZLE } from "../../database/database.module";
import { EmailService } from "../email/email.service";
import { RoleRepository } from "../role/role.repository";
import { AuthRepository } from "./auth.repository";
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RefreshTokenInput,
  RegisterInput,
  ResendVerificationInput,
  ResetPasswordInput,
  UpdateProfileInput,
  VerifyEmailInput,
} from "./auth.schema";

const parseExpiresIn = (expiresIn: string): Date => {
  const match = expiresIn.match(/^(\d+)([smhd])$/);
  if (!match) return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const value = parseInt(match[1]!);
  const units: Record<string, number> = {
    s: 1000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
  };
  return new Date(Date.now() + value * (units[match[2]!] ?? 86_400_000));
};

// Not bcrypt: it only reads the first 72 bytes, and a user's refresh JWTs share
// a longer prefix, so every old token would match the newest hash.
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const tokenMatches = (token: string, storedHash: string) => {
  const a = Buffer.from(hashToken(token));
  const b = Buffer.from(storedHash);
  return a.length === b.length && timingSafeEqual(a, b);
};

import { SubscriptionService } from "../subscription/subscription.service";
import { TenantRepository } from "../tenant/tenant.repository";
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly authRepo: AuthRepository,
    private readonly roleRepo: RoleRepository,
    private readonly emailService: EmailService,
    private readonly subscriptions: SubscriptionService,
    private readonly tenantRepo: TenantRepository,
  ) {}

  async register(input: RegisterInput) {
    const base = generateSlug(input.tenantName);
    const slug = await findFreeSlug(base, base, (s) =>
      this.authRepo.findTenantBySlug(s),
    );

    if (!slug) {
      throw new AppError(
        "Unable to create tenant, please try a different name",
        409,
      );
    }

    const plan = await this.subscriptions.requirePublicPlan(input.plan);
    const rawVerificationToken = randomBytes(32).toString("base64url");

    const created = await this.db.transaction(async (tx) => {
      const tenant = await this.authRepo.createTenant(
        {
          name: input.tenantName,
          slug,
          address: input.address,
          businessType: input.businessType,
          country: input.country,
          province: input.province,
          city: input.city,
          plan: plan.code,
        },
        tx,
      );

      const role = await this.authRepo.createRole(
        { tenantId: tenant.id, name: "Admin", scope: "TENANT" },
        tx,
      );

      const allPermissions = await this.authRepo.findAllPermissions(tx);
      if (allPermissions.length === 0) {
        throw new AppError("System permissions not configured", 500);
      }

      const tenantPermissions = allPermissions.filter(
        (perm) => !GLOBAL_ONLY_PERMISSIONS.has(perm.name),
      );

      const rolePermissionRows = tenantPermissions.map(
        (perm: { id: string }) => ({
          roleId: role.id,
          permissionId: perm.id,
        }),
      );

      await this.authRepo.createRolePermissions(rolePermissionRows, tx);
      // Ready-made staff roles (Manager, Cashier, ...) next to the owner's Admin.
      await this.roleRepo.syncPresetRoles([tenant.id], tx);

      const hashedPassword = await bcrypt.hash(input.password, 12);

      const user = await this.authRepo.createUser(
        {
          tenantId: tenant.id,
          roleId: role.id,
          name: input.name,
          email: input.email,
          phone: input.phone,
          password: hashedPassword,
        },
        tx,
      );

      await this.authRepo.createAuthToken(
        {
          userId: user.id as string,
          type: "EMAIL_VERIFICATION",
          tokenHash: hashToken(rawVerificationToken),
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
        tx,
      );

      // 14-day trial of the chosen plan, and a "new" request for the Oryx team.
      const request = await this.subscriptions.startTrial(tx, {
        tenantId: tenant.id,
        planId: plan.id,
        contactName: input.name,
        contactEmail: input.email,
        contactPhone: input.phone,
      });

      return {
        userId: user.id as string,
        tenantId: tenant.id as string,
        requestId: request.id,
      };
    }).catch((error: unknown) => {
      // The live-users email index decides; the whole signup rolls back.
      if (isUniqueViolation(error, USER_EMAIL_INDEX)) throw new AppError("Email already registered", 409);
      throw error;
    });

    // Best-effort, like the verification email below: the request is saved either way.
    await this.subscriptions.notifyRequest(created.requestId);

    try {
      await this.emailService.sendVerificationEmail({
        to: input.email,
        name: input.name,
        token: rawVerificationToken,
      });
    } catch (err) {
      this.logger.warn(
        `Verification email failed for ${input.email}: ${(err as Error).message}`,
      );
    }

    return created;
  }

  async login(input: LoginInput) {
    const user = await this.authRepo.findUserByEmail(input.email);
    if (!user) {
      throw new AppError("Invalid credentials", 401);
    }

    if (!user.password) {
      throw new AppError(
        "Please set your password using the invitation or reset-password link sent to your email",
        403,
        { code: "PASSWORD_NOT_SET" },
      );
    }

    const passwordMatch = await bcrypt.compare(input.password, user.password);
    if (!passwordMatch) {
      throw new AppError("Invalid credentials", 401);
    }

    if (!user.emailVerifiedAt) {
      throw new AppError("Please verify your email before signing in", 403, {
        code: "EMAIL_NOT_VERIFIED",
      });
    }

    if (user.status === "suspended") {
      throw new AppError("This account is suspended. Ask your admin to reactivate it.", 403, {
        code: "ACCOUNT_SUSPENDED",
      });
    }

    if (await this.authRepo.isOutletDeactivated(user.tenantId)) {
      throw new AppError("This outlet has been deactivated. Ask the owner to reactivate it.", 403, {
        code: "OUTLET_DEACTIVATED",
      });
    }

    const roleWithPermissions = await this.authRepo.findRoleWithPermissions(
      user.roleId,
    );
    if (!roleWithPermissions) {
      throw new AppError("Account configuration error", 500);
    }

    // For global users (tenantId = null), tenant lookup is not needed
    // For tenant users, validate tenant exists
    let tenant = null;
    if (user.tenantId) {
      tenant = await this.authRepo.findTenantById(user.tenantId);
      if (!tenant) {
        throw new AppError("Account configuration error", 500);
      }
    } else {
      // Global user - verify role scope matches
      if (roleWithPermissions.scope !== "GLOBAL") {
        throw new AppError(
          "Account configuration error: user tenantId mismatch with role scope",
          500,
        );
      }
    }

    const secret = new TextEncoder().encode(env.JWT_SECRET);
    const accessToken = await new SignJWT({
      sub: user.id as string,
      tenantId: tenant?.id ?? null,
      scope: roleWithPermissions.scope,
      permissions: roleWithPermissions.permissions,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime(env.JWT_EXPIRES_IN)
      .sign(secret);

    const refreshSecret = new TextEncoder().encode(env.JWT_REFRESH_SECRET);
    const refreshToken = await new SignJWT({
      sub: user.id as string,
      tenantId: tenant?.id ?? null,
      type: "refresh",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime(env.JWT_REFRESH_EXPIRES_IN)
      .sign(refreshSecret);

    const hashedRefreshToken = hashToken(refreshToken);
    await this.authRepo.updateUserRefreshToken(
      user.id,
      hashedRefreshToken,
      parseExpiresIn(env.JWT_REFRESH_EXPIRES_IN),
    );
    await this.authRepo.markLoggedIn(user.id);

    return { accessToken, refreshToken };
  }

  async refreshAccessToken(input: RefreshTokenInput) {
    const refreshSecret = new TextEncoder().encode(env.JWT_REFRESH_SECRET);

    let payload;
    try {
      const { payload: verifiedPayload } = await jwtVerify(
        input.refreshToken,
        refreshSecret,
      );
      payload = verifiedPayload;
    } catch {
      throw new AppError("Invalid or expired refresh token", 401);
    }

    if (payload.type !== "refresh") {
      throw new AppError("Invalid token type", 401);
    }

    const userId = payload.sub as string;

    // Validate token against DB — catches revoked tokens
    const storedUser = await this.authRepo.findUserById(userId);
    if (
      !storedUser ||
      !storedUser.refreshToken ||
      storedUser.status === "suspended" ||
      (await this.authRepo.isOutletDeactivated(storedUser.tenantId))
    ) {
      throw new AppError("Refresh token has been revoked", 401);
    }
    if (!tokenMatches(input.refreshToken, storedUser.refreshToken)) {
      throw new AppError("Refresh token has been revoked", 401);
    }

    if (
      storedUser.refreshTokenExpiresAt &&
      new Date(storedUser.refreshTokenExpiresAt) < new Date()
    ) {
      await this.authRepo.clearUserRefreshToken(userId);
      throw new AppError("Refresh token has expired", 401);
    }

    const roleWithPermissions = await this.authRepo.findRoleWithPermissions(
      storedUser.roleId,
    );
    if (!roleWithPermissions) {
      throw new AppError("Account configuration error", 500);
    }

    // The user's current tenant, not the one baked into the old token: staff
    // can be moved between outlets.
    const tenantId = storedUser.tenantId;
    // For global users (tenantId = null), tenant lookup is not needed
    let tenant = null;
    if (tenantId) {
      tenant = await this.authRepo.findTenantById(tenantId);
      if (!tenant) {
        throw new AppError("Account configuration error", 500);
      }
    } else {
      // Global user - verify role scope matches
      if (roleWithPermissions.scope !== "GLOBAL") {
        throw new AppError(
          "Account configuration error: user tenantId mismatch with role scope",
          500,
        );
      }
    }

    const secret = new TextEncoder().encode(env.JWT_SECRET);
    const accessToken = await new SignJWT({
      sub: storedUser.id,
      tenantId: tenant?.id ?? null,
      scope: roleWithPermissions.scope,
      permissions: roleWithPermissions.permissions,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime(env.JWT_EXPIRES_IN)
      .sign(secret);

    const newRefreshSecret = new TextEncoder().encode(env.JWT_REFRESH_SECRET);
    const newRefreshToken = await new SignJWT({
      sub: storedUser.id,
      tenantId: tenant?.id ?? null,
      type: "refresh",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime(env.JWT_REFRESH_EXPIRES_IN)
      .sign(newRefreshSecret);

    const hashedNewRefreshToken = hashToken(newRefreshToken);
    await this.authRepo.updateUserRefreshToken(
      storedUser.id,
      hashedNewRefreshToken,
      parseExpiresIn(env.JWT_REFRESH_EXPIRES_IN),
    );

    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(userId: string) {
    await this.authRepo.clearUserRefreshToken(userId);
  }

  async verifyEmail(input: VerifyEmailInput) {
    const tokenRow = await this.authRepo.findUnusedAuthToken(
      hashToken(input.token),
      "EMAIL_VERIFICATION",
    );
    if (!tokenRow || new Date(tokenRow.expiresAt) < new Date()) {
      throw new AppError("Invalid or expired verification token", 400);
    }

    await this.db.transaction(async (tx) => {
      await this.authRepo.markEmailVerified(tokenRow.userId, tx);
      await this.authRepo.consumeAuthToken(tokenRow.id, tx);
    });
  }

  async resendVerification(input: ResendVerificationInput) {
    const user = await this.authRepo.findUserByEmail(input.email);
    if (!user || user.emailVerifiedAt) {
      return;
    }

    const rawToken = randomBytes(32).toString("base64url");
    await this.db.transaction(async (tx) => {
      await this.authRepo.invalidateUserTokens(user.id, "EMAIL_VERIFICATION", tx);
      await this.authRepo.createAuthToken(
        {
          userId: user.id,
          type: "EMAIL_VERIFICATION",
          tokenHash: hashToken(rawToken),
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
        tx,
      );
    });

    await this.emailService.sendVerificationEmail({
      to: user.email,
      name: user.name,
      token: rawToken,
    });
  }

  async forgotPassword(input: ForgotPasswordInput) {
    const user = await this.authRepo.findUserByEmail(input.email);
    if (!user) {
      return;
    }

    const rawToken = randomBytes(32).toString("base64url");
    await this.db.transaction(async (tx) => {
      await this.authRepo.invalidateUserTokens(user.id, "PASSWORD_RESET", tx);
      await this.authRepo.createAuthToken(
        {
          userId: user.id,
          type: "PASSWORD_RESET",
          tokenHash: hashToken(rawToken),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
        tx,
      );
    });

    await this.emailService.sendResetPasswordEmail({
      to: user.email,
      name: user.name,
      token: rawToken,
    });
  }

  async resetPassword(input: ResetPasswordInput) {
    const tokenRow = await this.authRepo.findUnusedAuthToken(
      hashToken(input.token),
      "PASSWORD_RESET",
    );
    if (!tokenRow || new Date(tokenRow.expiresAt) < new Date()) {
      throw new AppError("Invalid or expired reset token", 400);
    }

    const hashedPassword = await bcrypt.hash(input.password, 12);
    await this.db.transaction(async (tx) => {
      await this.authRepo.updateUserPasswordAndVerify(
        tokenRow.userId,
        hashedPassword,
        tx,
      );
      await this.authRepo.consumeAuthToken(tokenRow.id, tx);
    });
  }

  async getCurrentUserWithPermissions(ctx: UserContext) {
    const user = await this.authRepo.findUserById(ctx.userId);
    if (!user) {
      throw new AppError("User not found", 404);
    }

    // ctx.permissions is already the effective set (role + overrides) the guards use.
    const perms = ctx.permissions;
    // What the plan allows, so the web hides locked features (GLOBAL users: none).
    const [subscription, rates] = ctx.tenantId
      ? await Promise.all([this.subscriptions.summaryFor(ctx.tenantId), this.tenantRepo.findRates(ctx.tenantId)])
      : [null, null];

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl ?? null,
      tenantId: ctx.tenantId,
      homeTenantId: user.tenantId,
      scope: ctx.scope,
      // Matches PermissionsGuard, so the web hides tenant pages from platform admins.
      permissions:
        ctx.scope === "GLOBAL" ? perms.filter(isPlatformPermission) : perms,
      subscription,
      // Tax / service for the POS estimate at the current outlet (new orders get these).
      rates,
      // Branches this user can switch into via X-Tenant-Id (none once the plan drops branches).
      branches:
        user.tenantId &&
        subscription?.features.includes("branches") &&
        (perms.includes("branch:manage") ||
          perms.includes("branch:list"))
          ? await this.authRepo.findAccessibleBranches(
              user.id,
              user.tenantId,
              perms.includes("branch:manage"),
            )
          : [],
    };
  }

  async updateProfile(userId: string, input: UpdateProfileInput) {
    const existing = await this.authRepo.findUserById(userId);
    if (!existing) {
      throw new AppError("User not found", 404);
    }

    const nextData: { name?: string; avatarUrl?: string | null } = {};
    if (input.name !== undefined) {
      nextData.name = input.name;
    }

    if (input.avatarUrl !== undefined) {
      const nextKey = input.avatarUrl ? toImageKey(input.avatarUrl) : null;
      if (existing.avatarUrl && existing.avatarUrl !== nextKey) {
        await deleteFromR2(existing.avatarUrl).catch(() => {});
      }
      nextData.avatarUrl = nextKey;
    }

    if (Object.keys(nextData).length === 0) {
      return {
        id: existing.id,
        name: existing.name,
        email: existing.email,
        avatarUrl: existing.avatarUrl ?? null,
      };
    }

    const updated = await this.authRepo.updateUserProfile(userId, nextData);
    if (!updated) throw new AppError("User not found", 404);
    return updated;
  }

  async changePassword(userId: string, input: ChangePasswordInput) {
    const user = await this.authRepo.findUserById(userId);
    if (!user) {
      throw new AppError("User not found", 404);
    }

    if (!user.password) {
      throw new AppError("Password is not set on this account", 400);
    }

    const matches = await bcrypt.compare(input.currentPassword, user.password);
    if (!matches) {
      throw new AppError("Current password is incorrect", 400);
    }

    const hashed = await bcrypt.hash(input.newPassword, 12);
    await this.authRepo.updateUserPassword(userId, hashed);
  }
}
