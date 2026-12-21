import { index, integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { billShares, bills } from "./bill";
import { orders } from "./order";
import { tenants } from "./tenant";

export const paymentRequestStatus = pgEnum("paymentRequestStatus", [
  "pending",
  "success",
  "failed",
  "expired",
]);

export const paymentRequests = pgTable("payment_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .references(() => tenants.id)
    .notNull(),
  // Exactly one of orderId (POS single-order payment) or billId (guest table
  // bill covering every order in a session) is set.
  orderId: uuid("order_id").references(() => orders.id),
  billId: uuid("bill_id").references(() => bills.id),
  // Set when paying one share of a split bill (amount = the share's amount).
  shareId: uuid("share_id").references(() => billShares.id),
  // Midtrans Snap token and redirect URL
  snapToken: text("snap_token").notNull(),
  snapRedirectUrl: text("snap_redirect_url").notNull(),
  // Unique order ID for Midtrans (format: ORD-{orderId}-{timestamp})
  midtransOrderId: text("midtrans_order_id").notNull().unique(),
  // Amount in integer cents
  amount: integer("amount").notNull(),
  // Payment status
  status: paymentRequestStatus("status").default("pending").notNull(),
  // Payment details from Midtrans
  paymentType: text("payment_type"), // e.g., "gopay", "qris", "bank_transfer"
  fraudStatus: text("fraud_status"), // e.g., "accept", "deny", "challenge"
  // Timestamps
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [
  index("idx_payment_requests_order_id").on(t.orderId),
  index("idx_payment_requests_share_id").on(t.shareId),
  index("idx_payment_requests_tenant_created").on(t.tenantId, t.createdAt),
]);
