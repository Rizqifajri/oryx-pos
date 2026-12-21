import { z, type ZodRawShape } from "zod";

/** One month: from..to may cover at most 31 days, both ends included. */
export const MAX_RANGE_DAYS = 31;
const DAY_MS = 24 * 60 * 60 * 1000;
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const id = z.string().uuid().optional();

export const pageShape = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
};

/** Big tables need a bounded created-at range: `from` and `to` are required, at most one month (31 days) apart. */
export const withRange = <S extends ZodRawShape>(shape: S) =>
  z.object({ from: day, to: day, ...shape }).superRefine((q, ctx) => {
    const { from, to } = q as { from: string; to: string };
    const span = (Date.parse(to) - Date.parse(from)) / DAY_MS;
    if (span < 0) ctx.addIssue({ code: "custom", path: ["to"], message: "must be on or after from" });
    if (span >= MAX_RANGE_DAYS) ctx.addIssue({ code: "custom", path: ["to"], message: `range is limited to one month (${MAX_RANGE_DAYS} days)` });
  });

/** tenantId = a main restaurant with all its branches; branchId = one outlet (main or branch). */
const outletShape = { tenantId: id, branchId: id };

export const transactionReportQuery = withRange({
  ...outletShape,
  method: z.string().trim().max(40).optional(),
  ...pageShape,
});
export type TransactionReportQuery = z.infer<typeof transactionReportQuery>;

export const orderReportQuery = withRange({
  ...outletShape,
  status: z.enum(["NEW", "PROCESSING", "COMPLETED", "CANCELED"]).optional(),
  source: z.enum(["qr", "pos"]).optional(),
  ...pageShape,
});
export type OrderReportQuery = z.infer<typeof orderReportQuery>;

export const invoiceReportQuery = withRange({
  tenantId: id,
  status: z.enum(["draft", "sent", "paid", "void"]).optional(),
  ...pageShape,
});
export type InvoiceReportQuery = z.infer<typeof invoiceReportQuery>;

/** Sales and activity columns cover from..to; the rest are current counts. */
export const tenantReportQuery = withRange({
  /** A main restaurant: itself and its branches. */
  tenantId: id,
  kind: z.enum(["main", "branch"]).optional(),
  status: z.enum(["trial", "active", "suspended", "cancelled", "none"]).optional(),
  planId: id,
  city: z.string().trim().max(80).optional(),
  businessType: z.string().trim().max(80).optional(),
  search: z.string().trim().max(80).optional(),
  signupFrom: day.optional(),
  signupTo: day.optional(),
  ...pageShape,
});
export type TenantReportQuery = z.infer<typeof tenantReportQuery>;

export const subscriptionReportQuery = z.object({
  tenantId: id,
  status: z.enum(["trial", "active", "suspended", "cancelled"]).optional(),
  planId: id,
  attention: z.enum(["read_only", "grace", "ending_soon", "inactive"]).optional(),
  ...pageShape,
});
export type SubscriptionReportQuery = z.infer<typeof subscriptionReportQuery>;

export const usageReportQuery = withRange({ tenantId: id, search: z.string().trim().max(80).optional(), ...pageShape });
export type UsageReportQuery = z.infer<typeof usageReportQuery>;

export const tenantHubQuery = withRange({});
