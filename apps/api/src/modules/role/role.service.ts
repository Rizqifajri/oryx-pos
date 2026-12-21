import { Inject, Injectable } from "@nestjs/common";
import type { Db } from "@dio-sys-be/db";
import { GLOBAL_ONLY_PERMISSIONS } from "../../common/constants/permissions";
import { AppError } from "../../common/errors/app-error";
import type { UserContext } from "../../common/types/user-context";
import {
  assertKeepsAccountAdmin,
  assertTenantMatch,
  assertWithinOwnAccess,
} from "../../common/utils/assert-permission";
import { DRIZZLE } from "../../database/database.module";
import { PermissionRepository } from "../permission/permission.repository";
import { TenantRepository } from "../tenant/tenant.repository";
import { AuthRepository } from "../auth/auth.repository";
import { UserRepository } from "../user/user.repository";
import { RoleRepository } from "./role.repository";
import type { CreateRoleInput, UpdateRoleInput } from "./role.schema";

@Injectable()
export class RoleService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly roleRepo: RoleRepository,
    private readonly permissionRepo: PermissionRepository,
    private readonly tenantRepo: TenantRepository,
    private readonly authRepo: AuthRepository,
    private readonly userRepo: UserRepository,
  ) {}

  /** Who holds this role. */
  async listRoleUsers(ctx: UserContext, id: string) {
    await this.getRole(ctx, id);
    return this.userRepo.findUsersByRoleId(id);
  }

  /** A new custom role with the same permissions; every createRole check applies. */
  async duplicateRole(ctx: UserContext, id: string, name?: string) {
    const role = await this.getRole(ctx, id);
    return this.createRole(ctx, {
      tenantId: role.tenantId,
      scope: role.scope,
      name: name ?? `${role.name} (copy)`,
      permissionIds: role.permissions.map((p) => p.id),
    });
  }

  async listRoles(ctx: UserContext) {
    // Permission check now handled by route middleware
    if (ctx.scope === "TENANT") {
      if (!ctx.tenantId) {
        throw new AppError("Tenant context required", 400);
      }
      return await this.roleRepo.findRolesByTenantId(ctx.tenantId);
    }

    return await this.roleRepo.findGlobalRoles();
  }

  async getRolesByTenant(ctx: UserContext, tenantId: string) {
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

    return await this.roleRepo.findRolesByTenantId(tenantId);
  }

  async getRole(ctx: UserContext, id: string) {
    // Permission check now handled by route middleware
    const role = await this.roleRepo.findRoleById(id);
    if (!role) {
      throw new AppError("Role not found", 404);
    }

    if (ctx.scope === "TENANT") {
      assertTenantMatch(ctx, role.tenantId);
    }

    return role;
  }

  async createRole(ctx: UserContext, input: CreateRoleInput) {
    // Permission check now handled by route middleware

    // Handle GLOBAL scope roles
    if (input.scope === "GLOBAL") {
      // Only GLOBAL users can create GLOBAL roles
      if (ctx.scope !== "GLOBAL") {
        throw new AppError(
          "Only GLOBAL admins can create GLOBAL-scoped roles",
          403,
        );
      }
      // GLOBAL roles must have null tenantId
      input.tenantId = null;
    } else {
      // TENANT scope roles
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
            "You can only create roles in your own tenant",
            403,
          );
        }
      }

      // TENANT roles must have tenantId
      if (!input.tenantId) {
        throw new AppError("TENANT roles must have a tenantId", 400);
      }

      // Validate tenant exists
      const tenant = await this.tenantRepo.findTenantById(input.tenantId);
      if (!tenant) {
        throw new AppError("Tenant not found", 404);
      }
    }

    if (input.permissionIds.length > 0) {
      const perms = await this.permissionRepo.findPermissionsByIds(
        input.permissionIds,
      );
      if (perms.length !== input.permissionIds.length) {
        throw new AppError("One or more permissions not found", 404);
      }
      // Global-only permissions never go on a tenant role, whoever edits it.
      if (input.scope === "TENANT") {
        const forbidden = perms.find((p) =>
          GLOBAL_ONLY_PERMISSIONS.has(p.name),
        );
        if (forbidden) {
          throw new AppError(
            `Permission "${forbidden.name}" cannot be assigned to TENANT-scoped roles`,
            403,
          );
        }
      }
      assertWithinOwnAccess(
        ctx,
        perms.map((p) => p.name),
        "You can't grant permissions you don't have yourself",
        input.scope,
      );
    }

    return await this.db.transaction(async (tx) => {
      const role = await this.roleRepo.createRole(
        {
          tenantId: input.tenantId as string,
          name: input.name,
          scope: input.scope,
        },
        tx,
      );

      if (input.permissionIds.length > 0) {
        await this.roleRepo.syncRolePermissions(
          role!.id,
          input.permissionIds,
          tx,
        );
      }

      return role!;
    });
  }

  async updateRole(ctx: UserContext, id: string, input: UpdateRoleInput) {
    // Permission check now handled by route middleware
    const role = await this.roleRepo.findRoleById(id);
    if (!role) {
      throw new AppError("Role not found", 404);
    }

    if (ctx.scope === "TENANT") {
      assertTenantMatch(ctx, role.tenantId);
    }

    // Default roles are synced from role_presets; edit them there (GLOBAL).
    if (role.presetKey) {
      throw new AppError(
        ctx.scope === "GLOBAL"
          ? "This is a default role: edit it under Default Roles so every tenant gets the change"
          : "Default roles are managed by the system",
        403,
        {
        code: "ROLE_MANAGED",
      });
    }

    // Editing a role changes everyone holding it, so it must not exceed the caller.
    assertWithinOwnAccess(
      ctx,
      role.permissions.map((p) => p.name),
      "You can't edit a role with more access than your own",
      role.scope,
    );

    // Scope is fixed at creation: flipping it would leave tenantId stale and, for
    // TENANT→GLOBAL, turn every user of that tenant into a super admin.
    if (input.scope && input.scope !== role.scope) {
      throw new AppError("Role scope cannot be changed", 400);
    }

    if (input.permissionIds) {
      const perms = await this.permissionRepo.findPermissionsByIds(
        input.permissionIds,
      );
      if (perms.length !== input.permissionIds.length) {
        throw new AppError("One or more permissions not found", 404);
      }
      // Global-only permissions never go on a tenant role, whoever edits it.
      if (role.scope === "TENANT") {
        const forbidden = perms.find((p) =>
          GLOBAL_ONLY_PERMISSIONS.has(p.name),
        );
        if (forbidden) {
          throw new AppError(
            `Permission "${forbidden.name}" cannot be assigned to TENANT-scoped roles`,
            403,
          );
        }
      }
      assertWithinOwnAccess(
        ctx,
        perms.map((p) => p.name),
        "You can't grant permissions you don't have yourself",
        role.scope,
      );
      if (role.scope === "GLOBAL") {
        const names = perms.map((p) => p.name);
        const access = await this.authRepo.findPlatformAccess();
        assertKeepsAccountAdmin(
          access,
          access.map((r) => (r.roleId === id ? { ...r, rolePermissions: names } : r)),
        );
      }
    }

    return await this.db.transaction(async (tx) => {
      const updated = await this.roleRepo.updateRole(
        id,
        { name: input.name },
        tx,
      );

      if (input.permissionIds) {
        await this.roleRepo.syncRolePermissions(id, input.permissionIds, tx);
      }

      return updated!;
    });
  }

  async deleteRole(ctx: UserContext, id: string) {
    // Permission check now handled by route middleware
    const role = await this.roleRepo.findRoleById(id);
    if (!role) {
      throw new AppError("Role not found", 404);
    }

    if (ctx.scope === "TENANT") {
      assertTenantMatch(ctx, role.tenantId);
    }

    // Default roles are synced from role_presets; edit them there (GLOBAL).
    if (role.presetKey) {
      throw new AppError(
        ctx.scope === "GLOBAL"
          ? "This is a default role: edit it under Default Roles so every tenant gets the change"
          : "Default roles are managed by the system",
        403,
        {
        code: "ROLE_MANAGED",
      });
    }

    assertWithinOwnAccess(
      ctx,
      role.permissions.map((p) => p.name),
      "You can't delete a role with more access than your own",
      role.scope,
    );

    const holders = await this.roleRepo.countUsersWithRole(id);
    if (holders > 0) {
      throw new AppError(
        `${holders} user(s) still have this role. Give them another role first.`,
        409,
        { code: "ROLE_IN_USE" },
      );
    }

    return await this.roleRepo.deleteRole(id);
  }
}
