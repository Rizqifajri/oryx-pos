import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { AppController } from "./app.controller";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard";
import { PermissionsGuard } from "./common/guards/permissions.guard";
import { SubscriptionGuard } from "./common/guards/subscription.guard";
import { SignImageUrlsInterceptor } from "./common/interceptors/sign-image-urls.interceptor";
import { DatabaseModule } from "./database/database.module";
import { RepositoriesModule } from "./database/repositories.module";
import { AuthModule } from "./modules/auth/auth.module";
import { CategoryModule } from "./modules/category/category.module";
import { CustomerModule } from "./modules/customer/customer.module";
import { MenuModule } from "./modules/menu/menu.module";
import { OrderModule } from "./modules/order/order.module";
import { PaymentModule } from "./modules/payment/payment.module";
import { PermissionModule } from "./modules/permission/permission.module";
import { RoleModule } from "./modules/role/role.module";
import { RealtimeModule } from "./common/realtime/session-events.service";
import { TableModule } from "./modules/table/table.module";
import { TableSessionModule } from "./modules/table-session/table-session.module";
import { TenantModule } from "./modules/tenant/tenant.module";
import { TransactionModule } from "./modules/transaction/transaction.module";
import { UploadModule } from "./modules/upload/upload.module";
import { UserModule } from "./modules/user/user.module";
import { FeedbackModule } from "./modules/feedback/feedback.module";
import { EmailModule } from "./modules/email/email.module";
import { AttendanceModule } from "./modules/attendance/attendance.module";
import { SubscriptionModule } from "./modules/subscription/subscription.module";
import { ReportModule } from "./modules/report/report.module";
import { AuditModule } from "./modules/audit/audit.module";
import { AuditInterceptor } from "./modules/audit/audit.interceptor";

@Module({
  imports: [
    DatabaseModule,
    RepositoriesModule,
    RealtimeModule,
    EmailModule,
    SubscriptionModule,
    // Same order the Express app mounted its routers in.
    AuthModule,
    TenantModule,
    RoleModule,
    PermissionModule,
    UserModule,
    CategoryModule,
    MenuModule,
    TableModule,
    CustomerModule,
    OrderModule,
    TransactionModule,
    PaymentModule,
    UploadModule,
    TableSessionModule,
    FeedbackModule,
    AttendanceModule,
    ReportModule,
    AuditModule,
  ],
  controllers: [AppController],
  providers: [
    // Order matters: JwtAuthGuard populates request.user, which
    // PermissionsGuard then reads. This mirrors the Express middleware chain
    // `authenticate -> requirePermission(...)`.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    // Feature lock + read-only after the subscription ends; needs request.user.
    { provide: APP_GUARD, useClass: SubscriptionGuard },
    { provide: APP_INTERCEPTOR, useClass: SignImageUrlsInterceptor },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AppModule {}
