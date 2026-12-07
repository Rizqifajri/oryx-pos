import { z } from "zod";
import { FEATURE_KEYS } from "./features";

const featureList = z.array(z.enum(FEATURE_KEYS)).max(FEATURE_KEYS.length);
const limit = z.number().int().min(0).max(100_000).nullable().optional();
const limits = z
  .object({ maxBranches: limit, maxUsers: limit, maxTables: limit, maxMenus: limit })
  .strict();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export const planSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9-]+$/, "Lowercase letters, digits and dashes only"),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300).nullable().optional(),
  priceMonthly: z.number().int().min(0),
  priceYearly: z.number().int().min(0),
  features: featureList,
  limits,
  isPublic: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});
export const updatePlanSchema = planSchema.partial();
export type PlanInput = z.infer<typeof planSchema>;

export const updateSubscriptionSchema = z
  .object({
    planId: z.string().uuid(),
    status: z.enum(["trial", "active", "suspended", "cancelled"]),
    billingCycle: z.enum(["monthly", "yearly"]),
    trialEndsAt: z.coerce.date().nullable(),
    currentPeriodEnd: z.coerce.date().nullable(),
    featureOverrides: z.object({ add: featureList.optional(), remove: featureList.optional() }).strict(),
    limitOverrides: limits,
    subdomain: z.string().trim().max(100).nullable(),
    notes: z.string().trim().max(2000).nullable(),
  })
  .partial();
export type UpdateSubscriptionInput = z.infer<typeof updateSubscriptionSchema>;

export const createRequestSchema = z.object({
  planId: z.string().uuid(),
  billingCycle: z.enum(["monthly", "yearly"]).default("monthly"),
  kind: z.enum(["upgrade", "renewal"]),
  message: z.string().trim().max(1000).optional(),
});
export type CreateRequestInput = z.infer<typeof createRequestSchema>;

export const updateRequestSchema = z.object({
  status: z.enum(["new", "contacted", "invoiced", "done", "rejected"]),
});
export type UpdateRequestInput = z.infer<typeof updateRequestSchema>;

const invoiceFields = {
  invoiceNumber: z.string().trim().min(1).max(60),
  amount: z.number().int().min(0),
  periodStart: day,
  periodEnd: day,
  status: z.enum(["draft", "sent", "paid", "void"]),
  // The presigned URL from POST /uploads/invoice; stored as its R2 key.
  fileUrl: z.string().min(1).max(4096).nullable(),
  notes: z.string().trim().max(2000).nullable(),
  requestId: z.string().uuid().nullable(),
};

export const createInvoiceSchema = z
  .object(invoiceFields)
  .partial({ status: true, fileUrl: true, notes: true, requestId: true })
  .refine((v) => v.periodEnd >= v.periodStart, { message: "Period end is before its start", path: ["periodEnd"] });
export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;

export const updateInvoiceSchema = z
  .object(invoiceFields)
  .partial()
  .refine((v) => !v.periodStart || !v.periodEnd || v.periodEnd >= v.periodStart, {
    message: "Period end is before its start",
    path: ["periodEnd"],
  });
export type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>;
