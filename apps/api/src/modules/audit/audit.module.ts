import { Global, Module } from "@nestjs/common";
import { AuditController } from "./audit.controller";
import { AuditInterceptor } from "./audit.interceptor";
import { AuditRepository } from "./audit.repository";

// Global: AuditInterceptor is an APP_INTERCEPTOR.
@Global()
@Module({
  controllers: [AuditController],
  providers: [AuditRepository, AuditInterceptor],
  exports: [AuditRepository, AuditInterceptor],
})
export class AuditModule {}
