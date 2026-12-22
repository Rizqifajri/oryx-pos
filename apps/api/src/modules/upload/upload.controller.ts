import { Body, Controller, Post, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { AppError } from "../../common/errors/app-error";
import { RequireFeature } from "../../common/decorators/require-feature.decorator";
import { GlobalScopeGuard } from "../../common/guards/global-scope.guard";
import type { UserContext } from "../../common/types/user-context";
import { UploadService } from "./upload.service";

const presignSchema = z.object({
  contentType: z.string().min(1),
  size: z.number().int().positive(),
});

@Controller("uploads")
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  // Returns a presigned PUT URL so the client uploads the image straight to R2;
  // the file never passes through this server.
  //
  // This validates with safeParse rather than the ZodValidationPipe on purpose:
  // the Express controller reported its own message for a bad body, and the
  // frontend surfaces `message` verbatim.
  @Post("menu")
  @RequirePermissions("menu:manage", "menu:create", "menu:update")
  async createMenuImageUpload(
    @CurrentUser() user: UserContext,
    @Body() body: unknown,
  ) {
    const parsed = presignSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("contentType and size are required", 400);
    }

    const data = await this.uploadService.createMenuImageUpload(
      user,
      parsed.data,
    );
    return { success: true, data };
  }

  @Post("avatar")
  async createAvatarUpload(
    @CurrentUser() user: UserContext,
    @Body() body: unknown,
  ) {
    const parsed = presignSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("contentType and size are required", 400);
    }

    const data = await this.uploadService.createAvatarUpload(
      user,
      parsed.data,
    );
    return { success: true, data };
  }

  @Post("branding")
  @RequirePermissions("tenant:manage-own")
  @RequireFeature("menu_design")
  async createBrandingUpload(
    @CurrentUser() user: UserContext,
    @Body() body: unknown,
  ) {
    const parsed = presignSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("contentType and size are required", 400);
    }

    const data = await this.uploadService.createBrandingUpload(
      user,
      parsed.data,
    );
    return { success: true, data };
  }

  @Post("invoice")
  @UseGuards(GlobalScopeGuard)
  @RequirePermissions("invoice:manage")
  async createInvoiceUpload(@Body() body: unknown) {
    const parsed = presignSchema.extend({ tenantId: z.string().uuid() }).safeParse(body);
    if (!parsed.success) {
      throw new AppError("tenantId, contentType and size are required", 400);
    }
    const { tenantId, ...input } = parsed.data;
    const data = await this.uploadService.createInvoiceUpload(tenantId, input);
    return { success: true, data };
  }

  @Post("attendance-selfie")
  @RequirePermissions("attendance:clock")
  async createAttendanceSelfieUpload(
    @CurrentUser() user: UserContext,
    @Body() body: unknown,
  ) {
    const parsed = presignSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError("contentType and size are required", 400);
    }

    const data = await this.uploadService.createAttendanceSelfieUpload(
      user,
      parsed.data,
    );
    return { success: true, data };
  }
}
