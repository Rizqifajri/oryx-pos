import { Inject, Injectable } from "@nestjs/common";
import type { Db } from "@dio-sys-be/db";
import { AppError } from "../../common/errors/app-error";
import { SessionEventsService } from "../../common/realtime/session-events.service";
import type { UserContext } from "../../common/types/user-context";
import { findFreeSlug, generateSlug } from "../../common/utils/slug";
import { assertWithinOwnAccess } from "../../common/utils/assert-permission";
import { DRIZZLE } from "../../database/database.module";
import { AuthRepository } from "../auth/auth.repository";
import { RoleRepository } from "../role/role.repository";
import { UserRepository } from "../user/user.repository";
import { TenantRepository } from "./tenant.repository";
import type {
  CreateBranchInput,
  MoveUserInput,
  PushMenuInput,
  UpdateTenantInput,
} from "./tenant.schema";

/**
 * Branches are tenants with parentTenantId = their master. Only a master
 * tenant's users manage them (one level: a branch has no branches), and they
 * work inside a branch by sending X-Tenant-Id (see JwtAuthGuard).
 */
import { SubscriptionService } from "../subscription/subscription.service";
@Injectable()
export class BranchService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly tenantRepo: TenantRepository,
    private readonly roleRepo: RoleRepository,
    private readonly userRepo: UserRepository,
    private readonly events: SessionEventsService,
    private readonly subscriptions: SubscriptionService,
    private readonly authRepo: AuthRepository,
  ) {}

  private async requireMaster(ctx: UserContext) {
    if (ctx.scope !== "TENANT" || !ctx.homeTenantId) {
      throw new AppError("Branches are managed from a tenant account", 403);
    }
    const master = await this.tenantRepo.findTenantById(ctx.homeTenantId);
    if (!master) throw new AppError("Tenant not found", 404);
    if (master.parentTenantId) {
      throw new AppError("A branch cannot manage branches", 403);
    }
    return master;
  }

  private async requireBranch(ctx: UserContext, id: string) {
    const master = await this.requireMaster(ctx);
    const branch = await this.tenantRepo.findBranch(master.id, id);
    if (!branch) throw new AppError("Branch not found", 404);
    return branch;
  }

  async listBranches(ctx: UserContext) {
    const master = await this.requireMaster(ctx);
    // branch:list alone only covers the assigned branches (ctx.tenantIds).
    return (await this.tenantRepo.findBranches(master.id)).filter((b) =>
      ctx.tenantIds.includes(b.id),
    );
  }

  async createBranch(ctx: UserContext, input: CreateBranchInput) {
    await this.subscriptions.assertWithinLimit(ctx, "maxBranches");
    const master = await this.requireMaster(ctx);

    // The branch starts empty, so the whole master catalog must fit the plan's
    // per-outlet menu limit — otherwise the copy silently blows through it.
    if (input.copyMenu) {
      await this.subscriptions.assertMenuCopyFits(ctx, master.id);
    }

    const base = `${master.slug}-${generateSlug(input.name)}`;
    const slug = await findFreeSlug(input.slug || base, base, (s) =>
      this.tenantRepo.findTenantBySlug(s),
    );
    if (!slug) {
      throw new AppError("Unable to create branch, try a different slug", 409);
    }

    return await this.db.transaction(async (tx) => {
      const branch = await this.tenantRepo.createTenant(
        {
          name: input.name,
          slug,
          parentTenantId: master.id,
          address: input.address,
          province: input.province,
          city: input.city,
          country: master.country,
          businessType: master.businessType,
          plan: master.plan,
        },
        tx,
      );
      if (!branch) throw new Error("Failed to create branch");

      // Every branch gets the system-managed default roles (Branch Manager, Cashier, ...).
      await this.roleRepo.syncPresetRoles([branch.id], tx);

      if (input.copyMenu) {
        await this.tenantRepo.copyCatalog(master.id, branch.id, tx);
      }

      return branch;
    });
  }

  async updateBranch(ctx: UserContext, id: string, input: UpdateTenantInput) {
    await this.requireBranch(ctx, id);

    if (input.slug) {
      const existing = await this.tenantRepo.findTenantBySlug(input.slug);
      if (existing && existing.id !== id) {
        throw new AppError("Slug already in use", 409);
      }
    }

    const updated = await this.tenantRepo.updateTenant(id, input);
    this.events.notifyTenant(id, "tenant.updated");
    return updated;
  }

  async deleteBranch(ctx: UserContext, id: string) {
    await this.requireBranch(ctx, id);
    return await this.tenantRepo.deleteBranch(id);
  }

  /** Master + accessible branches, one row each, for the consolidated dashboard. */
  async summary(ctx: UserContext) {
    await this.requireMaster(ctx);
    return await this.tenantRepo.branchSummary(ctx.tenantIds);
  }

  // Branch access applies to master-level staff only; branch staff are pinned
  // to their branch by tenantId.
  private async requireMasterUser(ctx: UserContext, userId: string) {
    const master = await this.requireMaster(ctx);
    const user = await this.userRepo.findUserById(userId);
    if (!user || user.tenantId !== master.id) {
      throw new AppError("User not found in the main tenant", 404);
    }
    return master;
  }

  async getUserBranches(ctx: UserContext, userId: string) {
    await this.requireMasterUser(ctx, userId);
    return await this.tenantRepo.findUserBranchIds(userId);
  }

  async setUserBranches(ctx: UserContext, userId: string, tenantIds: string[]) {
    const master = await this.requireMasterUser(ctx, userId);
    const branchIds = new Set((await this.tenantRepo.findBranches(master.id)).map((b) => b.id));
    if (tenantIds.some((id) => !branchIds.has(id))) {
      throw new AppError("One or more branches not found", 400);
    }
    await this.tenantRepo.setUserBranches(userId, [...new Set(tenantIds)]);
    return tenantIds;
  }

  async pushMenu(ctx: UserContext, input: PushMenuInput) {
    const master = await this.requireMaster(ctx);
    const branchIds = new Set((await this.tenantRepo.findBranches(master.id)).map((b) => b.id));
    if (input.branchIds.some((id) => !branchIds.has(id))) {
      throw new AppError("One or more branches not found", 400);
    }

    // Each branch gets its own per-outlet menu limit; only new copies count.
    const ent = await this.subscriptions.getEntitlement(master.id);
    const menuIds = [...new Set(input.menuIds)];
    for (const branchId of branchIds) {
      const missing = await this.tenantRepo.countMissingCopies(branchId, menuIds);
      await this.subscriptions.assertOutletHeadroom(ent, "maxMenus", branchId, missing);
    }

    const result = await this.tenantRepo.pushMenus(
      master.id,
      menuIds,
      [...new Set(input.branchIds)],
    );
    if (!result) {
      throw new AppError("One or more menus not found in the main tenant", 400);
    }
    for (const id of input.branchIds) this.events.notifyTenant(id, "menu.updated");
    return result;
  }

  /**
   * Moves a staff member between the main outlet and its branches (any
   * direction). The role must belong to the destination; a default role is
   * matched automatically (Cashier → that outlet's Cashier).
   */
  async moveUser(ctx: UserContext, userId: string, input: MoveUserInput) {
    const master = await this.requireMaster(ctx);
    const outlets = new Set([master.id, ...(await this.tenantRepo.findBranches(master.id)).map((b) => b.id)]);

    const user = await this.userRepo.findUserById(userId);
    if (!user || !outlets.has(user.tenantId!)) throw new AppError("User not found", 404);
    if (!outlets.has(input.tenantId)) throw new AppError("Destination outlet not found", 400);
    if (user.id === ctx.userId) throw new AppError("You can't move your own account", 403);
    if (user.tenantId === input.tenantId) throw new AppError("The user is already in this outlet", 400);

    const current = await this.roleRepo.findRoleById(user.roleId);
    assertWithinOwnAccess(
      ctx,
      (await this.authRepo.findUserAuthContext(user.id))?.permissions ?? [],
      "You can't move a user who has more access than you",
    );

    let roleId = input.roleId;
    if (!roleId && current?.presetKey) {
      roleId = (await this.roleRepo.findRolesByTenantId(input.tenantId)).find(
        (r) => r.presetKey === current.presetKey,
      )?.id;
    }
    if (!roleId) {
      throw new AppError("Choose the user's role in the destination outlet", 400, {
        code: "ROLE_REQUIRED",
      });
    }
    const role = await this.roleRepo.findRoleById(roleId);
    if (!role || role.tenantId !== input.tenantId) {
      throw new AppError("Role does not belong to the destination outlet", 400);
    }
    assertWithinOwnAccess(
      ctx,
      role.permissions.map((p) => p.name),
      "You can't give a role with more access than your own",
    );

    return await this.userRepo.moveUser(user.id, input.tenantId, role.id);
  }
}
