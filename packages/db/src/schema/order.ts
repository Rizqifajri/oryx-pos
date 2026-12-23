import {
  date,
  integer,
  pgEnum,
  pgTable,
  text,
  index,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { customers } from "./customer";
import { tables } from "./table";
import { tableSessions } from "./table-session";
import { tenants } from "./tenant";

export const orderStatus = pgEnum("orderStatus", [
  "NEW",
  "PROCESSING",
  "COMPLETED",
  "CANCELED",
]);

export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .references(() => tenants.id)
    .notNull(),
  tableId: uuid("table_id").references(() => tables.id),
  customerId: uuid("customer_id").references(() => customers.id),
  status: orderStatus("status").default("NEW").notNull(),
  totalPrice: integer("total_price").notNull(),
  // Intended payment method chosen at order time (e.g. cash/qris/debit).
  // Null for QR/self-service orders; the recorded Transaction defaults to this.
  paymentMethod: text("payment_method"),
  createdAt: date("created_at").notNull().defaultNow(),
  // Set for guest QR orders: every "Kirim Pesanan" is one order (a round) in
  // the table's session, and the session's bill settles all of them at once.
  sessionId: uuid("session_id").references(() => tableSessions.id),
  note: text("note"),
  // Client-generated key so a double-tapped submit creates one order.
  idempotencyKey: text("idempotency_key"),
  submittedAt: timestamp("submitted_at").notNull().defaultNow(),
  // The outlet's tax / service rates when the order was placed (basis points), so
  // a later rate change never alters a bill already in progress.
  taxBps: integer("tax_bps").notNull().default(1000),
  serviceBps: integer("service_bps").notNull().default(500),
}, (table) => [
  uniqueIndex("orders_session_idempotency_key_idx").on(
    table.sessionId,
    table.idempotencyKey,
  ),
  // Tenant lists and reports filter by outlet and date; platform reports by date alone.
  index("idx_orders_tenant_created").on(table.tenantId, table.createdAt),
  index("idx_orders_created_at").on(table.createdAt),
  index("idx_orders_table_id").on(table.tableId),
]);
