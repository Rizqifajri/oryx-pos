import { Inject, Injectable } from "@nestjs/common";
import type { Db } from "@dio-sys-be/db";
import { menus } from "@dio-sys-be/db/schema";
import { and, count, desc, eq, ilike, inArray, isNull } from "drizzle-orm";
import { DRIZZLE } from "../../database/database.module";

// Soft-deleted menus (deletedAt set) are hidden from every menu lookup.
const notDeleted = isNull(menus.deletedAt);

@Injectable()
export class MenuRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async findAllMenus() {
    return await this.db.select().from(menus).where(notDeleted);
  }

  async findMenusByTenantId(tenantId: string) {
    return await this.db
      .select()
      .from(menus)
      .where(and(eq(menus.tenantId, tenantId), notDeleted));
  }

  async findMenusByCategoryId(categoryId: string) {
    return await this.db
      .select()
      .from(menus)
      .where(and(eq(menus.categoryId, categoryId), notDeleted));
  }

  async findMenusByFilters(filters: {
    tenantId?: string;
    categoryId?: string;
    isAvailable?: boolean;
    search?: string;
  }) {
    const conditions = [notDeleted];

    if (filters.tenantId) {
      conditions.push(eq(menus.tenantId, filters.tenantId));
    }
    if (filters.categoryId) {
      conditions.push(eq(menus.categoryId, filters.categoryId));
    }
    if (filters.isAvailable !== undefined) {
      conditions.push(eq(menus.isAvailable, filters.isAvailable));
    }
    if (filters.search) {
      conditions.push(ilike(menus.name, `%${filters.search}%`));
    }

    return await this.db
      .select()
      .from(menus)
      .where(and(...conditions))
      .orderBy(desc(menus.createdAt));
  }

  async findMenusPaginated(filters: {
    tenantId?: string;
    categoryId?: string;
    isAvailable?: boolean;
    search?: string;
    page: number;
    limit: number;
  }) {
    const conditions = [notDeleted];

    if (filters.tenantId) {
      conditions.push(eq(menus.tenantId, filters.tenantId));
    }
    if (filters.categoryId) {
      conditions.push(eq(menus.categoryId, filters.categoryId));
    }
    if (filters.isAvailable !== undefined) {
      conditions.push(eq(menus.isAvailable, filters.isAvailable));
    }
    if (filters.search) {
      conditions.push(ilike(menus.name, `%${filters.search}%`));
    }

    const whereClause = and(...conditions);
    const offset = (filters.page - 1) * filters.limit;

    const [items, [totalRow]] = await Promise.all([
      this.db
        .select()
        .from(menus)
        .where(whereClause)
        .orderBy(desc(menus.createdAt))
        .limit(filters.limit)
        .offset(offset),
      this.db.select({ total: count() }).from(menus).where(whereClause),
    ]);

    const total = Number(totalRow?.total ?? 0);
    const totalPages = Math.ceil(total / filters.limit) || 1;

    return {
      items,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages,
      },
    };
  }

  async findMenuById(id: string) {
    const result = await this.db
      .select()
      .from(menus)
      .where(and(eq(menus.id, id), notDeleted))
      .limit(1);
    return result[0] || null;
  }

  async findMenusByIds(ids: string[]) {
    return await this.db
      .select()
      .from(menus)
      .where(and(inArray(menus.id, ids), notDeleted));
  }

  async createMenu(data: {
    tenantId: string;
    categoryId: string;
    name: string;
    description: string;
    price: number;
    imageUrl: string;
    isAvailable: boolean;
    isPopular?: boolean;
    badge?: string | null;
  }) {
    const result = await this.db.insert(menus).values(data).returning();
    return result[0];
  }

  async updateMenu(
    id: string,
    data: {
      categoryId?: string;
      name?: string;
      description?: string;
      price?: number;
      imageUrl?: string;
      isAvailable?: boolean;
      isPopular?: boolean;
      badge?: string | null;
    },
  ) {
    const result = await this.db
      .update(menus)
      .set(data)
      .where(eq(menus.id, id))
      .returning();
    return result[0] || null;
  }

  async bulkUpdateAvailability(menuIds: string[], isAvailable: boolean) {
    const result = await this.db
      .update(menus)
      .set({ isAvailable })
      .where(inArray(menus.id, menuIds))
      .returning();
    return result;
  }

  /** Counts every menu row (soft-deleted too) still using this image value. */
  async countMenusByImage(imageUrl: string) {
    const [row] = await this.db
      .select({ n: count() })
      .from(menus)
      .where(eq(menus.imageUrl, imageUrl));
    return row?.n ?? 0;
  }

  /** Soft-deletes a menu by stamping deletedAt; the row is preserved. */
  async deleteMenu(id: string) {
    const result = await this.db
      .update(menus)
      .set({ deletedAt: new Date() })
      .where(and(eq(menus.id, id), isNull(menus.deletedAt)))
      .returning();
    return result[0] || null;
  }
}
