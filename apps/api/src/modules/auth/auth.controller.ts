import { Body, Controller, Get, HttpCode, Patch, Post } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import type { UserContext } from "../../common/types/user-context";
import { AuthService } from "./auth.service";
import {
  type ChangePasswordInput,
  changePasswordSchema,
  type ForgotPasswordInput,
  forgotPasswordSchema,
  type LoginInput,
  loginSchema,
  type RefreshTokenInput,
  refreshTokenSchema,
  type RegisterInput,
  registerSchema,
  type ResendVerificationInput,
  resendVerificationSchema,
  type ResetPasswordInput,
  resetPasswordSchema,
  type UpdateProfileInput,
  updateProfileSchema,
  type VerifyEmailInput,
  verifyEmailSchema,
} from "./auth.schema";

import { AllowWhenReadOnly } from "../../common/decorators/require-feature.decorator";
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // register/login/refresh are unauthenticated: the Express router applied
  // `authenticate` only to /logout and /me.
  @Public()
  @Post("register")
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterInput,
  ) {
    const result = await this.authService.register(body);
    return {
      success: true,
      data: result,
      message: "Registration successful",
    };
  }

  @Public()
  @Post("login")
  @HttpCode(200)
  async login(@Body(new ZodValidationPipe(loginSchema)) body: LoginInput) {
    const result = await this.authService.login(body);
    return {
      success: true,
      data: result,
    };
  }

  @Public()
  @Post("refresh")
  @HttpCode(200)
  async refresh(
    @Body(new ZodValidationPipe(refreshTokenSchema)) body: RefreshTokenInput,
  ) {
    const result = await this.authService.refreshAccessToken(body);
    return {
      success: true,
      data: result,
    };
  }

  @Post("logout")
  @AllowWhenReadOnly()
  @HttpCode(200)
  async logout(@CurrentUser() user: UserContext) {
    await this.authService.logout(user.userId);
    return { success: true, message: "Logged out successfully" };
  }

  @Public()
  @Post("verify-email")
  @HttpCode(200)
  async verifyEmail(
    @Body(new ZodValidationPipe(verifyEmailSchema)) body: VerifyEmailInput,
  ) {
    await this.authService.verifyEmail(body);
    return { success: true, message: "Email verified successfully" };
  }

  @Public()
  @Post("resend-verification")
  @HttpCode(200)
  async resendVerification(
    @Body(new ZodValidationPipe(resendVerificationSchema))
    body: ResendVerificationInput,
  ) {
    await this.authService.resendVerification(body);
    return {
      success: true,
      message: "If that email exists and is unverified, a verification link has been sent",
    };
  }

  @Public()
  @Post("forgot-password")
  @HttpCode(200)
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema))
    body: ForgotPasswordInput,
  ) {
    await this.authService.forgotPassword(body);
    return {
      success: true,
      message: "If that email is registered, a password reset link has been sent",
    };
  }

  @Public()
  @Post("reset-password")
  @HttpCode(200)
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordInput,
  ) {
    await this.authService.resetPassword(body);
    return {
      success: true,
      message: "Password has been set. You can now sign in.",
    };
  }

  @Get("me")
  async getCurrentUser(@CurrentUser() user: UserContext) {
    const result = await this.authService.getCurrentUserWithPermissions(user);
    return {
      success: true,
      data: result,
    };
  }

  @Patch("me")
  @AllowWhenReadOnly()
  async updateProfile(
    @CurrentUser() user: UserContext,
    @Body(new ZodValidationPipe(updateProfileSchema)) body: UpdateProfileInput,
  ) {
    const result = await this.authService.updateProfile(user.userId, body);
    return {
      success: true,
      data: result,
      message: "Profile updated",
    };
  }

  @Post("change-password")
  @AllowWhenReadOnly()
  @HttpCode(200)
  async changePassword(
    @CurrentUser() user: UserContext,
    @Body(new ZodValidationPipe(changePasswordSchema)) body: ChangePasswordInput,
  ) {
    await this.authService.changePassword(user.userId, body);
    return {
      success: true,
      message: "Password updated successfully",
    };
  }
}
