import { type CallHandler, type ExecutionContext, Injectable, Logger, type NestInterceptor } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { tap, type Observable } from "rxjs";
import type { RequestWithUser } from "../../common/types/request-with-user";
import { AUDIT_KEY, type AuditMeta } from "./audit.decorator";
import { redact } from "./audit.lib";
import { AuditRepository } from "./audit.repository";

/** Writes an admin_audit_logs row after a successful @Audit route called by a GLOBAL admin. */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly repo: AuditRepository,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const meta = this.reflector.get<AuditMeta | undefined>(AUDIT_KEY, context.getHandler());
    const req = context.switchToHttp().getRequest<RequestWithUser>();
    if (!meta || req.user?.scope !== "GLOBAL") return next.handle();

    return next.handle().pipe(
      tap((response) => {
        const result = (response as { data?: Record<string, any> } | undefined)?.data;
        const params = req.params as Record<string, string | undefined>;
        void this.record(req.user!.userId, meta, params, req.body, result);
      }),
    );
  }

  private async record(userId: string, meta: AuditMeta, params: Record<string, string | undefined>, body: unknown, result: Record<string, any> | undefined) {
    // The change already happened; a failed log entry must not turn it into an error.
    try {
      const isDelete = meta.action.endsWith(".delete");
      const tenantId = meta.tenant?.(params, result) ?? null;
      await this.repo.insert({
        actorId: userId,
        actorEmail: await this.repo.findEmail(userId),
        action: meta.action,
        // A deleted master tenant has no row left to reference.
        tenantId: isDelete && tenantId === params.id ? null : tenantId,
        targetId: params.id ?? params.key ?? params.tenantId ?? result?.id ?? null,
        details: redact({ name: result?.name, ...(body && typeof body === "object" ? body : {}) }) as Record<string, unknown>,
      });
    } catch (error) {
      this.logger.warn(`audit log failed for ${meta.action}: ${(error as Error).message}`);
    }
  }
}
