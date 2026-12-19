import { Injectable, Logger } from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import { AppError } from "../../common/errors/app-error";
import type { UserContext } from "../../common/types/user-context";
import {
  assertTenantMatch,
  assertWithinOwnAccess,
} from "../../common/utils/assert-permission";
import { AuthRepository } from "../auth/auth.repository";
import { EmailService } from "../email/email.service";
import { RoleRepository } from "../role/role.repository";
import { TenantRepository } from "../tenant/tenant.repository";
import { UserRepository } from "./user.repository";
import type { CreateUserInput, UpdateUserInput } from "./user.schema";

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

import { SubscriptionService } from "../subscription/subscription.service";
@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    private readonly userRepo: UserRepository,
    private readonly roleRepo: RoleRepository,
    private readonly tenantRepo: TenantRepository,
    private readonly authRepo: AuthRepository,
    private readonly emailService: EmailService,
    private readonly subscriptions: SubscriptionService,
  ) {}

  /** Refuses to act on a role (or a holder of it) that grants more than the caller has. */
  private async assertRoleWithinOwnAccess(ctx: UserContext, roleId: string, message: string) {
    const role = await this.roleRepo.findRoleById(roleId);
    if (!role) throw new AppError("Role not found", 404);
    assertWithinOwnAccess(ctx, role.permissions.map((p) => p.name), message);
    return role;
  }

  async listUsers(ctx: UserContext) {
    // Permission check now handled by route middleware
    if (ctx.scope === "TENANT") {
      if (!ctx.tenantId) {
        throw new AppError("Tenant context required", 400);
      }
      // A master user not inside a branch sees staff of every accessible branch too.
      if (ctx.tenantId === ctx.homeTenantId && ctx.tenantIds.length > 1) {
        return await this.userRepo.findUsersByTenantIds(ctx.tenantIds);
      }
      return await this.userRepo.findUsersByTenantId(ctx.tenantId);
    }

    return await this.userRepo.findPlatformUsers();
  }

  async getUsersByTenant(ctx: UserContext, tenantId: string) {
    // Permission check now handled by route middleware
    if (ctx.scope === "TENANT") {
      if (!ctx.tenantId) {
        throw new AppError("Tenant context required", 400);
      }
      if (!ctx.tenantIds.includes(tenantId)) {
        throw new AppError("You do not have access to this tenant", 403);
      }
    }

    const tenant = await this.tenantRepo.findTenantById(tenantId);
    if (!tenant) {
      throw new AppError("Tenant not found", 404);
    }

    return await this.userRepo.findUsersByTenantId(tenantId);
  }

  async getUser(ctx: UserContext, id: string) {
    // Permission check now handled by route middleware
    const user = await this.userRepo.findUserById(id);
    if (!user) {
      throw new AppError("User not found", 404);
    }

    if (ctx.scope === "TENANT") {
      assertTenantMatch(ctx, user.tenantId);
    }

    return user;
  }

  async createUser(ctx: UserContext, input: CreateUserInput) {
    await this.subscriptions.assertWithinLimit(ctx, "maxUsers");
    // Permission check now handled by route middleware

    // First, fetch the role to determine scope
    const role = await this.assertRoleWithinOwnAccess(
      ctx,
      input.roleId,
      "You can't give a role with more access than your own",
    );

    // Handle user creation based on role scope
    if (role.scope === "GLOBAL") {
      // Only GLOBAL users can assign GLOBAL roles
      if (ctx.scope !== "GLOBAL") {
        throw new AppError(
          "Only GLOBAL admins can create users with GLOBAL roles",
          403,
        );
      }
      // Users with GLOBAL roles must have null tenantId
      input.tenantId = null;
    } else {
      // Role is TENANT-scoped
      if (ctx.scope === "TENANT") {
        if (!ctx.tenantId) {
          throw new AppError("Tenant context required", 400);
        }
        // For TENANT users, use their tenantId if not provided
        if (!input.tenantId) {
          input.tenantId = ctx.tenantId;
        }
        if (!ctx.tenantIds.includes(input.tenantId)) {
          throw new AppError(
            "You can only create users in your own tenant or its branches",
            403,
          );
        }
        // Verify role belongs to their tenant (or an accessible branch)
        if (!role.tenantId || !ctx.tenantIds.includes(role.tenantId)) {
          throw new AppError("Role does not belong to your tenant", 403);
        }
      }

      // TENANT-scoped users must have tenantId
      if (!input.tenantId) {
        throw new AppError("Users with TENANT roles must have a tenantId", 400);
      }

      // Verify user's tenantId matches role's tenantId
      if (input.tenantId !== role.tenantId) {
        throw new AppError("User tenantId must match role tenantId", 400);
      }

      // Validate tenant exists
      const tenant = await this.tenantRepo.findTenantById(input.tenantId);
      if (!tenant) {
        throw new AppError("Tenant not found", 404);
      }
    }

    const existingUser = await this.userRepo.findUserByEmail(input.email);
    if (existingUser) {
      throw new AppError("Email already in use", 409);
    }

    const hashedPassword = input.password
      ? await bcrypt.hash(input.password, 12)
      : null;

    const created = await this.userRepo.createUser({
      tenantId: input.tenantId ?? null,
      roleId: input.roleId,
      name: input.name,
      email: input.email,
      password: hashedPassword,
    });

    let inviteMeta: { inviteUrl: string; emailSent: boolean } | null = null;
    if (created) {
      inviteMeta = await this.sendInviteForUser(ctx, created, role);
    }

    return created
      ? {
          ...created,
          inviteUrl: inviteMeta?.inviteUrl,
          emailSent: inviteMeta?.emailSent ?? false,
        }
      : created;
  }

  private async sendInviteForUser(
    ctx: UserContext,
    user: { id: string; name: string; email: string; tenantId: string | null },
    role: { name: string },
  ): Promise<{ inviteUrl: string; emailSent: boolean }> {
    const rawToken = randomBytes(32).toString("base64url");
    await this.authRepo.invalidateUserTokens(user.id, "PASSWORD_RESET");
    await this.authRepo.createAuthToken({
      userId: user.id,
      type: "PASSWORD_RESET",
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
    });

    const inviteUrl = `${this.emailService.getFrontendUrl()}/reset-password?token=${encodeURIComponent(rawToken)}&invited=true`;

    const [inviter, tenant] = await Promise.all([
      this.authRepo.findUserById(ctx.userId),
      user.tenantId ? this.tenantRepo.findTenantById(user.tenantId) : null,
    ]);

    try {
      await this.emailService.sendInvitationEmail({
        to: user.email,
        name: user.name,
        inviterName: inviter?.name ?? "Admin",
        tenantName: tenant?.name ?? "Oryx POS",
        roleName: role.name,
        token: rawToken,
      });
      return { inviteUrl, emailSent: true };
    } catch (err) {
      this.logger.warn(
        `Invitation email failed for ${user.email}: ${(err as Error).message}`,
      );
      return { inviteUrl, emailSent: false };
    }
  }

  async resendInvite(ctx: UserContext, id: string) {
    const user = await this.getUser(ctx, id);
    if (user.emailVerifiedAt) {
      throw new AppError("User has already activated their account", 400);
    }

    const role = await this.assertRoleWithinOwnAccess(
      ctx,
      user.roleId,
      "You can't invite a user who has more access than you",
    );

    return this.sendInviteForUser(ctx, user, role);
  }

  async updateUser(ctx: UserContext, id: string, input: UpdateUserInput) {
    // Permission check now handled by route middleware
    const user = await this.userRepo.findUserById(id);
    if (!user) {
      throw new AppError("User not found", 404);
    }

    if (ctx.scope === "TENANT") {
      assertTenantMatch(ctx, user.tenantId);
    }

    // Protects e.g. the owner's password and role from a Manager.
    await this.assertRoleWithinOwnAccess(
      ctx,
      user.roleId,
      "You can't edit a user who has more access than you",
    );

    if (input.roleId && input.roleId !== user.roleId && user.id === ctx.userId) {
      throw new AppError("You can't change your own role", 403);
    }

    if (input.roleId) {
      const role = await this.assertRoleWithinOwnAccess(
        ctx,
        input.roleId,
        "You can't give a role with more access than your own",
      );
      // The role must belong to the user's own tenant (a master may edit branch staff).
      if (ctx.scope === "TENANT" && role.tenantId !== user.tenantId) {
        throw new AppError("Role does not belong to the user's tenant", 403);
      }
    }

    if (input.email) {
      const existing = await this.userRepo.findUserByEmail(input.email);
      if (existing && existing.id !== id) {
        throw new AppError("Email already in use", 409);
      }
    }

    const updateData: {
      name?: string;
      email?: string;
      password?: string;
      roleId?: string;
    } = {
      name: input.name,
      email: input.email,
      roleId: input.roleId,
    };

    if (input.password) {
      updateData.password = await bcrypt.hash(input.password, 12);
    }

    return await this.userRepo.updateUser(id, updateData);
  }

  async deleteUser(ctx: UserContext, id: string) {
    // Permission check now handled by route middleware
    const user = await this.userRepo.findUserById(id);
    if (!user) {
      throw new AppError("User not found", 404);
    }

    if (ctx.scope === "TENANT") {
      assertTenantMatch(ctx, user.tenantId);
    }

    if (user.id === ctx.userId) {
      throw new AppError("You can't delete your own account", 403);
    }
    await this.assertRoleWithinOwnAccess(
      ctx,
      user.roleId,
      "You can't delete a user who has more access than you",
    );

    return await this.userRepo.deleteUser(id);
  }
}
