import { Audit, tenantField } from "../audit/audit.decorator";
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import type { UserContext } from "../../common/types/user-context";
import {
  type CreateUserInput,
  createUserSchema,
  type SetUserPermissionsInput,
  setUserPermissionsSchema,
  type UpdateUserInput,
  updateUserSchema,
} from "./user.schema";
import { UserService } from "./user.service";

@Controller("users")
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  @RequirePermissions("user:list")
  async listUsers(@CurrentUser() user: UserContext) {
    const users = await this.userService.listUsers(user);
    return {
      success: true,
      data: users,
    };
  }

  @Get("tenant/:tenantId")
  @RequirePermissions("user:list")
  async getUsersByTenant(
    @CurrentUser() user: UserContext,
    @Param("tenantId") tenantId: string,
  ) {
    const users = await this.userService.getUsersByTenant(user, tenantId);
    return {
      success: true,
      data: users,
    };
  }

  @Get(":id")
  @RequirePermissions("user:view")
  async getUser(@CurrentUser() user: UserContext, @Param("id") id: string) {
    const result = await this.userService.getUser(user, id);
    return {
      success: true,
      data: result,
    };
  }

  @Post()
  @Audit("user.create", tenantField)
  @RequirePermissions("user:manage", "user:create")
  async createUser(
    @CurrentUser() user: UserContext,
    @Body(new ZodValidationPipe(createUserSchema)) body: CreateUserInput,
  ) {
    const result = await this.userService.createUser(user, body);
    return {
      success: true,
      data: result,
    };
  }

  @Patch(":id")
  @Audit("user.update", tenantField)
  @RequirePermissions("user:manage", "user:update")
  async updateUser(
    @CurrentUser() user: UserContext,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateUserSchema)) body: UpdateUserInput,
  ) {
    const result = await this.userService.updateUser(user, id, body);
    return {
      success: true,
      data: result,
    };
  }

  @Post(":id/resend-invite")
  @RequirePermissions("user:manage", "user:create", "user:update")
  async resendInvite(@CurrentUser() user: UserContext, @Param("id") id: string) {
    const data = await this.userService.resendInvite(user, id);
    return {
      success: true,
      data,
      message: data.emailSent
        ? "Invitation email sent"
        : "Invite link generated (email delivery unavailable)",
    };
  }

  @Get(":id/permissions")
  @RequirePermissions("user:view")
  async getPermissions(@CurrentUser() user: UserContext, @Param("id", new ParseUUIDPipe()) id: string) {
    return { success: true, data: await this.userService.getPermissions(user, id) };
  }

  @Put(":id/permissions")
  @Audit("user.permissions")
  @RequirePermissions("user:manage", "user:update")
  async setPermissions(
    @CurrentUser() user: UserContext,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(setUserPermissionsSchema)) body: SetUserPermissionsInput,
  ) {
    return { success: true, data: await this.userService.setPermissions(user, id, body) };
  }

  @Post(":id/suspend")
  @Audit("user.suspend", tenantField)
  @RequirePermissions("user:manage", "user:update")
  async suspend(@CurrentUser() user: UserContext, @Param("id", new ParseUUIDPipe()) id: string) {
    return { success: true, data: await this.userService.suspendUser(user, id), message: "User suspended" };
  }

  @Post(":id/reactivate")
  @Audit("user.reactivate", tenantField)
  @RequirePermissions("user:manage", "user:update")
  async reactivate(@CurrentUser() user: UserContext, @Param("id", new ParseUUIDPipe()) id: string) {
    return { success: true, data: await this.userService.reactivateUser(user, id), message: "User reactivated" };
  }

  @Post(":id/sign-out")
  @Audit("user.sign_out")
  @RequirePermissions("user:manage", "user:update")
  async signOut(@CurrentUser() user: UserContext, @Param("id", new ParseUUIDPipe()) id: string) {
    await this.userService.signOutUser(user, id);
    return { success: true, message: "User signed out everywhere" };
  }

  @Delete(":id")
  @Audit("user.delete", tenantField)
  @RequirePermissions("user:manage", "user:delete")
  async deleteUser(@CurrentUser() user: UserContext, @Param("id") id: string) {
    await this.userService.deleteUser(user, id);
    return {
      success: true,
      message: "User deleted successfully",
    };
  }
}
