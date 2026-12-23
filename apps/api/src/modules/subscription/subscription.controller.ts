import { Audit, tenantField, tenantParam } from "../audit/audit.decorator";
import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { AllowWhenReadOnly } from "../../common/decorators/require-feature.decorator";
import { GlobalScopeGuard } from "../../common/guards/global-scope.guard";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import type { UserContext } from "../../common/types/user-context";
import {
  type CreateInvoiceInput,
  createInvoiceSchema,
  type CreateRequestInput,
  createRequestSchema,
  type PlanInput,
  planSchema,
  type UpdateInvoiceInput,
  updateInvoiceSchema,
  updatePlanSchema,
  type UpdateRequestInput,
  updateRequestSchema,
  type UpdateSubscriptionInput,
  updateSubscriptionSchema,
} from "./subscription.schema";
import { SubscriptionService } from "./subscription.service";

/** Plan cards on the registration page. */
@Controller("public")
export class PublicPlansController {
  constructor(private readonly service: SubscriptionService) {}

  @Public()
  @Get("plans")
  async listPublicPlans() {
    return { success: true, data: await this.service.listPlans(true) };
  }
}

/** The signed-in tenant's own subscription. */
@Controller("subscription")
export class SubscriptionController {
  constructor(private readonly service: SubscriptionService) {}

  @Get()
  @RequirePermissions("tenant:manage-own")
  async getMine(@CurrentUser() user: UserContext) {
    return { success: true, data: await this.service.getMySubscription(user) };
  }

  // Still allowed when read-only: asking to renew is how a tenant gets out of it.
  @Post("requests")
  @RequirePermissions("tenant:manage-own")
  @AllowWhenReadOnly()
  async createRequest(
    @CurrentUser() user: UserContext,
    @Body(new ZodValidationPipe(createRequestSchema)) body: CreateRequestInput,
  ) {
    return { success: true, data: await this.service.createRequest(user, body) };
  }

  @Get("invoices/:id/file")
  @RequirePermissions("tenant:manage-own")
  async invoiceFile(@CurrentUser() user: UserContext, @Param("id") id: string) {
    return { success: true, data: await this.service.getInvoiceFile(user, id) };
  }
}

/** GLOBAL admins: plan catalog, tenant subscriptions, requests and invoices. */
@Controller("admin")
@UseGuards(GlobalScopeGuard)
export class SubscriptionAdminController {
  constructor(private readonly service: SubscriptionService) {}

  @Get("plans")
  @RequirePermissions("plan:list", "plan:manage")
  async listPlans() {
    return { success: true, data: await this.service.listPlans(false) };
  }

  @Post("plans")
  @RequirePermissions("plan:manage")
  @Audit("plan.create")
  async createPlan(@Body(new ZodValidationPipe(planSchema)) body: PlanInput) {
    return { success: true, data: await this.service.createPlan(body) };
  }

  @Patch("plans/:id")
  @RequirePermissions("plan:manage")
  @Audit("plan.update")
  async updatePlan(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updatePlanSchema)) body: Partial<PlanInput>,
  ) {
    return { success: true, data: await this.service.updatePlan(id, body) };
  }

  @Get("subscriptions")
  @RequirePermissions("subscription:list", "subscription:manage")
  async listSubscriptions() {
    return { success: true, data: await this.service.listSubscriptions() };
  }

  @Get("subscriptions/:tenantId")
  @RequirePermissions("subscription:list", "subscription:manage")
  async getSubscription(@Param("tenantId") tenantId: string) {
    return { success: true, data: await this.service.getSubscriptionDetail(tenantId) };
  }

  @Patch("subscriptions/:tenantId")
  @RequirePermissions("subscription:manage")
  @Audit("subscription.update", tenantParam)
  async updateSubscription(
    @Param("tenantId") tenantId: string,
    @Body(new ZodValidationPipe(updateSubscriptionSchema)) body: UpdateSubscriptionInput,
  ) {
    return { success: true, data: await this.service.updateSubscription(tenantId, body) };
  }

  @Post("subscriptions/:tenantId/invoices")
  @RequirePermissions("invoice:manage")
  @Audit("invoice.create", tenantParam)
  async createInvoice(
    @Param("tenantId") tenantId: string,
    @Body(new ZodValidationPipe(createInvoiceSchema)) body: CreateInvoiceInput,
  ) {
    return { success: true, data: await this.service.createInvoice(tenantId, body) };
  }

  @Patch("invoices/:id")
  @RequirePermissions("invoice:manage")
  @Audit("invoice.update", tenantField)
  async updateInvoice(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateInvoiceSchema)) body: UpdateInvoiceInput,
  ) {
    return { success: true, data: await this.service.updateInvoice(id, body) };
  }

  @Get("subscription-requests")
  @RequirePermissions("subscription:list", "subscription:manage")
  async listRequests(@Query("status") status?: string) {
    return { success: true, data: await this.service.listRequests(status || undefined) };
  }

  @Patch("subscription-requests/:id")
  @RequirePermissions("subscription:manage")
  @Audit("request.update", tenantField)
  async updateRequest(
    @CurrentUser() user: UserContext,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateRequestSchema)) body: UpdateRequestInput,
  ) {
    return { success: true, data: await this.service.updateRequest(user, id, body) };
  }
}
