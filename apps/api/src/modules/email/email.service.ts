import { Injectable, Logger } from "@nestjs/common";
import { env } from "@dio-sys-be/env/server";
import { Resend } from "resend";

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly resend: Resend | null;

  constructor() {
    this.resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;
    if (!this.resend) {
      this.logger.warn(
        "RESEND_API_KEY is not set — outgoing emails will be logged to console instead of sent.",
      );
    }
  }

  getFrontendUrl(): string {
    const raw =
      env.FRONTEND_URL ??
      env.CORS_ORIGIN.split(",")[0]?.trim() ??
      "http://localhost:3001";
    return raw.replace(/\/+$/, "");
  }

  private async sendTemplate(params: {
    to: string;
    label: string;
    actionUrl: string;
    templateId?: string;
    variables: Record<string, string>;
  }): Promise<void> {
    if (!this.resend) {
      this.logger.log(
        `[DEV EMAIL] To: ${params.to} | Type: ${params.label} | Link: ${params.actionUrl}`,
      );
      return;
    }

    if (!params.templateId) {
      throw new Error(
        `Missing Resend template ID for ${params.label}. Check EMAIL_TEMPLATE_ID_* in .env`,
      );
    }

    const { error } = await this.resend.emails.send({
      from: env.EMAIL_FROM,
      to: params.to,
      template: {
        id: params.templateId,
        variables: params.variables,
      },
    });

    if (error) {
      this.logger.error(
        `Failed to send template email (${params.templateId}) to ${params.to}: ${error.message}`,
      );
      throw new Error(`Email delivery failed: ${error.message}`);
    }
  }

  /** Plain HTML email (no Resend template), e.g. subscription notifications. */
  async sendHtml(params: { to: string | string[]; subject: string; html: string }): Promise<void> {
    if (!this.resend) {
      this.logger.log(`[DEV EMAIL] To: ${params.to} | Subject: ${params.subject}\n${params.html}`);
      return;
    }
    const { error } = await this.resend.emails.send({
      from: env.EMAIL_FROM,
      to: params.to,
      subject: params.subject,
      html: params.html,
    });
    if (error) {
      this.logger.error(`Failed to send "${params.subject}" to ${params.to}: ${error.message}`);
      throw new Error(`Email delivery failed: ${error.message}`);
    }
  }

  async sendVerificationEmail(params: {
    to: string;
    name: string;
    token: string;
  }): Promise<void> {
    const verificationUrl = `${this.getFrontendUrl()}/verify-email?token=${encodeURIComponent(params.token)}`;
    await this.sendTemplate({
      to: params.to,
      label: "EMAIL_VERIFICATION",
      actionUrl: verificationUrl,
      templateId: env.EMAIL_TEMPLATE_ID_VERIFICATION,
      variables: {
        email: params.to,
        name: params.name,
        verificationUrl,
      },
    });
  }

  async sendResetPasswordEmail(params: {
    to: string;
    name: string;
    token: string;
  }): Promise<void> {
    const resetUrl = `${this.getFrontendUrl()}/reset-password?token=${encodeURIComponent(params.token)}`;
    await this.sendTemplate({
      to: params.to,
      label: "RESET_PASSWORD",
      actionUrl: resetUrl,
      templateId:
        env.EMAIL_TEMPLATE_ID_FORGOT_PASSWORD ??
        env.EMAIL_TEMPLATE_ID_RESET_PASSWORD,
      variables: {
        email: params.to,
        name: params.name,
        resetUrl,
      },
    });
  }

  async sendInvitationEmail(params: {
    to: string;
    name: string;
    inviterName: string;
    tenantName: string;
    roleName: string;
    token: string;
  }): Promise<void> {
    // Invited users use the /reset-password flow to set their initial password and activate their account.
    const resetUrl = `${this.getFrontendUrl()}/reset-password?token=${encodeURIComponent(params.token)}&invited=true`;
    await this.sendTemplate({
      to: params.to,
      label: "USER_INVITATION",
      actionUrl: resetUrl,
      templateId:
        env.EMAIL_TEMPLATE_ID_INVITATION ??
        env.EMAIL_TEMPLATE_ID_RESET_PASSWORD,
      variables: {
        email: params.to,
        name: params.name,
        inviterName: params.inviterName,
        tenantName: params.tenantName,
        roleName: params.roleName,
        resetUrl,
      },
    });
  }
}
