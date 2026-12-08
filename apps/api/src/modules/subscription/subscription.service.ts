import { Injectable, Logger } from "@nestjs/common";
import { env } from "@dio-sys-be/env/server";
import type { DbOrTx } from "@dio-sys-be/db";
import { AppError } from "../../common/errors/app-error";
import { signImageUrl, toImageKey } from "../../common/lib/r2";
import type { UserContext } from "../../common/types/user-context";
import { EmailService } from "../email/email.service";
import {
  computeState,
  effectiveEnd,
  GRACE_DAYS,
  type FeatureKey,
  type LimitKey,
  resolveEntitlement,
  type SubscriptionState,
} from "./features";
import { FEATURE_LABELS, invoiceSentEmail, requestEmails } from "./subscription.emails";
import type {
  CreateInvoiceInput,
  CreateRequestInput,
  PlanInput,
  UpdateInvoiceInput,
  UpdateRequestInput,
  UpdateSubscriptionInput,
} from "./subscription.schema";
import { SubscriptionRepository } from "./subscription.repository";

export type Entitlement = {
  /** The master tenant the subscription belongs to. */
  tenantId: string;
  planId: string | null;
  planCode: string;
  planName: string;
  status: "trial" | "active" | "suspended" | "cancelled";
  billingCycle: "monthly" | "yearly";
  state: SubscriptionState;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  /** Trial end while on trial, else the paid period end; null = never. */
  endsAt: Date | null;
  features: FeatureKey[];
  limits: Record<LimitKey, number | null>;
};

const CACHE_MS = 30_000;
const TRIAL_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

const LIMIT_NOUN: Record<LimitKey, string> = {
  maxBranches: "branches",
  maxUsers: "users",
  maxTables: "tables per outlet",
  maxMenus: "menu items per outlet",
};

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);
  // shortcut: per-process cache, so other server instances can be up to 30s stale after an admin change; move to a shared cache if that matters.
  private readonly cache = new Map<string, { value: Entitlement; expires: number }>();

  constructor(
    private readonly repo: SubscriptionRepository,
    private readonly email: EmailService,
  ) {}

  // ─── Entitlement ────────────────────────────────────────────────────────

  async getEntitlement(tenantId: string): Promise<Entitlement> {
    const hit = this.cache.get(tenantId);
    if (hit && hit.expires > Date.now()) return hit.value;

    const masterId = (await this.repo.findMasterTenant(tenantId)) ?? tenantId;
    const row = await this.repo.findSubscriptionWithPlan(masterId);
    let value: Entitlement;

    if (!row) {
      // Same terms the migration backfilled existing tenants with, so a tenant
      // created outside registration is never locked by accident.
      this.logger.warn(`Tenant ${masterId} has no subscription; treating it as Business, no end date`);
      const business = await this.repo.findPlanByCode("business");
      const { features, limits } = resolveEntitlement(
        business ?? { features: [], limits: {} },
        { featureOverrides: {}, limitOverrides: {} },
      );
      value = {
        tenantId: masterId,
        planId: business?.id ?? null,
        planCode: business?.code ?? "business",
        planName: business?.name ?? "Business",
        status: "active",
        billingCycle: "monthly",
        state: "active",
        trialEndsAt: null,
        currentPeriodEnd: null,
        endsAt: null,
        features,
        limits,
      };
    } else {
      const { subscription: sub, plan } = row;
      const { features, limits } = resolveEntitlement(plan, sub);
      value = {
        tenantId: masterId,
        planId: plan.id,
        planCode: plan.code,
        planName: plan.name,
        status: sub.status,
        billingCycle: sub.billingCycle,
        state: computeState(sub, new Date()),
        trialEndsAt: sub.trialEndsAt,
        currentPeriodEnd: sub.currentPeriodEnd,
        endsAt: effectiveEnd(sub),
        features,
        limits,
      };
    }

    this.cache.set(tenantId, { value, expires: Date.now() + CACHE_MS });
    return value;
  }

  /** After any admin change. Cheap: entries rebuild on the next request. */
  invalidate() {
    this.cache.clear();
  }

  async hasFeature(tenantId: string, feature: FeatureKey) {
    return (await this.getEntitlement(tenantId)).features.includes(feature);
  }

  async assertFeature(tenantId: string, feature: FeatureKey, message?: string) {
    const ent = await this.getEntitlement(tenantId);
    if (!ent.features.includes(feature)) {
      throw new AppError(
        message ?? `${FEATURE_LABELS[feature].en} isn't included in your ${ent.planName} plan.`,
        403,
        { code: "FEATURE_LOCKED", details: { feature, plan: ent.planName } },
      );
    }
  }

  async assertWritable(tenantId: string, message?: string) {
    const ent = await this.getEntitlement(tenantId);
    if (ent.state === "read_only") {
      throw new AppError(
        message ?? "Your subscription has ended. Data is read-only until it is renewed.",
        403,
        { code: "SUBSCRIPTION_READ_ONLY" },
      );
    }
  }

  /** Before creating one more branch/user/table/menu. GLOBAL users are never limited. */
  async assertWithinLimit(ctx: UserContext, key: LimitKey) {
    if (ctx.scope === "GLOBAL" || !ctx.tenantId) return;
    const ent = await this.getEntitlement(ctx.tenantId);
    await this.assertOutletHeadroom(ent, key, ctx.tenantId, 1);
  }

  /**
   * Checks `used + additional <= limit` for an outlet that isn't necessarily the
   * caller's active one — e.g. each branch receiving pushed menu items.
   */
  async assertOutletHeadroom(
    ent: Entitlement,
    key: LimitKey,
    outletId: string,
    additional: number,
  ) {
    const limit = ent.limits[key];
    if (limit === null || additional <= 0) return;
    const used = await this.countUsage(key, ent.tenantId, outletId);
    if (used + additional > limit) {
      throw new AppError(
        `Your ${ent.planName} plan allows up to ${limit} ${LIMIT_NOUN[key]}. Contact Oryx to upgrade.`,
        403,
        {
          code: "PLAN_LIMIT",
          details: { limit: key, max: limit, used, pending: additional, plan: ent.planName },
        },
      );
    }
  }

  /**
   * Copying a whole catalog into a fresh outlet (branch "copy menu"): the
   * source's live menu count must fit the plan's per-outlet limit outright.
   */
  async assertMenuCopyFits(ctx: UserContext, sourceTenantId: string) {
    if (ctx.scope === "GLOBAL" || !ctx.tenantId) return;
    const ent = await this.getEntitlement(ctx.tenantId);
    const limit = ent.limits.maxMenus;
    if (limit === null) return;
    const size = await this.repo.countMenus(sourceTenantId);
    if (size > limit) {
      throw new AppError(
        `The catalog has ${size} menu items but your ${ent.planName} plan allows up to ${limit} per outlet. Uncheck "copy menu" or ask Oryx to upgrade.`,
        403,
        { code: "PLAN_LIMIT", details: { limit: "maxMenus", max: limit, used: size, plan: ent.planName } },
      );
    }
  }

  /** Live menu count of one outlet (used by push/copy limit checks). */
  countMenus(tenantId: string) {
    return this.repo.countMenus(tenantId);
  }

  private countUsage(key: LimitKey, masterId: string, outletId: string) {
    switch (key) {
      case "maxBranches":
        return this.repo.countBranches(masterId);
      case "maxUsers":
        return this.repo.countAccountUsers(masterId);
      case "maxTables":
        return this.repo.countTables(outletId);
      case "maxMenus":
        return this.repo.countMenus(outletId);
    }
  }

  private async usage(masterId: string, outletId: string) {
    const [maxBranches, maxUsers, maxTables, maxMenus] = await Promise.all([
      this.repo.countBranches(masterId),
      this.repo.countAccountUsers(masterId),
      this.repo.countTables(outletId),
      this.repo.countMenus(outletId),
    ]);
    return { maxBranches, maxUsers, maxTables, maxMenus };
  }

  /** The block /auth/me returns, so the web can hide locked features. */
  async summaryFor(tenantId: string) {
    const ent = await this.getEntitlement(tenantId);
    // Days until the end date (trial/active) or until read-only (grace); null = no end.
    const deadline =
      ent.endsAt && (ent.state === "grace" ? ent.endsAt.getTime() + GRACE_DAYS * DAY_MS : ent.endsAt.getTime());
    return {
      daysLeft: deadline ? Math.max(0, Math.ceil((deadline - Date.now()) / DAY_MS)) : null,
      planCode: ent.planCode,
      planName: ent.planName,
      status: ent.status,
      state: ent.state,
      endsAt: ent.endsAt,
      features: ent.features,
      limits: ent.limits,
    };
  }

  // ─── Plans ──────────────────────────────────────────────────────────────

  listPlans(publicOnly: boolean) {
    return this.repo.findPlans(publicOnly);
  }

  async createPlan(input: PlanInput) {
    if (await this.repo.findPlanByCode(input.code)) {
      throw new AppError("A plan with this code already exists", 409);
    }
    const plan = await this.repo.createPlan(input);
    this.invalidate();
    return plan;
  }

  async updatePlan(id: string, input: Partial<PlanInput>) {
    if (input.code) {
      const existing = await this.repo.findPlanByCode(input.code);
      if (existing && existing.id !== id) throw new AppError("A plan with this code already exists", 409);
    }
    const plan = await this.repo.updatePlan(id, input);
    if (!plan) throw new AppError("Plan not found", 404);
    this.invalidate();
    return plan;
  }

  // ─── Sign-up ────────────────────────────────────────────────────────────

  /** Validates a plan code picked on the registration page. */
  async requirePublicPlan(code: string) {
    const plan = await this.repo.findPlanByCode(code);
    if (!plan || !plan.isPublic) throw new AppError("Unknown plan", 400);
    return plan;
  }

  /** Inside the registration transaction: a trial on the chosen plan, plus a "new" request. */
  async startTrial(
    tx: DbOrTx,
    input: {
      tenantId: string;
      planId: string;
      contactName: string;
      contactEmail: string;
      contactPhone: string | null;
    },
  ) {
    await this.repo.createSubscription(
      {
        tenantId: input.tenantId,
        planId: input.planId,
        status: "trial",
        trialEndsAt: new Date(Date.now() + TRIAL_DAYS * DAY_MS),
      },
      tx,
    );
    return this.repo.createRequest(
      {
        tenantId: input.tenantId,
        planId: input.planId,
        kind: "new",
        contactName: input.contactName,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone,
      },
      tx,
    );
  }

  /** For tenants a GLOBAL admin creates directly: active, no end date, like the backfill. */
  async createDefaultSubscription(tenantId: string) {
    const business = await this.repo.findPlanByCode("business");
    if (!business) return;
    await this.repo.createSubscription({ tenantId, planId: business.id, status: "active" });
  }

  // ─── Tenant side ────────────────────────────────────────────────────────

  async getMySubscription(ctx: UserContext) {
    const tenantId = requireTenant(ctx);
    const ent = await this.getEntitlement(tenantId);
    const [usage, invoices, requests, plans] = await Promise.all([
      this.usage(ent.tenantId, tenantId),
      this.repo.findInvoices(ent.tenantId),
      this.repo.findRequests({ tenantId: ent.tenantId }),
      this.repo.findPlans(true),
    ]);
    return {
      ...ent,
      isBranch: ent.tenantId !== tenantId,
      usage,
      // Drafts are the team's work in progress.
      invoices: await this.withFileUrls(invoices.filter((i) => i.status !== "draft")),
      requests: requests.map(({ request, plan }) => ({ ...request, plan })),
      plans,
    };
  }

  async createRequest(ctx: UserContext, input: CreateRequestInput) {
    const tenantId = requireTenant(ctx);
    const masterId = (await this.repo.findMasterTenant(tenantId)) ?? tenantId;
    if (masterId !== tenantId) {
      throw new AppError("Subscriptions are managed by the main outlet", 403);
    }
    const plan = await this.repo.findPlanById(input.planId);
    if (!plan || !plan.isPublic) throw new AppError("Unknown plan", 400);

    const contact = await this.repo.findUserContact(ctx.userId);
    if (!contact) throw new AppError("User not found", 404);

    const request = await this.repo.createRequest({
      tenantId,
      planId: plan.id,
      billingCycle: input.billingCycle,
      kind: input.kind,
      contactName: contact.name,
      contactEmail: contact.email,
      contactPhone: contact.phone,
      message: input.message ?? null,
    });
    await this.notifyRequest(request.id);
    return request;
  }

  /**
   * Emails the Oryx team (full plan details + client contact) and the client
   * (confirmation). Best-effort: a failed email never loses the request, which
   * is also listed in the admin panel.
   */
  async notifyRequest(requestId: string) {
    try {
      const [row] = await this.repo.findRequests({ id: requestId });
      if (!row) return;
      const [tenant, plan] = await Promise.all([
        this.repo.findTenant(row.request.tenantId),
        this.repo.findPlanById(row.request.planId),
      ]);
      if (!tenant || !plan) return;

      const { team, client } = requestEmails({
        request: row.request,
        tenant,
        plan,
        adminUrl: `${this.email.getFrontendUrl()}/admin/subscriptions/${tenant.id}`,
        appUrl: `${this.email.getFrontendUrl()}/subscription`,
      });

      const inbox = env.SUBSCRIPTION_NOTIFY_EMAIL?.split(",").map((e) => e.trim()).filter(Boolean);
      if (inbox?.length) {
        await this.email.sendHtml({ to: inbox, ...team });
      } else {
        this.logger.warn("SUBSCRIPTION_NOTIFY_EMAIL is not set; the request is only in the admin panel");
      }
      await this.email.sendHtml({ to: row.request.contactEmail, ...client });
    } catch (err) {
      this.logger.warn(`Subscription request email failed (${requestId}): ${(err as Error).message}`);
    }
  }

  async getInvoiceFile(ctx: UserContext, invoiceId: string) {
    const tenantId = requireTenant(ctx);
    const ent = await this.getEntitlement(tenantId);
    const invoice = await this.repo.findInvoiceById(invoiceId);
    if (!invoice || invoice.tenantId !== ent.tenantId || invoice.status === "draft" || !invoice.fileKey) {
      throw new AppError("Invoice not found", 404);
    }
    return { fileUrl: await signImageUrl(invoice.fileKey) };
  }

  // ─── Admin (GLOBAL) ─────────────────────────────────────────────────────

  async listSubscriptions() {
    const now = new Date();
    const rows = await this.repo.listSubscriptions();
    return rows.map((r) => ({
      tenant: r.tenant,
      plan: r.plan,
      openRequests: r.openRequests,
      subscription: r.subscription && {
        ...r.subscription,
        state: computeState(r.subscription, now),
        endsAt: effectiveEnd(r.subscription),
      },
    }));
  }

  async getSubscriptionDetail(tenantId: string) {
    const tenant = await this.repo.findTenant(tenantId);
    if (!tenant || tenant.parentTenantId) throw new AppError("Tenant not found", 404);
    const row = await this.repo.findSubscriptionWithPlan(tenantId);
    const [usage, invoices, requests, owner] = await Promise.all([
      this.usage(tenantId, tenantId),
      this.repo.findInvoices(tenantId),
      this.repo.findRequests({ tenantId }),
      this.repo.findTenantOwner(tenantId),
    ]);
    return {
      tenant,
      owner,
      subscription: row && {
        ...row.subscription,
        state: computeState(row.subscription, new Date()),
        endsAt: effectiveEnd(row.subscription),
      },
      plan: row?.plan ?? null,
      entitlement: row ? resolveEntitlement(row.plan, row.subscription) : null,
      usage,
      invoices: await this.withFileUrls(invoices),
      requests: requests.map(({ request, plan }) => ({ ...request, plan })),
    };
  }

  async updateSubscription(tenantId: string, input: UpdateSubscriptionInput) {
    const tenant = await this.repo.findTenant(tenantId);
    if (!tenant || tenant.parentTenantId) throw new AppError("Tenant not found", 404);
    if (input.planId && !(await this.repo.findPlanById(input.planId))) {
      throw new AppError("Unknown plan", 400);
    }

    const existing = await this.repo.findSubscriptionWithPlan(tenantId);
    if (existing) {
      await this.repo.updateSubscription(tenantId, input);
    } else {
      if (!input.planId) throw new AppError("Choose a plan", 400);
      await this.repo.createSubscription({ ...input, tenantId, planId: input.planId });
    }
    this.invalidate();
    return this.getSubscriptionDetail(tenantId);
  }

  async listRequests(status?: string) {
    const rows = await this.repo.findRequests({ status });
    return rows.map(({ request, tenant, plan }) => ({ ...request, tenant, plan }));
  }

  async updateRequest(ctx: UserContext, id: string, input: UpdateRequestInput) {
    const row = await this.repo.updateRequest(id, { status: input.status, handledBy: ctx.userId });
    if (!row) throw new AppError("Request not found", 404);
    return row;
  }

  async createInvoice(tenantId: string, input: CreateInvoiceInput) {
    const tenant = await this.repo.findTenant(tenantId);
    if (!tenant || tenant.parentTenantId) throw new AppError("Tenant not found", 404);
    if (await this.repo.findInvoiceByNumber(input.invoiceNumber)) {
      throw new AppError("Invoice number already used", 409);
    }
    // Created as a draft; applyInvoiceStatus then runs the chosen status's side effects.
    const { fileUrl, status: _status, ...rest } = input;
    const invoice = await this.repo.createInvoice({
      ...rest,
      tenantId,
      fileKey: this.invoiceKey(tenantId, fileUrl),
    });
    return this.applyInvoiceStatus(invoice.id, input.status ?? "draft", null);
  }

  async updateInvoice(id: string, input: UpdateInvoiceInput) {
    const invoice = await this.repo.findInvoiceById(id);
    if (!invoice) throw new AppError("Invoice not found", 404);
    const { fileUrl, status, ...rest } = input;
    await this.repo.updateInvoice(id, {
      ...rest,
      ...(fileUrl !== undefined && { fileKey: this.invoiceKey(invoice.tenantId, fileUrl) }),
    });
    return this.applyInvoiceStatus(id, status ?? invoice.status, invoice.status);
  }

  /**
   * Status side effects: "sent" stamps sentAt and emails the client; "paid"
   * stamps paidAt and extends the subscription to the invoice's period end.
   */
  private async applyInvoiceStatus(
    id: string,
    status: "draft" | "sent" | "paid" | "void",
    previous: "draft" | "sent" | "paid" | "void" | null,
  ) {
    if (status === previous) return this.repo.findInvoiceById(id);

    const invoice = await this.repo.transaction(async (tx) => {
      const updated = await this.repo.updateInvoice(
        id,
        {
          status,
          ...(status === "sent" && { sentAt: new Date() }),
          ...(status === "paid" && { paidAt: new Date() }),
        },
        tx,
      );
      if (!updated) throw new AppError("Invoice not found", 404);
      if (status === "paid") {
        // End of the invoice's last day.
        const periodEnd = new Date(`${updated.periodEnd}T23:59:59`);
        const sub = await this.repo.updateSubscription(
          updated.tenantId,
          { status: "active", currentPeriodEnd: periodEnd },
          tx,
        );
        if (!sub) throw new AppError("This tenant has no subscription yet; set a plan first", 400);
      }
      return updated;
    });
    this.invalidate();

    if (status === "sent") await this.notifyInvoiceSent(invoice);
    return invoice;
  }

  private async notifyInvoiceSent(invoice: { tenantId: string; invoiceNumber: string; amount: number }) {
    try {
      const [tenant, owner] = await Promise.all([
        this.repo.findTenant(invoice.tenantId),
        this.repo.findTenantOwner(invoice.tenantId),
      ]);
      if (!tenant || !owner) return;
      await this.email.sendHtml({
        to: owner.email,
        ...invoiceSentEmail({
          ownerName: owner.name,
          tenantName: tenant.name,
          invoiceNumber: invoice.invoiceNumber,
          amount: invoice.amount,
          appUrl: `${this.email.getFrontendUrl()}/subscription`,
        }),
      });
    } catch (err) {
      this.logger.warn(`Invoice email failed (${invoice.invoiceNumber}): ${(err as Error).message}`);
    }
  }

  /** Only PDFs uploaded for this tenant (see POST /uploads/invoice) are stored. */
  private invoiceKey(tenantId: string, fileUrl: string | null | undefined) {
    if (!fileUrl) return null;
    const key = toImageKey(fileUrl);
    if (!key?.startsWith(`invoices/${tenantId}/`)) throw new AppError("Upload the invoice PDF again", 400);
    return key;
  }

  private withFileUrls<T extends { fileKey: string | null }>(invoices: T[]) {
    return Promise.all(
      invoices.map(async ({ fileKey, ...rest }) => ({
        ...rest,
        hasFile: !!fileKey,
        fileUrl: fileKey ? ((await signImageUrl(fileKey)) ?? null) : null,
      })),
    );
  }
}

function requireTenant(ctx: UserContext) {
  if (!ctx.tenantId) throw new AppError("Tenant context required", 400);
  return ctx.tenantId;
}
