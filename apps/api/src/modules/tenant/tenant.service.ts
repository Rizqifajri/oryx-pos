import { Inject, Injectable } from "@nestjs/common";
import type { Db } from "@dio-sys-be/db";
import { AppError } from "../../common/errors/app-error";
import { SessionEventsService } from "../../common/realtime/session-events.service";
import type { UserContext } from "../../common/types/user-context";
import { assertGlobalScope } from "../../common/utils/assert-permission";
import { findFreeSlug, generateSlug } from "../../common/utils/slug";
import { DRIZZLE } from "../../database/database.module";
import { RoleRepository } from "../role/role.repository";
import { TenantRepository } from "./tenant.repository";
import type { CreateTenantInput, UpdateTenantInput } from "./tenant.schema";

@Injectable()
export class TenantService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly roleRepo: RoleRepository,
    private readonly tenantRepo: TenantRepository,
    private readonly events: SessionEventsService,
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
    return tenant;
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

    return await this.db.transaction(async (tx) => {
      const tenant = await this.tenantRepo.createTenant({ name: input.name, slug }, tx);
      await this.roleRepo.syncPresetRoles([tenant!.id], tx);
      return tenant;
    });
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

    const updated = await this.tenantRepo.updateTenant(ctx.tenantId, input);
    this.events.notifyTenant(ctx.tenantId, "tenant.updated");
    return updated;
  }

  async deleteTenant(ctx: UserContext, id: string) {
    assertGlobalScope(ctx);
    // Permission check now handled by route middleware

    const tenant = await this.tenantRepo.findTenantById(id);
    if (!tenant) {
      throw new AppError("Tenant not found", 404);
    }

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
