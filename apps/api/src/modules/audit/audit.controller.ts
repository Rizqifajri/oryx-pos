import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { GlobalScopeGuard } from "../../common/guards/global-scope.guard";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { pageShape, withRange } from "../report/report.schema";
import { AuditRepository } from "./audit.repository";

const auditQuery = withRange({
  tenantId: z.string().uuid().optional(),
  action: z.string().trim().max(60).optional(),
  ...pageShape,
});

@Controller("admin/audit-logs")
@UseGuards(GlobalScopeGuard)
@RequirePermissions("audit:list")
export class AuditController {
  constructor(private readonly repo: AuditRepository) {}

  @Get()
  async list(@Query(new ZodValidationPipe(auditQuery)) query: z.infer<typeof auditQuery>) {
    const { rows, total } = await this.repo.list(query);
    return { success: true, data: { rows, total, page: query.page, limit: query.limit } };
  }
}
