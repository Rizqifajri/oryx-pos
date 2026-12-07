import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { RequireFeature } from "../../common/decorators/require-feature.decorator";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import type { UserContext } from "../../common/types/user-context";
import {
  adjustSessionSchema,
  assignShiftSchema,
  clockActionSchema,
  createShiftSchema,
  listSessionsQuerySchema,
  registerPasskeySchema,
  updateSettingsSchema,
  type AdjustSessionInput,
  type AssignShiftInput,
  type ClockActionInput,
  type CreateShiftInput,
  type ListSessionsQuery,
  type RegisterPasskeyInput,
  type UpdateSettingsInput,
} from "./attendance.schema";
import { AttendanceService } from "./attendance.service";

@RequireFeature("attendance")
@Controller("attendance")
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get("passkeys")
  @RequirePermissions("attendance:clock")
  async getPasskeys(
    @CurrentUser() user: UserContext,
    @Headers("origin") origin?: string,
    @Query("mode") mode?: string,
  ) {
    const data = await this.attendanceService.getPasskeysOverview(
      user,
      origin,
      mode,
    );
    return { success: true, data };
  }

  @Post("passkeys")
  @RequirePermissions("attendance:clock")
  async registerPasskey(
    @CurrentUser() user: UserContext,
    @Body(new ZodValidationPipe(registerPasskeySchema))
    body: RegisterPasskeyInput,
    @Headers("origin") origin?: string,
  ) {
    const data = await this.attendanceService.registerPasskey(
      user,
      body,
      origin,
    );
    return { success: true, data };
  }

  @Delete("passkeys/:id")
  @RequirePermissions("attendance:clock", "attendance:manage")
  async deletePasskey(
    @CurrentUser() user: UserContext,
    @Param("id") id: string,
  ) {
    await this.attendanceService.deletePasskey(user, id);
    return { success: true, data: null };
  }

  @Get("settings")
  @RequirePermissions("attendance:clock", "attendance:list")
  async getSettings(@CurrentUser() user: UserContext) {
    const data = await this.attendanceService.getSettings(user);
    return { success: true, data };
  }

  @Put("settings")
  @RequirePermissions("attendance:manage")
  async updateSettings(
    @CurrentUser() user: UserContext,
    @Body(new ZodValidationPipe(updateSettingsSchema))
    body: UpdateSettingsInput,
  ) {
    const data = await this.attendanceService.updateSettings(user, body);
    return { success: true, data };
  }

  @Get("shifts")
  @RequirePermissions("shift:list", "attendance:clock")
  async listShifts(@CurrentUser() user: UserContext) {
    const data = await this.attendanceService.listShifts(user);
    return { success: true, data };
  }

  @Post("shifts")
  @RequirePermissions("shift:manage")
  async createShift(
    @CurrentUser() user: UserContext,
    @Body(new ZodValidationPipe(createShiftSchema)) body: CreateShiftInput,
  ) {
    const data = await this.attendanceService.createShift(user, body);
    return { success: true, data };
  }

  @Post("shifts/assign")
  @RequirePermissions("shift:manage")
  async assignShift(
    @CurrentUser() user: UserContext,
    @Body(new ZodValidationPipe(assignShiftSchema)) body: AssignShiftInput,
  ) {
    const data = await this.attendanceService.assignShift(user, body);
    return { success: true, data };
  }

  @Delete("shifts/:id")
  @RequirePermissions("shift:manage")
  async deleteShift(
    @CurrentUser() user: UserContext,
    @Param("id") id: string,
  ) {
    const data = await this.attendanceService.deleteShift(user, id);
    return { success: true, data };
  }

  @Post("clock-in")
  @RequirePermissions("attendance:clock")
  async clockIn(
    @CurrentUser() user: UserContext,
    @Body(new ZodValidationPipe(clockActionSchema)) body: ClockActionInput,
    @Headers("origin") origin?: string,
  ) {
    const data = await this.attendanceService.clockIn(user, body, origin);
    return { success: true, data };
  }

  @Post("break-start")
  @RequirePermissions("attendance:clock")
  async breakStart(@CurrentUser() user: UserContext) {
    const data = await this.attendanceService.breakStart(user);
    return { success: true, data };
  }

  @Post("break-end")
  @RequirePermissions("attendance:clock")
  async breakEnd(@CurrentUser() user: UserContext) {
    const data = await this.attendanceService.breakEnd(user);
    return { success: true, data };
  }

  @Post("clock-out")
  @RequirePermissions("attendance:clock")
  async clockOut(
    @CurrentUser() user: UserContext,
    @Body(new ZodValidationPipe(clockActionSchema)) body: ClockActionInput,
    @Headers("origin") origin?: string,
  ) {
    const data = await this.attendanceService.clockOut(user, body, origin);
    return { success: true, data };
  }

  @Get("sessions")
  @RequirePermissions("attendance:clock", "attendance:list")
  async listSessions(
    @CurrentUser() user: UserContext,
    @Query(new ZodValidationPipe(listSessionsQuerySchema))
    query: ListSessionsQuery,
  ) {
    const data = await this.attendanceService.listSessions(user, query);
    return { success: true, data };
  }

  @Patch("sessions/:id")
  @RequirePermissions("attendance:manage")
  async adjustSession(
    @CurrentUser() user: UserContext,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(adjustSessionSchema)) body: AdjustSessionInput,
  ) {
    const data = await this.attendanceService.adjustSession(user, id, body);
    return { success: true, data };
  }
}
