import { Inject, Injectable } from "@nestjs/common";
import type { Db } from "@dio-sys-be/db";
import { adminAuditLogs, tenants, users } from "@dio-sys-be/db/schema";
import { and, count, desc, eq, gte, lt, sql } from "drizzle-orm";
import { DRIZZLE } from "../../database/database.module";

export type AuditFilters = { from: string; to: string; tenantId?: string; action?: string; page: number; limit: number };

@Injectable()
export class AuditRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async insert(row: typeof adminAuditLogs.$inferInsert) {
    await this.db.insert(adminAuditLogs).values(row);
  }

  async findEmail(userId: string) {
    const [row] = await this.db.select({ email: users.email }).from(users).where(eq(users.id, userId));
    return row?.email ?? null;
  }

  async list(f: AuditFilters) {
    const where = and(
      gte(adminAuditLogs.createdAt, sql`${f.from}::date`),
      lt(adminAuditLogs.createdAt, sql`${f.to}::date + 1`),
      f.tenantId ? eq(adminAuditLogs.tenantId, f.tenantId) : undefined,
      f.action ? sql`${adminAuditLogs.action} like ${`${f.action}%`}` : undefined,
    );
    const [rows, [total]] = await Promise.all([
      this.db
        .select({
          id: adminAuditLogs.id,
          createdAt: adminAuditLogs.createdAt,
          action: adminAuditLogs.action,
          actorEmail: adminAuditLogs.actorEmail,
          tenantId: adminAuditLogs.tenantId,
          tenantName: tenants.name,
          targetId: adminAuditLogs.targetId,
          details: adminAuditLogs.details,
        })
        .from(adminAuditLogs)
        .leftJoin(tenants, eq(tenants.id, adminAuditLogs.tenantId))
        .where(where)
        .orderBy(desc(adminAuditLogs.createdAt))
        .limit(f.limit)
        .offset((f.page - 1) * f.limit),
      this.db.select({ n: count() }).from(adminAuditLogs).where(where),
    ]);
    return { rows, total: total!.n };
  }
}
