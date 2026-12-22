import { tenants } from "@dio-sys-be/db/schema";
import { sql } from "drizzle-orm";
import { DEFAULT_RATES } from "./pricing";

const rate = (tenantId: string, column: "tax_bps" | "service_bps", fallback: number) =>
  sql<number>`(select coalesce(t.${sql.raw(column)}, p.${sql.raw(column)}, ${fallback})::int from ${tenants} t left join ${tenants} p on p.id = t.parent_tenant_id where t.id = ${tenantId})`;

/**
 * The outlet's tax / service rates: its own, else its main outlet's, else the default.
 * Used as values inside an order insert, so the rates are frozen on the order atomically.
 */
export const outletRates = (tenantId: string) => ({
  taxBps: rate(tenantId, "tax_bps", DEFAULT_RATES.taxBps),
  serviceBps: rate(tenantId, "service_bps", DEFAULT_RATES.serviceBps),
});
