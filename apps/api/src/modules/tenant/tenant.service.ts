import { Inject, Injectable } from "@nestjs/common";
import type { Db } from "@dio-sys-be/db";
import { AppError } from "../../common/errors/app-error";
import { toImageKey } from "../../common/lib/r2";
import { SessionEventsService } from "../../common/realtime/session-events.service";
import type { UserContext } from "../../common/types/user-context";
import { assertGlobalScope } from "../../common/utils/assert-permission";
import { findFreeSlug, generateSlug } from "../../common/utils/slug";
import { DRIZZLE } from "../../database/database.module";
import { RoleRepository } from "../role/role.repository";
import { SubscriptionService } from "../subscription/subscription.service";
import { TenantRepository } from "./tenant.repository";
import type { MenuTheme } from "@dio-sys-be/db/schema";
import type { CreateTenantInput, UpdateTenantInput } from "./tenant.schema";

@Injectable()
export class TenantService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly roleRepo: RoleRepository,
    private readonly tenantRepo: TenantRepository,
    private readonly events: SessionEventsService,
    private readonly subscriptions: SubscriptionService,
  ) {}

  async listTenants(ctx: UserContext) {
    // Permission check now handled by route middleware

    // GLOBAL users see all tenants, TENANT users see only their own
    if (ctx.scope === "GLOBAL") {
      return await this.tenantRepo.findAllTenants();
    } else {
      // TENANT scope - their own tenant, followed by its branches (if any)
      if (!ctx.homeTenantId) {
        throw new AppError("Tenant ID is required for tenant-scoped users", 400);
      }
      const tenant = await this.tenantRepo.findTenantById(ctx.homeTenantId);
      if (!tenant) {
        throw new AppError("Tenant not found", 404);
      }
      return [tenant, ...(await this.tenantRepo.findBranches(tenant.id))];
    }
  }

  async getTenant(ctx: UserContext, id: string) {
    assertGlobalScope(ctx);
    // Permission check now handled by route middleware

    const tenant = await this.tenantRepo.findTenantById(id);
    if (!tenant) {
      throw new AppError("Tenant not found", 404);
    }
    return tenant;
  }

  async getMyTenant(ctx: UserContext) {
    // Permission check now handled by route middleware

    if (!ctx.tenantId) {
      throw new AppError("Tenant context required", 400);
    }

    const tenant = await this.tenantRepo.findTenantById(ctx.tenantId);
    if (!tenant) {
      throw new AppError("Tenant not found", 404);
    }
    // A branch's menu design inherits the master's; the editor previews both.
    const parent = tenant.parentTenantId
      ? await this.tenantRepo.findTenantById(tenant.parentTenantId)
      : null;
    return { ...tenant, parentMenuTheme: parent?.menuTheme ?? null };
  }

  async createTenant(ctx: UserContext, input: CreateTenantInput) {
    assertGlobalScope(ctx);
    // Permission check now handled by route middleware

    const base = generateSlug(input.name);
    const slug = await findFreeSlug(input.slug || base, base, (s) =>
      this.tenantRepo.findTenantBySlug(s),
    );

    if (!slug) {
      throw new AppError(
        "Unable to create tenant, please try a different name or slug",
        409,
      );
    }

    const tenant = await this.db.transaction(async (tx) => {
      const created = await this.tenantRepo.createTenant({ name: input.name, slug }, tx);
      await this.roleRepo.syncPresetRoles([created!.id], tx);
      return created;
    });
    // Admin-created tenants start active with no end date; adjust in the subscriptions panel.
    await this.subscriptions.createDefaultSubscription(tenant!.id);
    return tenant;
  }

  async updateTenant(ctx: UserContext, id: string, input: UpdateTenantInput) {
    assertGlobalScope(ctx);
    // Permission check now handled by route middleware

    const tenant = await this.tenantRepo.findTenantById(id);
    if (!tenant) {
      throw new AppError("Tenant not found", 404);
    }

    if (input.slug) {
      const existing = await this.tenantRepo.findTenantBySlug(input.slug);
      if (existing && existing.id !== id) {
        throw new AppError("Slug already in use", 409);
      }
    }

    if (input.menuTheme) {
      input = { ...input, menuTheme: this.toStoredTheme(id, input.menuTheme) };
    }

    const updated = await this.tenantRepo.updateTenant(id, input);
    // Open guest menus pick up the new name/tagline/"accepting orders" flag.
    this.events.notifyTenant(id, "tenant.updated");
    return updated;
  }

  async updateMyTenant(ctx: UserContext, input: UpdateTenantInput) {
    // Permission check now handled by route middleware

    if (!ctx.tenantId) {
      throw new AppError("Tenant context required", 400);
    }

    const tenant = await this.tenantRepo.findTenantById(ctx.tenantId);
    if (!tenant) {
      throw new AppError("Tenant not found", 404);
    }

    if (input.slug) {
      const existing = await this.tenantRepo.findTenantBySlug(input.slug);
      if (existing && existing.id !== ctx.tenantId) {
        throw new AppError("Slug already in use", 409);
      }
    }

    if (input.menuTheme) {
      await this.subscriptions.assertFeature(ctx.tenantId, "menu_design");
      input = { ...input, menuTheme: this.toStoredTheme(ctx.tenantId, input.menuTheme) };
    }

    const updated = await this.tenantRepo.updateTenant(ctx.tenantId, input);
    this.events.notifyTenant(ctx.tenantId, "tenant.updated");
    // Branches inherit the master's menu design, so their open menus refresh too.
    if (input.menuTheme !== undefined && !tenant.parentTenantId) {
      for (const branch of await this.tenantRepo.findBranches(ctx.tenantId)) {
        this.events.notifyTenant(branch.id, "tenant.updated");
      }
    }
    return updated;
  }

  /**
   * The client sends back the presigned URLs it was shown; store bare R2 keys,
   * and only keys under this tenant's branding folder so a theme can't point
   * at another tenant's objects.
   */
  private toStoredTheme(tenantId: string, theme: MenuTheme): MenuTheme {
    const { logoUrl, banners, ...rest } = theme;
    const own = (value?: string) => {
      const key = toImageKey(value);
      return key?.startsWith(`branding/${tenantId}/`) ? key : undefined;
    };
    return {
      ...rest,
      ...(own(logoUrl) && { logoUrl: own(logoUrl) }),
      ...(banners && {
        banners: banners
          .map((b) => ({ ...b, imageUrl: own(b.imageUrl) }))
          .filter((b): b is typeof b & { imageUrl: string } => !!b.imageUrl),
      }),
    };
  }

  async deleteTenant(ctx: UserContext, id: string) {
    assertGlobalScope(ctx);
    // Permission check now handled by route middleware

    const tenant = await this.tenantRepo.findTenantById(id);
    if (!tenant) {
      throw new AppError("Tenant not found", 404);
    }

    // A branch also owns roles and a copied catalog; deleteBranch removes those first.
    if (tenant.parentTenantId) return await this.tenantRepo.deleteBranch(id);
    return await this.tenantRepo.deleteTenant(id);
  }

  async deleteMyTenant(ctx: UserContext) {
    // Permission check now handled by route middleware

    if (!ctx.tenantId) {
      throw new AppError("Tenant context required", 400);
    }

    const tenant = await this.tenantRepo.findTenantById(ctx.tenantId);
    if (!tenant) {
      throw new AppError("Tenant not found", 404);
    }

    return await this.tenantRepo.deleteTenant(ctx.tenantId);
  }
}
