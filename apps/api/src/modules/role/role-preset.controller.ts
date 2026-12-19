import { Audit } from "../audit/audit.decorator";
import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { GlobalScopeGuard } from "../../common/guards/global-scope.guard";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import {
  type CreateRolePresetInput,
  createRolePresetSchema,
  type UpdateRolePresetInput,
  updateRolePresetSchema,
} from "./role-preset.schema";
import { RolePresetService } from "./role-preset.service";

/** Default roles for every tenant — super admins only. */
@Controller("role-presets")
@UseGuards(GlobalScopeGuard)
export class RolePresetController {
  constructor(private readonly presets: RolePresetService) {}

  @Get()
  @RequirePermissions("role-preset:list", "role-preset:manage")
  async list() {
    return { success: true, data: await this.presets.list() };
  }

  @Post()
  @RequirePermissions("role-preset:manage")
  @Audit("role_preset.create")
  async create(
    @Body(new ZodValidationPipe(createRolePresetSchema)) body: CreateRolePresetInput,
  ) {
    return { success: true, data: await this.presets.create(body) };
  }

  @Patch(":key")
  @RequirePermissions("role-preset:manage")
  @Audit("role_preset.update")
  async update(
    @Param("key") key: string,
    @Body(new ZodValidationPipe(updateRolePresetSchema)) body: UpdateRolePresetInput,
  ) {
    return { success: true, data: await this.presets.update(key, body) };
  }

  @Delete(":key")
  @RequirePermissions("role-preset:manage")
  @Audit("role_preset.delete")
  async remove(@Param("key") key: string) {
    await this.presets.remove(key);
    return { success: true, message: "Default role deleted" };
  }
}
