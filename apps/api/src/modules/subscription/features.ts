import type { FeatureOverrides, PlanLimits } from "@dio-sys-be/db/schema";

/**
 * Features a plan can switch on. Everything else (POS, orders, menu, tables,
 * users/roles, transactions, dashboard) is always available.
 */
export const FEATURE_KEYS = [
  "qr_ordering",
  "kitchen_display",
  "split_bill",
  "online_payment",
  "attendance",
  "branches",
  "customers",
  "feedback",
  "inventory",
  "menu_design",
] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];

export const LIMIT_KEYS = ["maxBranches", "maxUsers", "maxTables", "maxMenus"] as const;
export type LimitKey = (typeof LIMIT_KEYS)[number];

export const GRACE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * - active: usable.
 * - grace: past the end date by up to GRACE_DAYS; still usable, with a warning.
 * - read_only: after that, or suspended/cancelled. Reads only, guests can't order.
 */
export type SubscriptionState = "active" | "grace" | "read_only";

type SubscriptionDates = {
  status: "trial" | "active" | "suspended" | "cancelled";
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
};

/** When the subscription stops being paid for; null = never. */
export function effectiveEnd(sub: SubscriptionDates): Date | null {
  return sub.status === "trial" ? sub.trialEndsAt : sub.currentPeriodEnd;
}

export function computeState(sub: SubscriptionDates, now: Date): SubscriptionState {
  if (sub.status === "suspended" || sub.status === "cancelled") return "read_only";
  const end = effectiveEnd(sub);
  if (!end || now <= end) return "active";
  return now.getTime() - end.getTime() <= GRACE_DAYS * DAY_MS ? "grace" : "read_only";
}

/** The plan's features and limits with the tenant's overrides on top. */
export function resolveEntitlement(
  plan: { features: string[]; limits: PlanLimits },
  overrides: { featureOverrides: FeatureOverrides; limitOverrides: PlanLimits },
): { features: FeatureKey[]; limits: Record<LimitKey, number | null> } {
  const features = new Set(plan.features);
  for (const f of overrides.featureOverrides.add ?? []) features.add(f);
  for (const f of overrides.featureOverrides.remove ?? []) features.delete(f);

  const limits = {} as Record<LimitKey, number | null>;
  for (const key of LIMIT_KEYS) {
    // An override key that is present wins, including an explicit null (unlimited).
    limits[key] =
      key in overrides.limitOverrides
        ? (overrides.limitOverrides[key] ?? null)
        : (plan.limits[key] ?? null);
  }

  return {
    features: FEATURE_KEYS.filter((f) => features.has(f)),
    limits,
  };
}
