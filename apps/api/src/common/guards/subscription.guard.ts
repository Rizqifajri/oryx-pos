import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { FeatureKey } from "../../modules/subscription/features";
import { SubscriptionService } from "../../modules/subscription/subscription.service";
import { ALLOW_READ_ONLY_KEY, FEATURE_KEY } from "../decorators/require-feature.decorator";
import { IS_PUBLIC_KEY } from "../decorators/public.decorator";
import type { RequestWithUser } from "../types/request-with-user";
import { AppError } from "../errors/app-error";

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Registered globally after PermissionsGuard. For TENANT users it enforces
 * @RequireFeature(...) and, once the subscription is read-only, blocks writes
 * unless the route is @AllowWhenReadOnly(). GLOBAL users are refused any
 * @RequireFeature route (those are tenant features) and otherwise pass; public
 * routes pass (guest routes check the tenant in their services).
 */
@Injectable()
export class SubscriptionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly subscriptions: SubscriptionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;
    const feature = this.reflector.getAllAndOverride<FeatureKey | undefined>(FEATURE_KEY, targets);
    if (user?.scope === "GLOBAL" && feature) {
      throw new AppError("Platform admins cannot access tenant operations", 403);
    }
    if (!user || user.scope === "GLOBAL" || !user.tenantId) return true;

    if (feature) await this.subscriptions.assertFeature(user.tenantId, feature);

    if (
      !READ_METHODS.has(request.method) &&
      !this.reflector.getAllAndOverride<boolean>(ALLOW_READ_ONLY_KEY, targets)
    ) {
      await this.subscriptions.assertWritable(user.tenantId);
    }
    return true;
  }
}
