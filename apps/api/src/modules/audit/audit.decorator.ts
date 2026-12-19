import { SetMetadata } from "@nestjs/common";

export const AUDIT_KEY = "audit";

type Params = Record<string, string | undefined>;
type Result = Record<string, any> | null | undefined;

export type AuditMeta = {
  action: string;
  /** Which tenant (account) the entry belongs to, from the route params or the returned row. */
  tenant?: (params: Params, result: Result) => string | null | undefined;
};

/** Records a successful GLOBAL-admin call of this route in admin_audit_logs. */
export const Audit = (action: string, tenant?: AuditMeta["tenant"]) =>
  SetMetadata(AUDIT_KEY, { action, tenant } satisfies AuditMeta);

// A branch belongs to its master; a deleted master has no row left to point at.
export const tenantOf = (_: Params, r: Result) => r?.parentTenantId ?? r?.id;
export const tenantField = (_: Params, r: Result) => r?.tenantId;
export const tenantParam = (p: Params) => p.tenantId;
