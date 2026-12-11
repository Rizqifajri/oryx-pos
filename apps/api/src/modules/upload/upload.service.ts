import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { AppError } from "../../common/errors/app-error";
import { getPresignedUploadUrl, signImageUrl } from "../../common/lib/r2";
import type { UserContext } from "../../common/types/user-context";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const PDF_TYPES: Record<string, string> = { "application/pdf": "pdf" };

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

interface PresignInput {
  contentType: string;
  size: number;
}

@Injectable()
export class UploadService {
  private async createPresignedImage(
    folder: string,
    input: PresignInput,
    types: Record<string, string> = EXT_BY_TYPE,
  ): Promise<{ uploadUrl: string; imageUrl: string }> {
    const ext = types[input.contentType];
    if (!ext) {
      throw new AppError(
        types === PDF_TYPES ? "Only PDF files are allowed" : "Only JPEG, PNG, WebP, or GIF images are allowed",
        400,
      );
    }

    if (!Number.isFinite(input.size) || input.size <= 0) {
      throw new AppError("A valid image size is required", 400);
    }

    if (input.size > MAX_BYTES) {
      throw new AppError("Image must be 5 MB or smaller", 400);
    }

    const key = `${folder}/${randomUUID()}.${ext}`;
    const uploadUrl = await getPresignedUploadUrl(key, input.contentType);
    return { uploadUrl, imageUrl: (await signImageUrl(key)) ?? key };
  }

  /**
   * Validates the requested image metadata and returns a presigned PUT URL so the
   * client can upload straight to R2, plus a presigned GET URL for previewing it.
   */
  async createMenuImageUpload(
    ctx: UserContext,
    input: PresignInput,
  ): Promise<{ uploadUrl: string; imageUrl: string }> {
    const scope = ctx.tenantId ?? "global";
    return this.createPresignedImage(`menus/${scope}`, input);
  }

  async createAvatarUpload(
    ctx: UserContext,
    input: PresignInput,
  ): Promise<{ uploadUrl: string; imageUrl: string }> {
    return this.createPresignedImage(`avatars/${ctx.userId}`, input);
  }

  /** Logo / cover for the tenant's public menu design. */
  async createBrandingUpload(
    ctx: UserContext,
    input: PresignInput,
  ): Promise<{ uploadUrl: string; imageUrl: string }> {
    if (!ctx.tenantId) throw new AppError("Tenant context required", 400);
    return this.createPresignedImage(`branding/${ctx.tenantId}`, input);
  }

  /** Official invoice PDF a GLOBAL admin attaches to a tenant's invoice. */
  async createInvoiceUpload(
    tenantId: string,
    input: PresignInput,
  ): Promise<{ uploadUrl: string; imageUrl: string }> {
    return this.createPresignedImage(`invoices/${tenantId}`, input, PDF_TYPES);
  }

  async createAttendanceSelfieUpload(
    ctx: UserContext,
    input: PresignInput,
  ): Promise<{ uploadUrl: string; imageUrl: string }> {
    const scope = ctx.tenantId ?? "global";
    return this.createPresignedImage(`attendance/${scope}/${ctx.userId}`, input);
  }
}
