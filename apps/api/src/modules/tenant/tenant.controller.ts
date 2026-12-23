import { Audit, tenantOf } from "../audit/audit.decorator";
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { RequireFeature } from "../../common/decorators/require-feature.decorator";
import { GlobalScopeGuard } from "../../common/guards/global-scope.guard";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import type { UserContext } from "../../common/types/user-context";
import { BranchService } from "./branch.service";
import {
  type MoveUserInput,
  moveUserSchema,
  type BranchAccessInput,
  branchAccessSchema,
  type PushMenuInput,
  pushMenuSchema,
  type CreateBranchInput,
  createBranchSchema,
  type CreateTenantInput,
  createTenantSchema,
  type UpdateTenantInput,
  updateTenantSchema,
} from "./tenant.schema";
import { TenantService } from "./tenant.service";

@Controller("tenants")
export class TenantController {
  constructor(
    private readonly tenantService: TenantService,
    private readonly branchService: BranchService,
  ) {}

  // List tenants - accessible by both GLOBAL and TENANT scoped users
  // GLOBAL users see all tenants, TENANT users see only their own
  @Get()
  @RequirePermissions("tenant:list")
  async listTenants(@CurrentUser() user: UserContext) {
    const tenants = await this.tenantService.listTenants(user);
    return {
      success: true,
      data: tenants,
    };
  }

  // The three /me routes must be declared before their /:id siblings or "me"
  // would be captured as an id.
  @Get("me")
  // requirePermission("tenant:view") is intentionally not applied — it was
  // commented out in tenant.routes.ts.
  async getMyTenant(@CurrentUser() user: UserContext) {
    const tenant = await this.tenantService.getMyTenant(user);
    return {
      success: true,
      data: tenant,
    };
  }

  @Patch("me")
  @RequirePermissions("tenant:manage-own")
  async updateMyTenant(
    @CurrentUser() user: UserContext,
    @Body(new ZodValidationPipe(updateTenantSchema)) body: UpdateTenantInput,
  ) {
    const tenant = await this.tenantService.updateMyTenant(user, body);
    return {
      success: true,
      data: tenant,
    };
  }

  @Delete("me")
  @RequirePermissions("tenant:manage-own")
  async deleteMyTenant(@CurrentUser() user: UserContext) {
    await this.tenantService.deleteMyTenant(user);
    return {
      success: true,
      message: "Tenant deleted successfully",
    };
  }

  // Branches of the caller's master tenant. Declared before /:id for the same
  // reason as /me.
  @Get("branches")
  @RequireFeature("branches")
  @RequirePermissions("branch:list", "branch:manage")
  async listBranches(@CurrentUser() user: UserContext) {
    return {
      success: true,
      data: await this.branchService.listBranches(user),
    };
  }

  @Get("branches/summary")
  @RequireFeature("branches")
  @RequirePermissions("branch:list", "branch:manage")
  async branchSummary(@CurrentUser() user: UserContext) {
    return { success: true, data: await this.branchService.summary(user) };
  }

  @Get("branches/:id")
  @RequireFeature("branches")
  @RequirePermissions("branch:list", "branch:manage")
  async getBranch(@CurrentUser() user: UserContext, @Param("id", new ParseUUIDPipe()) id: string) {
    return { success: true, data: await this.branchService.getBranch(user, id) };
  }

  @Post("branches/:id/deactivate")
  @RequireFeature("branches")
  @RequirePermissions("branch:manage")
  async deactivateBranch(@CurrentUser() user: UserContext, @Param("id", new ParseUUIDPipe()) id: string) {
    return { success: true, data: await this.branchService.deactivateBranch(user, id), message: "Branch deactivated" };
  }

  @Post("branches/:id/reactivate")
  @RequireFeature("branches")
  @RequirePermissions("branch:manage")
  async reactivateBranch(@CurrentUser() user: UserContext, @Param("id", new ParseUUIDPipe()) id: string) {
    return { success: true, data: await this.branchService.reactivateBranch(user, id), message: "Branch reactivated" };
  }

  @Post("branches/push-menu")
  @RequireFeature("branches")
  @RequirePermissions("branch:manage")
  async pushMenu(
    @CurrentUser() user: UserContext,
    @Body(new ZodValidationPipe(pushMenuSchema)) body: PushMenuInput,
  ) {
    return { success: true, data: await this.branchService.pushMenu(user, body) };
  }

  @Get("branches/access/:userId")
  @RequireFeature("branches")
  @RequirePermissions("branch:manage")
  async getUserBranches(
    @CurrentUser() user: UserContext,
    @Param("userId") userId: string,
  ) {
    return {
      success: true,
      data: await this.branchService.getUserBranches(user, userId),
    };
  }

  @Patch("branches/move-user/:userId")
  @RequireFeature("branches")
  @RequirePermissions("branch:manage")
  async moveUser(
    @CurrentUser() user: UserContext,
    @Param("userId") userId: string,
    @Body(new ZodValidationPipe(moveUserSchema)) body: MoveUserInput,
  ) {
    return {
      success: true,
      data: await this.branchService.moveUser(user, userId, body),
    };
  }

  @Patch("branches/access/:userId")
  @RequireFeature("branches")
  @RequirePermissions("branch:manage")
  async setUserBranches(
    @CurrentUser() user: UserContext,
    @Param("userId") userId: string,
    @Body(new ZodValidationPipe(branchAccessSchema)) body: BranchAccessInput,
  ) {
    return {
      success: true,
      data: await this.branchService.setUserBranches(user, userId, body.tenantIds),
    };
  }

  @Post("branches")
  @RequireFeature("branches")
  @RequirePermissions("branch:manage")
  async createBranch(
    @CurrentUser() user: UserContext,
    @Body(new ZodValidationPipe(createBranchSchema)) body: CreateBranchInput,
  ) {
    return {
      success: true,
      data: await this.branchService.createBranch(user, body),
    };
  }

  @Patch("branches/:id")
  @RequireFeature("branches")
  @RequirePermissions("branch:manage")
  async updateBranch(
    @CurrentUser() user: UserContext,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateTenantSchema)) body: UpdateTenantInput,
  ) {
    return {
      success: true,
      data: await this.branchService.updateBranch(user, id, body),
    };
  }

  @Delete("branches/:id")
  @RequireFeature("branches")
  @RequirePermissions("branch:manage")
  async deleteBranch(@CurrentUser() user: UserContext, @Param("id") id: string) {
    await this.branchService.deleteBranch(user, id);
    return {
      success: true,
      message: "Branch deleted successfully",
    };
  }

  // GLOBAL-only operations
  @Get(":id")
  @UseGuards(GlobalScopeGuard)
  @RequirePermissions("tenant:manage", "tenant:view")
  async getTenant(
    @CurrentUser() user: UserContext,
    @Param("id") id: string,
  ) {
    const tenant = await this.tenantService.getTenant(user, id);
    return {
      success: true,
      data: tenant,
    };
  }

  @Post()
  @UseGuards(GlobalScopeGuard)
  @RequirePermissions("tenant:manage", "tenant:create")
  @Audit("tenant.create", tenantOf)
  async createTenant(
    @CurrentUser() user: UserContext,
    @Body(new ZodValidationPipe(createTenantSchema)) body: CreateTenantInput,
  ) {
    const tenant = await this.tenantService.createTenant(user, body);
    return {
      success: true,
      data: tenant,
    };
  }

  @Patch(":id")
  @UseGuards(GlobalScopeGuard)
  @RequirePermissions("tenant:manage", "tenant:update")
  @Audit("tenant.update", tenantOf)
  async updateTenant(
    @CurrentUser() user: UserContext,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateTenantSchema)) body: UpdateTenantInput,
  ) {
    const tenant = await this.tenantService.updateTenant(user, id, body);
    return {
      success: true,
      data: tenant,
    };
  }

  @Delete(":id")
  @UseGuards(GlobalScopeGuard)
  @RequirePermissions("tenant:manage", "tenant:delete")
  @Audit("tenant.delete", tenantOf)
  async deleteTenant(
    @CurrentUser() user: UserContext,
    @Param("id") id: string,
  ) {
    const tenant = await this.tenantService.deleteTenant(user, id);
    return {
      success: true,
      message: "Tenant deleted successfully",
      data: tenant,
    };
  }
}
