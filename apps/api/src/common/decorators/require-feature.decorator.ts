import { SetMetadata } from "@nestjs/common";
import type { FeatureKey } from "../../modules/subscription/features";

export const FEATURE_KEY = "requiredFeature";
export const ALLOW_READ_ONLY_KEY = "allowWhenReadOnly";

/** The route needs this subscription feature (checked by SubscriptionGuard). */
export const RequireFeature = (feature: FeatureKey) => SetMetadata(FEATURE_KEY, feature);

/** A write that still works when the subscription is read-only (e.g. asking to renew). */
export const AllowWhenReadOnly = () => SetMetadata(ALLOW_READ_ONLY_KEY, true);
