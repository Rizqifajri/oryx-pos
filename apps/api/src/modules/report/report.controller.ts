import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { GlobalScopeGuard } from "../../common/guards/global-scope.guard";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import {
  type InvoiceReportQuery,
  invoiceReportQuery,
  type OrderReportQuery,
  orderReportQuery,
  type SubscriptionReportQuery,
  subscriptionReportQuery,
  tenantHubQuery,
  type TenantReportQuery,
  tenantReportQuery,
  type TransactionReportQuery,
  transactionReportQuery,
  type UsageReportQuery,
  usageReportQuery,
} from "./report.schema";
import { ReportService } from "./report.service";

// The platform dashboard looks back at most 30 days; longer history is in the reports (one month at a time).
const overviewQuery = z.object({ days: z.coerce.number().int().min(1).max(30).default(30) });
const ok = <T>(data: T) => ({ success: true, data });

/** GLOBAL admins: platform reports. Each `/export` takes the same filters and returns { filename, csv, truncated }. */
@Controller("admin/reports")
@UseGuards(GlobalScopeGuard)
@RequirePermissions("report:view")
export class ReportController {
  constructor(private readonly service: ReportService) {}

  @Get("overview")
  async overview(@Query(new ZodValidationPipe(overviewQuery)) q: z.infer<typeof overviewQuery>) {
    return ok(await this.service.overview(q.days));
  }

  @Get("transactions")
  async transactions(@Query(new ZodValidationPipe(transactionReportQuery)) q: TransactionReportQuery) {
    return ok(await this.service.transactions(q));
  }

  @Get("transactions/export")
  @RequirePermissions("report:export")
  async transactionsCsv(@Query(new ZodValidationPipe(transactionReportQuery)) q: TransactionReportQuery) {
    return ok(await this.service.transactionsCsv(q));
  }

  @Get("orders")
  async orders(@Query(new ZodValidationPipe(orderReportQuery)) q: OrderReportQuery) {
    return ok(await this.service.orders(q));
  }

  @Get("orders/export")
  @RequirePermissions("report:export")
  async ordersCsv(@Query(new ZodValidationPipe(orderReportQuery)) q: OrderReportQuery) {
    return ok(await this.service.ordersCsv(q));
  }

  @Get("tenants")
  async tenants(@Query(new ZodValidationPipe(tenantReportQuery)) q: TenantReportQuery) {
    return ok(await this.service.tenants(q));
  }

  // Declared before tenants/:id so "export" is not taken for an id.
  @Get("tenants/export")
  @RequirePermissions("report:export")
  async tenantsCsv(@Query(new ZodValidationPipe(tenantReportQuery)) q: TenantReportQuery) {
    return ok(await this.service.tenantsCsv(q));
  }

  @Get("tenants/:id")
  async tenantHub(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Query(new ZodValidationPipe(tenantHubQuery)) q: z.infer<typeof tenantHubQuery>,
  ) {
    return ok(await this.service.tenantHub(id, q.from, q.to));
  }

  @Get("usage")
  async usage(@Query(new ZodValidationPipe(usageReportQuery)) q: UsageReportQuery) {
    return ok(await this.service.usage(q));
  }

  @Get("usage/export")
  @RequirePermissions("report:export")
  async usageCsv(@Query(new ZodValidationPipe(usageReportQuery)) q: UsageReportQuery) {
    return ok(await this.service.usageCsv(q));
  }

  @Get("subscriptions")
  async subscriptions(@Query(new ZodValidationPipe(subscriptionReportQuery)) q: SubscriptionReportQuery) {
    return ok(await this.service.subscriptions(q));
  }

  @Get("subscriptions/export")
  @RequirePermissions("report:export")
  async subscriptionsCsv(@Query(new ZodValidationPipe(subscriptionReportQuery)) q: SubscriptionReportQuery) {
    return ok(await this.service.subscriptionsCsv(q));
  }

  @Get("invoices")
  async invoices(@Query(new ZodValidationPipe(invoiceReportQuery)) q: InvoiceReportQuery) {
    return ok(await this.service.invoices(q));
  }

  @Get("invoices/export")
  @RequirePermissions("report:export")
  async invoicesCsv(@Query(new ZodValidationPipe(invoiceReportQuery)) q: InvoiceReportQuery) {
    return ok(await this.service.invoicesCsv(q));
  }
}
