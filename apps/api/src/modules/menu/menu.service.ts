import { Injectable } from "@nestjs/common";
import { AppError } from "../../common/errors/app-error";
import { SessionEventsService } from "../../common/realtime/session-events.service";
import { deleteFromR2, toImageKey } from "../../common/lib/r2";
import type { UserContext } from "../../common/types/user-context";
import { assertTenantMatch } from "../../common/utils/assert-permission";
import { CategoryRepository } from "../category/category.repository";
import { TenantRepository } from "../tenant/tenant.repository";
import { MenuRepository } from "./menu.repository";
import type {
  BulkUpdateAvailabilityInput,
  CreateMenuInput,
  UpdateMenuInput,
} from "./menu.schema";

/** Our R2 images are stored as object keys; external URLs are kept as-is. */
const toStoredImage = (url: string) => toImageKey(url) ?? url;

import { SubscriptionService } from "../subscription/subscription.service";
@Injectable()
export class MenuService {
  constructor(
    private readonly menuRepo: MenuRepository,
    private readonly categoryRepo: CategoryRepository,
    private readonly tenantRepo: TenantRepository,
    private readonly events: SessionEventsService,
    private readonly subscriptions: SubscriptionService,
  ) {}

  /** Open guest QR menus refetch when the catalog changes. */
  private notify<T>(tenantId: string, result: T): T {
    this.events.notifyTenant(tenantId, "menu.updated");
    return result;
  }

  async listMenus(
    ctx: UserContext,
    filters?: {
      tenantId?: string;
      categoryId?: string;
      isAvailable?: boolean;
      search?: string;
      page?: number;
      limit?: number;
    },
  ) {
    // Permission check now handled by route middleware
    const queryFilters: {
      tenantId?: string;
      categoryId?: string;
      isAvailable?: boolean;
      search?: string;
    } = {};

    // For TENANT scope: always use their tenant (ignore any provided tenantId)
    if (ctx.scope === "TENANT") {
      if (!ctx.tenantId) {
        throw new AppError("Tenant context required", 400);
      }
      queryFilters.tenantId = ctx.tenantId;
    }
    // For GLOBAL scope: use filter tenantId if provided
    else if (filters?.tenantId) {
      queryFilters.tenantId = filters.tenantId;
    }

    if (filters?.categoryId) {
      queryFilters.categoryId = filters.categoryId;
    }

    if (filters?.isAvailable !== undefined) {
      queryFilters.isAvailable = filters.isAvailable;
    }

    if (filters?.search) {
      queryFilters.search = filters.search;
    }

    if (filters?.page !== undefined && filters?.limit !== undefined) {
      return await this.menuRepo.findMenusPaginated({
        ...queryFilters,
        page: filters.page,
        limit: filters.limit,
      });
    }

    return await this.menuRepo.findMenusByFilters(queryFilters);
  }

  async getMenusByTenant(ctx: UserContext, tenantId: string) {
    // Permission check now handled by route middleware
    if (ctx.scope === "TENANT") {
      if (!ctx.tenantId) {
        throw new AppError("Tenant context required", 400);
      }
      if (ctx.tenantId !== tenantId) {
        throw new AppError("You do not have access to this tenant", 403);
      }
    }

    const tenant = await this.tenantRepo.findTenantById(tenantId);
    if (!tenant) {
      throw new AppError("Tenant not found", 404);
    }

    return await this.menuRepo.findMenusByTenantId(tenantId);
  }

  async getMenusByCategory(ctx: UserContext, categoryId: string) {
    // Permission check now handled by route middleware
    const category = await this.categoryRepo.findCategoryById(categoryId);
    if (!category) {
      throw new AppError("Category not found", 404);
    }

    if (ctx.scope === "TENANT") {
      assertTenantMatch(ctx, category.tenantId);
    }

    return await this.menuRepo.findMenusByCategoryId(categoryId);
  }

  async getMenu(ctx: UserContext, id: string) {
    // Permission check now handled by route middleware
    const menu = await this.menuRepo.findMenuById(id);
    if (!menu) {
      throw new AppError("Menu not found", 404);
    }

    if (ctx.scope === "TENANT") {
      assertTenantMatch(ctx, menu.tenantId);
    }

    return menu;
  }

  async createMenu(ctx: UserContext, input: CreateMenuInput) {
    await this.subscriptions.assertWithinLimit(ctx, "maxMenus");
    // Permission check now handled by route middleware
    if (ctx.scope === "TENANT") {
      if (!ctx.tenantId) {
        throw new AppError("Tenant context required", 400);
      }
      if (input.tenantId !== ctx.tenantId) {
        throw new AppError("You can only create menus in your own tenant", 403);
      }
    }

    const tenant = await this.tenantRepo.findTenantById(input.tenantId);
    if (!tenant) {
      throw new AppError("Tenant not found", 404);
    }

    const category = await this.categoryRepo.findCategoryById(input.categoryId);
    if (!category) {
      throw new AppError("Category not found", 404);
    }

    if (category.tenantId !== input.tenantId) {
      throw new AppError(
        "Category does not belong to the specified tenant",
        400,
      );
    }

    const created = await this.menuRepo.createMenu({
      tenantId: input.tenantId,
      categoryId: input.categoryId,
      name: input.name,
      description: input.description,
      price: input.price,
      imageUrl: toStoredImage(input.imageUrl),
      isAvailable: input.isAvailable,
      isPopular: input.isPopular,
      badge: input.badge ?? null,
    });
    return this.notify(input.tenantId, created);
  }

  async updateMenu(ctx: UserContext, id: string, input: UpdateMenuInput) {
    // Permission check now handled by route middleware
    const menu = await this.menuRepo.findMenuById(id);
    if (!menu) {
      throw new AppError("Menu not found", 404);
    }

    if (ctx.scope === "TENANT") {
      assertTenantMatch(ctx, menu.tenantId);
    }

    if (input.categoryId) {
      const category = await this.categoryRepo.findCategoryById(
        input.categoryId,
      );
      if (!category) {
        throw new AppError("Category not found", 404);
      }
      if (category.tenantId !== menu.tenantId) {
        throw new AppError(
          "Category does not belong to the same tenant as the menu",
          400,
        );
      }
    }

    const imageUrl =
      input.imageUrl !== undefined ? toStoredImage(input.imageUrl) : undefined;
    const updated = await this.menuRepo.updateMenu(id, { ...input, imageUrl });

    // If the image was replaced, clean up the previous object in R2.
    // Best-effort: failures here are logged, not thrown.
    if (
      imageUrl !== undefined &&
      menu.imageUrl &&
      toStoredImage(menu.imageUrl) !== imageUrl &&
      // Branch menus are copied with the same image key; keep it while any
      // other menu row still points at it.
      (await this.menuRepo.countMenusByImage(toStoredImage(menu.imageUrl))) === 0
    ) {
      await deleteFromR2(menu.imageUrl);
    }

    return this.notify(menu.tenantId, updated);
  }

  async toggleAvailability(
    ctx: UserContext,
    id: string,
    isAvailable: boolean,
  ) {
    // Permission check now handled by route middleware
    const menu = await this.menuRepo.findMenuById(id);
    if (!menu) {
      throw new AppError("Menu not found", 404);
    }

    if (ctx.scope === "TENANT") {
      assertTenantMatch(ctx, menu.tenantId);
    }

    return this.notify(
      menu.tenantId,
      await this.menuRepo.updateMenu(id, { isAvailable }),
    );
  }

  async bulkUpdateAvailability(
    ctx: UserContext,
    input: BulkUpdateAvailabilityInput,
  ) {
    // Permission check now handled by route middleware
    const menus = await this.menuRepo.findMenusByIds(input.menuIds);

    if (menus.length !== input.menuIds.length) {
      throw new AppError("One or more menus not found", 404);
    }

    if (ctx.scope === "TENANT") {
      if (!ctx.tenantId) {
        throw new AppError("Tenant context required", 400);
      }

      const allBelongToTenant = menus.every(
        (menu) => menu.tenantId === ctx.tenantId,
      );
      if (!allBelongToTenant) {
        throw new AppError(
          "All menus must belong to your tenant for bulk operations",
          403,
        );
      }
    }

    const updated = await this.menuRepo.bulkUpdateAvailability(
      input.menuIds,
      input.isAvailable,
    );
    for (const tenantId of new Set(menus.map((m) => m.tenantId))) {
      this.events.notifyTenant(tenantId, "menu.updated");
    }
    return updated;
  }

  async deleteMenu(ctx: UserContext, id: string) {
    // Permission check now handled by route middleware
    const menu = await this.menuRepo.findMenuById(id);
    if (!menu) {
      throw new AppError("Menu not found", 404);
    }

    if (ctx.scope === "TENANT") {
      assertTenantMatch(ctx, menu.tenantId);
    }

    // Soft delete: the row stays (order history joins to it for the menu name)
    // but it disappears from every menu listing. The image is kept for the same
    // reason. Never fails on FK relations the way a hard delete did.
    return this.notify(menu.tenantId, await this.menuRepo.deleteMenu(id));
  }
}
