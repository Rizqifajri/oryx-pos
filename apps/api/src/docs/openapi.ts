import type { INestApplication } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from "@nestjs/swagger";
import { z, type ZodType } from "zod";

import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from "../modules/auth/auth.schema";
import {
  createCategorySchema,
  updateCategorySchema,
} from "../modules/category/category.schema";
import {
  createCustomerSchema,
  updateCustomerSchema,
} from "../modules/customer/customer.schema";
import {
  createFeedbackSchema,
  feedbackQuerySchema,
} from "../modules/feedback/feedback.schema";
import {
  bulkUpdateAvailabilitySchema,
  createMenuSchema,
  menuQuerySchema,
  toggleAvailabilitySchema,
  updateMenuSchema,
} from "../modules/menu/menu.schema";
import {
  createOrderSchema,
  updateOrderStatusSchema,
} from "../modules/order/order.schema";
import {
  createPaymentSchema,
  midtransWebhookSchema,
} from "../modules/payment/payment.schema";
import {
  createPermissionSchema,
  updatePermissionSchema,
} from "../modules/permission/permission.schema";
import {
  createRolePresetSchema,
  updateRolePresetSchema,
} from "../modules/role/role-preset.schema";
import { createRoleSchema, updateRoleSchema } from "../modules/role/role.schema";
import {
  closeSessionSchema,
  createBillPaymentSchema,
  createServiceRequestSchema,
  createSessionOrderSchema,
  lockBillSchema,
  mergeSessionSchema,
  payShareSchema,
  settleSessionSchema,
  splitBillSchema,
  transferSessionSchema,
} from "../modules/table-session/table-session.schema";
import {
  createTableSchema,
  updateTableSchema,
  updateTableStatusSchema,
} from "../modules/table/table.schema";
import {
  branchAccessSchema,
  createBranchSchema,
  createTenantSchema,
  moveUserSchema,
  pushMenuSchema,
  updateTenantSchema,
} from "../modules/tenant/tenant.schema";
import { createTransactionSchema } from "../modules/transaction/transaction.schema";
import { createUserSchema, updateUserSchema } from "../modules/user/user.schema";

type HttpMethod = "get" | "post" | "patch" | "put" | "delete";

interface QueryParamDoc {
  name: string;
  description: string;
  required?: boolean;
  type?: "string" | "integer" | "boolean";
  enum?: string[];
  example?: unknown;
}

interface EndpointDoc {
  summary: string;
  description: string;
  security?: "public" | "guest" | "staff";
  body?: ZodType;
  multipartFile?: { fieldName: string; description: string };
  requestExample?: unknown;
  query?: ZodType;
  queryParams?: QueryParamDoc[];
  responseStatus?: number;
  responseExample?: unknown;
}

const SAMPLE_UUID = "550e8400-e29b-41d4-a716-446655440000";
const SAMPLE_UUID_2 = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";

const TENANT_QUERY_PARAM: QueryParamDoc = {
  name: "tenantId",
  description: "Optional tenant UUID filter (for GLOBAL users or master-branch scope).",
  type: "string",
  example: SAMPLE_UUID,
};

const ENDPOINT_DOCS: Record<string, EndpointDoc> = {
  // ── Root ────────────────────────────────────────────────────────────────────
  "GET /": {
    summary: "Health check",
    description: "Public root health check verifying the API server is running.",
    security: "public",
    responseExample: { success: true, message: "dio-sys-be is running" },
  },

  // ── Auth ────────────────────────────────────────────────────────────────────
  "POST /api/v1/auth/register": {
    summary: "Register business & owner account",
    description:
      "Creates a new tenant, default Admin role with all tenant permissions, preset staff roles, and the owner user account. Public endpoint.",
    security: "public",
    body: registerSchema,
    requestExample: {
      name: "Budi Santoso",
      email: "rizqifajri51@gmail.com",
      phone: "+6281234567890",
      tenantName: "Kopi Nusantara",
      address: "Jl. Sudirman No. 45, Jakarta Selatan",
      businessType: "coffee_shop",
      password: "Password1!",
      country: "ID",
      province: "DKI Jakarta",
      city: "Jakarta Selatan",
      plan: "pro",
    },
    responseStatus: 201,
    responseExample: {
      success: true,
      data: { userId: SAMPLE_UUID, tenantId: SAMPLE_UUID_2 },
      message: "Registration successful",
    },
  },
  "POST /api/v1/auth/login": {
    summary: "Sign in with email & password",
    description:
      "Authenticates a staff or global user and returns a short-lived JWT access token, refresh token, and user context with permissions. Public endpoint.",
    security: "public",
    body: loginSchema,
    requestExample: {
      email: "rizqifajri51@gmail.com",
      password: "Password1!",
    },
    responseExample: {
      success: true,
      data: {
        accessToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
        refreshToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
        user: {
          id: SAMPLE_UUID,
          name: "Budi Santoso",
          email: "rizqifajri51@gmail.com",
          tenantId: SAMPLE_UUID_2,
          scope: "TENANT",
          role: "Admin",
          permissions: ["menu:list", "order:list", "user:list"],
        },
      },
    },
  },
  "POST /api/v1/auth/refresh": {
    summary: "Refresh access token",
    description:
      "Exchanges a valid refresh token for a new access token and rotated refresh token. Public endpoint.",
    security: "public",
    body: refreshTokenSchema,
    requestExample: {
      refreshToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    },
    responseExample: {
      success: true,
      data: {
        accessToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
        refreshToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      },
    },
  },
  "POST /api/v1/auth/logout": {
    summary: "Sign out current user",
    description:
      "Revokes the signed-in user's stored refresh token. Requires any signed-in staff bearer token.",
    responseExample: { success: true, message: "Logged out successfully" },
  },
  "POST /api/v1/auth/verify-email": {
    summary: "Verify registered email address",
    description:
      "Consumes the verification token sent to the user's email after registration so they can sign in for the first time. Public endpoint.",
    security: "public",
    body: verifyEmailSchema,
    requestExample: { token: "raw-verification-token" },
    responseExample: { success: true, message: "Email verified successfully" },
  },
  "POST /api/v1/auth/resend-verification": {
    summary: "Resend verification email",
    description:
      "Issues a fresh 24-hour email verification link if the account exists and is not yet verified. Public endpoint.",
    security: "public",
    body: resendVerificationSchema,
    requestExample: { email: "rizqifajri51@gmail.com" },
    responseExample: {
      success: true,
      message: "If that email exists and is unverified, a verification link has been sent",
    },
  },
  "POST /api/v1/auth/forgot-password": {
    summary: "Request password reset email",
    description:
      "Sends a 1-hour password reset link via Resend if the email is registered. Public endpoint.",
    security: "public",
    body: forgotPasswordSchema,
    requestExample: { email: "rizqifajri51@gmail.com" },
    responseExample: {
      success: true,
      message: "If that email is registered, a password reset link has been sent",
    },
  },
  "POST /api/v1/auth/reset-password": {
    summary: "Reset or set initial password",
    description:
      "Sets a new password using a valid token from either forgot-password or new-user invitation emails, and marks the user's email as verified. Public endpoint.",
    security: "public",
    body: resetPasswordSchema,
    requestExample: { token: "raw-reset-or-invite-token", password: "NewPassword123" },
    responseExample: {
      success: true,
      message: "Password has been set. You can now sign in.",
    },
  },
  "GET /api/v1/auth/me": {
    summary: "Get current user profile & permissions",
    description:
      "Returns the authenticated user's profile, avatarUrl, tenant scope, accessible branches, and effective permissions.",
    responseExample: {
      success: true,
      data: {
        id: SAMPLE_UUID,
        name: "Budi Santoso",
        email: "rizqifajri51@gmail.com",
        avatarUrl: null,
        tenantId: SAMPLE_UUID_2,
        scope: "TENANT",
        role: { id: SAMPLE_UUID, name: "Admin" },
        permissions: ["menu:list", "order:list"],
      },
    },
  },
  "PATCH /api/v1/auth/me": {
    summary: "Update current user profile",
    description:
      "Updates the signed-in user's own display name and/or avatarUrl (R2 presigned URL or null to remove).",
    body: updateProfileSchema,
    requestExample: { name: "Rizqi Fajri", avatarUrl: "https://..." },
    responseExample: {
      success: true,
      data: { id: SAMPLE_UUID, name: "Rizqi Fajri", email: "rizqifajri51@gmail.com", avatarUrl: "https://..." },
      message: "Profile updated",
    },
  },
  "POST /api/v1/auth/change-password": {
    summary: "Change current user password",
    description: "Verifies the current password and updates it to a new strong password.",
    body: changePasswordSchema,
    requestExample: { currentPassword: "OldPassword1", newPassword: "NewPassword123" },
    responseExample: { success: true, message: "Password updated successfully" },
  },

  // ── Categories ──────────────────────────────────────────────────────────────
  "GET /api/v1/categories": {
    summary: "List categories",
    description:
      "Lists menu categories scoped to the caller's tenant (or filtered by `tenantId` for GLOBAL users). Requires `category:list`.",
    queryParams: [TENANT_QUERY_PARAM],
    responseExample: {
      success: true,
      data: [
        { id: SAMPLE_UUID, tenantId: SAMPLE_UUID_2, name: "Signature Coffee", createdAt: "2026-10-01" },
      ],
    },
  },
  "GET /api/v1/categories/tenant/{tenantId}": {
    summary: "List categories by tenant",
    description: "Lists all categories belonging to a specific tenant. Requires `category:list`.",
    responseExample: {
      success: true,
      data: [{ id: SAMPLE_UUID, tenantId: SAMPLE_UUID_2, name: "Signature Coffee" }],
    },
  },
  "GET /api/v1/categories/{id}": {
    summary: "Get category by ID",
    description: "Fetches a single category by UUID. Requires `category:view`.",
    responseExample: {
      success: true,
      data: { id: SAMPLE_UUID, tenantId: SAMPLE_UUID_2, name: "Signature Coffee" },
    },
  },
  "POST /api/v1/categories": {
    summary: "Create category",
    description: "Creates a new menu category. Requires `category:manage` or `category:create`.",
    body: createCategorySchema,
    requestExample: { name: "Cold Brew & Tea", tenantId: SAMPLE_UUID_2 },
    responseStatus: 201,
    responseExample: {
      success: true,
      data: { id: SAMPLE_UUID, tenantId: SAMPLE_UUID_2, name: "Cold Brew & Tea" },
    },
  },
  "PATCH /api/v1/categories/{id}": {
    summary: "Update category",
    description: "Updates an existing category's name. Requires `category:manage` or `category:update`.",
    body: updateCategorySchema,
    requestExample: { name: "Artisan Tea" },
    responseExample: {
      success: true,
      data: { id: SAMPLE_UUID, tenantId: SAMPLE_UUID_2, name: "Artisan Tea" },
    },
  },
  "DELETE /api/v1/categories/{id}": {
    summary: "Delete category",
    description: "Deletes a category if it has no dependent menus. Requires `category:manage` or `category:delete`.",
    responseExample: { success: true, message: "Category deleted successfully" },
  },

  // ── Customers ───────────────────────────────────────────────────────────────
  "GET /api/v1/customers": {
    summary: "List customers",
    description: "Lists CRM customers scoped to the tenant. Requires `customer:list`.",
    queryParams: [TENANT_QUERY_PARAM],
    responseExample: {
      success: true,
      data: [
        { id: SAMPLE_UUID, tenantId: SAMPLE_UUID_2, name: "Siti Aminah", phone: "+628111222333", email: "siti@example.com" },
      ],
    },
  },
  "GET /api/v1/customers/tenant/{tenantId}": {
    summary: "List customers by tenant",
    description: "Lists customers for a specific tenant UUID. Requires `customer:list`.",
    responseExample: {
      success: true,
      data: [{ id: SAMPLE_UUID, tenantId: SAMPLE_UUID_2, name: "Siti Aminah", phone: "+628111222333" }],
    },
  },
  "GET /api/v1/customers/{id}": {
    summary: "Get customer by ID",
    description: "Fetches a single customer record. Requires `customer:view`.",
    responseExample: {
      success: true,
      data: { id: SAMPLE_UUID, tenantId: SAMPLE_UUID_2, name: "Siti Aminah", phone: "+628111222333" },
    },
  },
  "POST /api/v1/customers": {
    summary: "Create customer",
    description: "Registers a new customer profile. Requires `customer:manage` or `customer:create`.",
    body: createCustomerSchema,
    requestExample: {
      tenantId: SAMPLE_UUID_2,
      name: "Siti Aminah",
      phone: "+628111222333",
      email: "siti@example.com",
    },
    responseStatus: 201,
    responseExample: {
      success: true,
      data: { id: SAMPLE_UUID, tenantId: SAMPLE_UUID_2, name: "Siti Aminah", phone: "+628111222333" },
    },
  },
  "PATCH /api/v1/customers/{id}": {
    summary: "Update customer",
    description: "Updates customer details. Requires `customer:manage` or `customer:update`.",
    body: updateCustomerSchema,
    requestExample: { name: "Siti Aminah Putri", phone: "+628111222444" },
    responseExample: {
      success: true,
      data: { id: SAMPLE_UUID, name: "Siti Aminah Putri", phone: "+628111222444" },
    },
  },
  "DELETE /api/v1/customers/{id}": {
    summary: "Delete customer",
    description: "Deletes a customer record. Requires `customer:manage` or `customer:delete`.",
    responseExample: { success: true, message: "Customer deleted successfully" },
  },

  // ── Menus ───────────────────────────────────────────────────────────────────
  "GET /api/v1/menus": {
    summary: "List menu items (paginated)",
    description:
      "Returns paginated menu items with filtering by tenant, category, availability, and search keyword. Requires `menu:list`.",
    query: menuQuerySchema,
    responseExample: {
      success: true,
      data: {
        items: [
          {
            id: SAMPLE_UUID,
            tenantId: SAMPLE_UUID_2,
            categoryId: SAMPLE_UUID,
            name: "Es Kopi Susu Gula Aren",
            description: "Espresso dengan susu segar dan gula aren asli",
            price: 28000,
            isAvailable: true,
            isPopular: true,
            badge: "best_seller",
            imageUrl: "https://cdn.example.com/menus/kopi-susu.jpg",
          },
        ],
        pagination: { page: 1, limit: 20, total: 49, totalPages: 3 },
      },
    },
  },
  "GET /api/v1/menus/tenant/{tenantId}": {
    summary: "List menus by tenant",
    description: "Lists all menus for a specific tenant UUID. Requires `menu:list`.",
    responseExample: { success: true, data: [] },
  },
  "GET /api/v1/menus/category/{categoryId}": {
    summary: "List menus by category",
    description: "Lists all menus under a specific category UUID. Requires `menu:list`.",
    responseExample: { success: true, data: [] },
  },
  "GET /api/v1/menus/{id}": {
    summary: "Get menu item by ID",
    description: "Fetches detailed information for a single menu item. Requires `menu:view`.",
    responseExample: {
      success: true,
      data: {
        id: SAMPLE_UUID,
        name: "Es Kopi Susu Gula Aren",
        price: 28000,
        isAvailable: true,
        badge: "best_seller",
      },
    },
  },
  "POST /api/v1/menus": {
    summary: "Create menu item",
    description:
      "Creates a new menu item (price in integer IDR/cents). Requires `menu:manage` or `menu:create`.",
    body: createMenuSchema,
    requestExample: {
      tenantId: SAMPLE_UUID_2,
      categoryId: SAMPLE_UUID,
      name: "Matcha Latte",
      description: "Uji matcha Jepang dengan susu oat",
      price: 35000,
      imageUrl: "https://cdn.example.com/menus/matcha.jpg",
      isAvailable: true,
      isPopular: false,
      badge: "new",
    },
    responseStatus: 201,
    responseExample: {
      success: true,
      data: { id: SAMPLE_UUID, name: "Matcha Latte", price: 35000, isAvailable: true },
    },
  },
  "PATCH /api/v1/menus/bulk/availability": {
    summary: "Bulk update menu availability",
    description:
      "Enables or disables availability for multiple menu IDs at once. Requires `menu:manage` or `menu:update`.",
    body: bulkUpdateAvailabilitySchema,
    requestExample: { ids: [SAMPLE_UUID, SAMPLE_UUID_2], isAvailable: false },
    responseExample: { success: true, data: { updatedCount: 2 } },
  },
  "PATCH /api/v1/menus/{id}/availability": {
    summary: "Toggle single menu availability",
    description:
      "Quickly marks a menu item as available or sold out. Requires `menu:manage` or `menu:update`.",
    body: toggleAvailabilitySchema,
    requestExample: { isAvailable: false },
    responseExample: { success: true, data: { id: SAMPLE_UUID, isAvailable: false } },
  },
  "PATCH /api/v1/menus/{id}": {
    summary: "Update menu item",
    description: "Updates fields on an existing menu item. Requires `menu:manage` or `menu:update`.",
    body: updateMenuSchema,
    requestExample: { price: 38000, badge: "chef_pick" },
    responseExample: { success: true, data: { id: SAMPLE_UUID, price: 38000, badge: "chef_pick" } },
  },
  "DELETE /api/v1/menus/{id}": {
    summary: "Delete menu item",
    description: "Soft-deletes a menu item. Requires `menu:manage` or `menu:delete`.",
    responseExample: { success: true, message: "Menu item deleted successfully" },
  },

  // ── Orders ──────────────────────────────────────────────────────────────────
  "GET /api/v1/orders": {
    summary: "List orders (paginated)",
    description:
      "Returns paginated POS & QR orders with optional filters (`tenantId`, `status`, `tableId`, `orderType`, `page`, `limit`). Requires `order:list`.",
    queryParams: [
      TENANT_QUERY_PARAM,
      { name: "status", description: "Filter by order status", type: "string", enum: ["NEW", "PROCESSING", "COMPLETED", "CANCELED"] },
      { name: "tableId", description: "Filter by table UUID", type: "string", example: SAMPLE_UUID },
      { name: "orderType", description: "Filter by order type", type: "string", enum: ["DINE_IN", "DINE_OUT"] },
      { name: "page", description: "Page number (1-based)", type: "integer", example: 1 },
      { name: "limit", description: "Items per page", type: "integer", example: 20 },
    ],
    responseExample: {
      success: true,
      data: {
        items: [
          {
            id: SAMPLE_UUID,
            orderType: "DINE_IN",
            status: "NEW",
            totalAmount: 56000,
            items: [{ menuId: SAMPLE_UUID, menuName: "Es Kopi Susu", quantity: 2, price: 28000 }],
          },
        ],
        pagination: { page: 1, limit: 20, total: 168, totalPages: 9 },
      },
    },
  },
  "GET /api/v1/orders/{id}": {
    summary: "Get order by ID",
    description: "Fetches a single order with its line items. Requires `order:view`.",
    responseExample: {
      success: true,
      data: { id: SAMPLE_UUID, status: "PROCESSING", totalAmount: 56000, items: [] },
    },
  },
  "POST /api/v1/orders": {
    summary: "Create staff/cashier order",
    description: "Creates a new DINE_IN or DINE_OUT order from the POS cashier. Requires `order:manage` or `order:create`.",
    body: createOrderSchema,
    requestExample: {
      tenantId: SAMPLE_UUID_2,
      tableId: SAMPLE_UUID,
      orderType: "DINE_IN",
      items: [{ menuId: SAMPLE_UUID, quantity: 2, note: "Less ice" }],
    },
    responseStatus: 201,
    responseExample: {
      success: true,
      data: { id: SAMPLE_UUID, status: "NEW", totalAmount: 56000 },
    },
  },
  "PATCH /api/v1/orders/{id}/status": {
    summary: "Update order status",
    description: "Transitions an order status (`NEW` → `PROCESSING` → `COMPLETED` or `CANCELED`). Requires `order:manage` or `order:update`.",
    body: updateOrderStatusSchema,
    requestExample: { status: "PROCESSING" },
    responseExample: { success: true, data: { id: SAMPLE_UUID, status: "PROCESSING" } },
  },
  "DELETE /api/v1/orders/{id}": {
    summary: "Delete order",
    description: "Deletes an order record. Requires `order:manage` or `order:delete`.",
    responseExample: { success: true, message: "Order deleted successfully" },
  },

  // ── Payments ────────────────────────────────────────────────────────────────
  "POST /api/v1/payments/webhook": {
    summary: "Midtrans payment webhook",
    description:
      "Receives asynchronous payment status notifications from Midtrans and reconciles order/bill/share payments. Verified via signature key. Public endpoint.",
    security: "public",
    body: midtransWebhookSchema,
    requestExample: {
      order_id: "ORD-123456",
      status_code: "200",
      gross_amount: "56000.00",
      signature_key: "abc123...",
      transaction_status: "settlement",
      payment_type: "qris",
    },
    responseExample: { success: true, data: { status: "processed" } },
  },
  "POST /api/v1/payments/public/create": {
    summary: "Create public Midtrans Snap payment",
    description: "Initiates a Midtrans Snap transaction for an order from a public checkout flow. Public endpoint.",
    security: "public",
    body: createPaymentSchema,
    requestExample: { orderId: SAMPLE_UUID, method: "qris" },
    responseStatus: 201,
    responseExample: {
      success: true,
      data: { snapToken: "snap-token-123", redirectUrl: "https://app.sandbox.midtrans.com/snap/v2/vtweb/..." },
    },
  },
  "POST /api/v1/payments/create": {
    summary: "Create staff Midtrans payment",
    description: "Initiates a Midtrans Snap payment for an order from the POS cashier. Requires `transaction:create` or `transaction:manage`.",
    body: createPaymentSchema,
    requestExample: { orderId: SAMPLE_UUID, method: "qris" },
    responseStatus: 201,
    responseExample: {
      success: true,
      data: { snapToken: "snap-token-123", redirectUrl: "https://app.sandbox.midtrans.com/snap/v2/vtweb/..." },
    },
  },
  "GET /api/v1/payments/order/{orderId}": {
    summary: "Get payments for an order",
    description: "Lists payment attempts linked to a specific order UUID. Requires `transaction:view`.",
    responseExample: { success: true, data: [] },
  },
  "GET /api/v1/payments": {
    summary: "List payment requests",
    description: "Lists payment requests scoped to the tenant. Requires `transaction:list`.",
    queryParams: [TENANT_QUERY_PARAM],
    responseExample: { success: true, data: [] },
  },
  "GET /api/v1/payments/{id}": {
    summary: "Get payment request by ID",
    description: "Fetches a single payment request by UUID. Requires `transaction:view`.",
    responseExample: { success: true, data: { id: SAMPLE_UUID, status: "paid", amount: 56000 } },
  },

  // ── Permissions ─────────────────────────────────────────────────────────────
  "GET /api/v1/permissions": {
    summary: "List all permissions",
    description: "Lists all system RBAC permissions. Requires `permission:list`.",
    responseExample: { success: true, data: [{ id: SAMPLE_UUID, name: "menu:list", description: "View menus" }] },
  },
  "GET /api/v1/permissions/{id}": {
    summary: "Get permission by ID",
    description: "Fetches a single permission definition. Requires `permission:view`.",
    responseExample: { success: true, data: { id: SAMPLE_UUID, name: "menu:list" } },
  },
  "POST /api/v1/permissions": {
    summary: "Create permission",
    description: "Creates a new RBAC permission key (GLOBAL users only). Requires any signed-in user with GLOBAL scope.",
    body: createPermissionSchema,
    requestExample: { name: "feedback:list", description: "View customer feedbacks" },
    responseStatus: 201,
    responseExample: { success: true, data: { id: SAMPLE_UUID, name: "feedback:list" } },
  },
  "PATCH /api/v1/permissions/{id}": {
    summary: "Update permission",
    description: "Updates a permission's name or description (GLOBAL users only).",
    body: updatePermissionSchema,
    requestExample: { description: "List and filter customer feedback" },
    responseExample: { success: true, data: { id: SAMPLE_UUID, name: "feedback:list" } },
  },
  "DELETE /api/v1/permissions/{id}": {
    summary: "Delete permission",
    description: "Deletes a permission key (GLOBAL users only).",
    responseExample: { success: true, message: "Permission deleted successfully" },
  },

  // ── Roles & Role Presets ────────────────────────────────────────────────────
  "GET /api/v1/roles": {
    summary: "List roles",
    description: "Lists roles visible to the caller's tenant. Requires `role:list`.",
    responseExample: { success: true, data: [{ id: SAMPLE_UUID, name: "Cashier", scope: "TENANT" }] },
  },
  "GET /api/v1/roles/tenant/{tenantId}": {
    summary: "List roles by tenant",
    description: "Lists all roles belonging to a specific tenant UUID. Requires `role:list`.",
    responseExample: { success: true, data: [] },
  },
  "GET /api/v1/roles/{id}": {
    summary: "Get role by ID",
    description: "Fetches a role along with its assigned permissions. Requires `role:view`.",
    responseExample: { success: true, data: { id: SAMPLE_UUID, name: "Cashier", permissions: [] } },
  },
  "POST /api/v1/roles": {
    summary: "Create role",
    description: "Creates a new role with a set of permission IDs. Requires `role:manage` or `role:create`.",
    body: createRoleSchema,
    requestExample: {
      tenantId: SAMPLE_UUID_2,
      name: "Kitchen Staff",
      scope: "TENANT",
      permissionIds: [SAMPLE_UUID],
    },
    responseStatus: 201,
    responseExample: { success: true, data: { id: SAMPLE_UUID, name: "Kitchen Staff", scope: "TENANT" } },
  },
  "PATCH /api/v1/roles/{id}": {
    summary: "Update role",
    description: "Updates a role's name or assigned permissions. Requires `role:manage` or `role:update`.",
    body: updateRoleSchema,
    requestExample: { name: "Head Chef", permissionIds: [SAMPLE_UUID] },
    responseExample: { success: true, data: { id: SAMPLE_UUID, name: "Head Chef" } },
  },
  "DELETE /api/v1/roles/{id}": {
    summary: "Delete role",
    description: "Deletes a custom role. Requires `role:manage` or `role:delete`.",
    responseExample: { success: true, message: "Role deleted successfully" },
  },
  "GET /api/v1/role-presets": {
    summary: "List default role presets",
    description: "Lists platform-wide default role templates seeded into new tenants (GLOBAL scope only).",
    responseExample: { success: true, data: [{ key: "cashier", name: "Cashier", permissionIds: [] }] },
  },
  "POST /api/v1/role-presets": {
    summary: "Create default role preset",
    description: "Creates a new default role preset template (GLOBAL scope only).",
    body: createRolePresetSchema,
    requestExample: { key: "barista", name: "Barista", description: "Prepares beverages", permissionIds: [SAMPLE_UUID] },
    responseStatus: 201,
    responseExample: { success: true, data: { key: "barista", name: "Barista" } },
  },
  "PATCH /api/v1/role-presets/{key}": {
    summary: "Update default role preset",
    description: "Updates a role preset and syncs changes to tenants (GLOBAL scope only).",
    body: updateRolePresetSchema,
    requestExample: { name: "Lead Barista" },
    responseExample: { success: true, data: { key: "barista", name: "Lead Barista" } },
  },
  "DELETE /api/v1/role-presets/{key}": {
    summary: "Delete default role preset",
    description: "Removes a default role preset template (GLOBAL scope only).",
    responseExample: { success: true, message: "Default role deleted" },
  },

  // ── Public QR Table Ordering ────────────────────────────────────────────────
  "POST /api/v1/public/tables/{qrToken}/session": {
    summary: "Open or join table QR session",
    description:
      "Entry point when a guest scans a table QR code. Opens a new live session or joins the existing open session and returns a signed `guestToken`. Public endpoint.",
    security: "public",
    responseStatus: 201,
    responseExample: {
      success: true,
      data: {
        guestToken: "eyJhbGciOiJIUzI1NiJ9...",
        sessionId: SAMPLE_UUID,
        table: { id: SAMPLE_UUID, name: "Meja 04" },
        tenant: { id: SAMPLE_UUID_2, name: "Kopi Nusantara", slug: "kopi-nusantara", isOpen: true },
      },
    },
  },
  "GET /api/v1/public/tenants/{tenantId}/menu": {
    summary: "Get public guest menu",
    description: "Returns categories and available menu items for the QR ordering storefront. Public endpoint.",
    security: "public",
    responseExample: {
      success: true,
      data: { categories: [{ id: SAMPLE_UUID, name: "Coffee" }], items: [] },
    },
  },
  "GET /api/v1/public/sessions/{sessionId}": {
    summary: "Get guest table session view",
    description:
      "Returns the active table session, all submitted order rounds, running bill, split shares, and service request cooldowns. Requires `X-Guest-Token`.",
    security: "guest",
    responseExample: {
      success: true,
      data: {
        session: { id: SAMPLE_UUID, status: "open" },
        orders: [],
        bill: { status: "open", subtotal: 56000, taxAmount: 5600, serviceAmount: 2800, totalAmount: 64400 },
      },
    },
  },
  "POST /api/v1/public/sessions/{sessionId}/orders": {
    summary: "Submit guest order round",
    description:
      "Places a new order round for the table session. Supports `Idempotency-Key` header to prevent duplicate submissions. Requires `X-Guest-Token`.",
    security: "guest",
    body: createSessionOrderSchema,
    requestExample: {
      items: [{ menuId: SAMPLE_UUID, quantity: 2, note: "Sedikit gula" }],
    },
    responseStatus: 201,
    responseExample: {
      success: true,
      data: { id: SAMPLE_UUID, status: "NEW", totalAmount: 56000 },
    },
  },
  "POST /api/v1/public/orders/{orderId}/cancel": {
    summary: "Cancel guest order round",
    description: "Cancels an order round that is still in `NEW` status before the kitchen starts preparing it. Requires `X-Guest-Token`.",
    security: "guest",
    responseExample: { success: true, data: { id: SAMPLE_UUID, status: "CANCELED" } },
  },
  "GET /api/v1/public/sessions/{sessionId}/bill": {
    summary: "Get guest table bill",
    description: "Returns the computed bill breakdown (subtotal, tax, service charge, total, split shares). Requires `X-Guest-Token`.",
    security: "guest",
    responseExample: {
      success: true,
      data: { status: "open", subtotal: 56000, taxAmount: 5600, serviceAmount: 2800, totalAmount: 64400 },
    },
  },
  "POST /api/v1/public/sessions/{sessionId}/bill/lock": {
    summary: "Lock table bill for payment",
    description: "Locks the session bill while the guest pays online or requests the cashier. Requires `X-Guest-Token`.",
    security: "guest",
    body: lockBillSchema,
    requestExample: { method: "online" },
    responseExample: { success: true, data: { id: SAMPLE_UUID, status: "locked", paymentMethod: "online" } },
  },
  "POST /api/v1/public/bills/{billId}/payments": {
    summary: "Create payment for locked bill",
    description: "Creates or reuses a pending Midtrans Snap payment for the table bill. Requires `X-Guest-Token`.",
    security: "guest",
    body: createBillPaymentSchema,
    requestExample: { method: "online" },
    responseStatus: 201,
    responseExample: {
      success: true,
      data: { payment: { id: SAMPLE_UUID, snapToken: "snap-123", status: "pending" } },
    },
  },
  "POST /api/v1/public/bills/{billId}/cancel-payment": {
    summary: "Cancel pending bill payment",
    description: "Cancels an active pending payment and unlocks the bill so the table can continue ordering. Requires `X-Guest-Token`.",
    security: "guest",
    responseExample: { success: true, data: { status: "open" } },
  },
  "GET /api/v1/public/payments/{paymentId}": {
    summary: "Poll guest payment status",
    description: "Checks payment status and reconciles with Midtrans if still pending. Requires `X-Guest-Token`.",
    security: "guest",
    responseExample: {
      success: true,
      data: { payment: { id: SAMPLE_UUID, status: "paid" }, bill: { status: "paid" } },
    },
  },
  "POST /api/v1/public/sessions/{sessionId}/service-requests": {
    summary: "Send table service request",
    description:
      "Calls a waiter or requests water, cutlery, or the bill (rate-limited to 1 per type per minute). Requires `X-Guest-Token`.",
    security: "guest",
    body: createServiceRequestSchema,
    requestExample: { type: "call_waiter", note: "Minta tambahan tisu" },
    responseStatus: 201,
    responseExample: { success: true, data: { id: SAMPLE_UUID, retryAt: "2026-12-01T01:00:00.000Z" } },
  },
  "POST /api/v1/public/sessions/{sessionId}/bill/split": {
    summary: "Split table bill",
    description: "Splits the session bill either equally (`equal`) or by selected items (`by_items`). Requires `X-Guest-Token`.",
    security: "guest",
    body: splitBillSchema,
    requestExample: { mode: "equal", parts: 2 },
    responseExample: { success: true, data: { splitMode: "equal", shares: [] } },
  },
  "POST /api/v1/public/sessions/{sessionId}/bill/split/cancel": {
    summary: "Cancel split bill",
    description: "Cancels an unpaid split bill so the table can pay in full or re-split. Requires `X-Guest-Token`.",
    security: "guest",
    responseExample: { success: true, data: { splitMode: null, shares: [] } },
  },
  "POST /api/v1/public/bills/{billId}/shares/{shareId}/payments": {
    summary: "Pay a split bill share",
    description: "Initiates a Midtrans payment for one share of a split bill. Requires `X-Guest-Token`.",
    security: "guest",
    responseStatus: 201,
    responseExample: { success: true, data: { payment: { id: SAMPLE_UUID, snapToken: "snap-share-123" } } },
  },
  "POST /api/v1/public/sessions/{sessionId}/follow": {
    summary: "Follow merged table session",
    description: "Issues a new `guestToken` pointing to the target session after a table merge. Requires `X-Guest-Token`.",
    security: "guest",
    responseExample: { success: true, data: { guestToken: "eyJ...", sessionId: SAMPLE_UUID_2 } },
  },
  "GET /api/v1/public/sessions/{sessionId}/events": {
    summary: "Subscribe to session SSE stream",
    description:
      "Server-Sent Events stream pushing real-time updates (`order.updated`, `bill.updated`, `payment.updated`, `session.closed`, `service_request.created`). Pass `X-Guest-Token` header or `?token=` query param.",
    security: "guest",
    queryParams: [
      { name: "token", description: "Guest session token (alternative to X-Guest-Token for EventSource)", type: "string" },
    ],
    responseExample: "data: {\"type\":\"order.updated\"}\n\n",
  },
  "POST /api/v1/public/sessions/{sessionId}/feedbacks": {
    summary: "Submit guest emoticon feedback",
    description:
      "Submits overall dining satisfaction (1–5 emoticon scale) and optional per-menu ratings for the table session. Requires `X-Guest-Token`.",
    security: "guest",
    body: createFeedbackSchema,
    requestExample: {
      overallRating: 5,
      customerName: "Andi",
      comment: "Kopinya mantap dan pelayanan cepat!",
      items: [{ menuId: SAMPLE_UUID, rating: 5 }],
    },
    responseStatus: 201,
    responseExample: {
      success: true,
      data: { id: SAMPLE_UUID, overallRating: 5, customerName: "Andi" },
      message: "Terima kasih atas ulasan Anda!",
    },
  },

  // ── Staff Sessions & Service Requests ───────────────────────────────────────
  "GET /api/v1/sessions/active": {
    summary: "List active table sessions",
    description: "Lists all open/billing table sessions with order counts and running bills. Requires `table:list`.",
    queryParams: [TENANT_QUERY_PARAM],
    responseExample: { success: true, data: [] },
  },
  "GET /api/v1/sessions/{id}": {
    summary: "Get staff session view",
    description: "Returns full order and bill details for a single table session. Requires `table:view`.",
    responseExample: { success: true, data: { id: SAMPLE_UUID, status: "open", orders: [], bill: {} } },
  },
  "POST /api/v1/sessions/{id}/settle": {
    summary: "Settle table session bill",
    description:
      "Records manual/cashier settlement (cash, QRIS, debit, transfer) for a table session. Requires `transaction:manage` or `transaction:create`.",
    body: settleSessionSchema,
    requestExample: { paymentMethod: "cash" },
    responseExample: { success: true, data: { status: "paid" } },
  },
  "POST /api/v1/sessions/{id}/split": {
    summary: "Split session bill (staff)",
    description: "Splits a table session bill from the cashier screen. Requires `transaction:manage` or `transaction:create`.",
    body: splitBillSchema,
    requestExample: { mode: "equal", parts: 2 },
    responseExample: { success: true, data: { splitMode: "equal", shares: [] } },
  },
  "POST /api/v1/sessions/{id}/split/cancel": {
    summary: "Cancel split bill (staff)",
    description: "Cancels an unpaid split bill on a session. Requires `transaction:manage` or `transaction:create`.",
    responseExample: { success: true, data: { splitMode: null } },
  },
  "POST /api/v1/sessions/{id}/shares/{shareId}/pay": {
    summary: "Pay split share at cashier",
    description: "Marks a single split share as paid by a cashier method. Requires `transaction:manage` or `transaction:create`.",
    body: payShareSchema,
    requestExample: { paymentMethod: "qris" },
    responseExample: { success: true, data: { shareId: SAMPLE_UUID, status: "paid" } },
  },
  "POST /api/v1/sessions/{id}/transfer": {
    summary: "Transfer session to another table",
    description: "Moves guests and their orders to a vacant target table. Requires `table:manage` or `table:update`.",
    body: transferSessionSchema,
    requestExample: { toTableId: SAMPLE_UUID_2 },
    responseExample: { success: true, data: { id: SAMPLE_UUID, tableId: SAMPLE_UUID_2 } },
  },
  "POST /api/v1/sessions/{id}/merge": {
    summary: "Merge two table sessions",
    description: "Combines orders from the source session into another active session. Requires `table:manage` or `table:update`.",
    body: mergeSessionSchema,
    requestExample: { intoSessionId: SAMPLE_UUID_2 },
    responseExample: { success: true, data: { id: SAMPLE_UUID_2 } },
  },
  "POST /api/v1/sessions/{id}/unlock-bill": {
    summary: "Unlock stuck session bill",
    description: "Cancels a locked payment attempt so guests at the table can order again. Requires `table:manage` or `table:update`.",
    responseExample: { success: true, data: { status: "open" } },
  },
  "POST /api/v1/sessions/{id}/close": {
    summary: "Close table session",
    description: "Closes a table session (pass `force: true` to void unpaid orders). Requires `table:manage` or `table:update`.",
    body: closeSessionSchema,
    requestExample: { force: false, reason: "Customer left" },
    responseExample: { success: true, data: { id: SAMPLE_UUID, status: "closed" } },
  },
  "GET /api/v1/service-requests": {
    summary: "List pending service requests",
    description: "Lists unhandled guest service requests (waiter calls, water, bill). Requires `order:list`.",
    queryParams: [TENANT_QUERY_PARAM],
    responseExample: { success: true, data: [] },
  },
  "PATCH /api/v1/service-requests/{id}/handle": {
    summary: "Mark service request handled",
    description: "Marks a guest service request as handled by staff. Requires `order:manage` or `order:update`.",
    responseExample: { success: true, data: { id: SAMPLE_UUID, status: "handled" } },
  },

  // ── Tables ──────────────────────────────────────────────────────────────────
  "GET /api/v1/tables": {
    summary: "List tables",
    description: "Lists restaurant tables with optional `tenantId` and `status` filters. Requires `table:list`.",
    queryParams: [
      TENANT_QUERY_PARAM,
      { name: "status", description: "Filter by table status", type: "string", enum: ["AVAILABLE", "OCCUPIED", "RESERVED"] },
    ],
    responseExample: {
      success: true,
      data: [{ id: SAMPLE_UUID, name: "Meja 01", capacity: 4, status: "AVAILABLE" }],
    },
  },
  "GET /api/v1/tables/tenant/{tenantId}": {
    summary: "List tables by tenant",
    description: "Lists all tables for a specific tenant UUID. Requires `table:list`.",
    responseExample: { success: true, data: [] },
  },
  "GET /api/v1/tables/{id}": {
    summary: "Get table by ID",
    description: "Fetches a single table by UUID. Requires `table:view`.",
    responseExample: { success: true, data: { id: SAMPLE_UUID, name: "Meja 01", capacity: 4, status: "AVAILABLE" } },
  },
  "GET /api/v1/tables/{id}/qr": {
    summary: "Get table QR ordering URL",
    description: "Returns the table's `qrToken` and public ordering path (`/order/{tenantSlug}/{qrToken}`). Requires `table:view`.",
    responseExample: {
      success: true,
      data: {
        tableId: SAMPLE_UUID,
        tableName: "Meja 01",
        tenantSlug: "kopi-nusantara",
        qrToken: "abc123token",
        path: "/order/kopi-nusantara/abc123token",
      },
    },
  },
  "POST /api/v1/tables/{id}/rotate-qr": {
    summary: "Rotate table QR token",
    description: "Generates a new QR token for the table, invalidating previously printed codes. Requires `table:manage` or `table:update`.",
    responseExample: {
      success: true,
      data: { tableId: SAMPLE_UUID, qrToken: "new-token-xyz", path: "/order/kopi-nusantara/new-token-xyz" },
    },
  },
  "POST /api/v1/tables": {
    summary: "Create table",
    description: "Creates a new restaurant table and generates its initial QR token. Requires `table:manage` or `table:create`.",
    body: createTableSchema,
    requestExample: { tenantId: SAMPLE_UUID_2, name: "Meja 05", capacity: 4, status: "AVAILABLE" },
    responseStatus: 201,
    responseExample: { success: true, data: { id: SAMPLE_UUID, name: "Meja 05", capacity: 4, status: "AVAILABLE" } },
  },
  "PATCH /api/v1/tables/{id}/status": {
    summary: "Update table status",
    description: "Changes a table's availability status. Requires `table:manage` or `table:update`.",
    body: updateTableStatusSchema,
    requestExample: { status: "RESERVED" },
    responseExample: { success: true, data: { id: SAMPLE_UUID, status: "RESERVED" } },
  },
  "PATCH /api/v1/tables/{id}": {
    summary: "Update table",
    description: "Updates a table's name, capacity, or status. Requires `table:manage` or `table:update`.",
    body: updateTableSchema,
    requestExample: { name: "VIP 01", capacity: 8 },
    responseExample: { success: true, data: { id: SAMPLE_UUID, name: "VIP 01", capacity: 8 } },
  },
  "DELETE /api/v1/tables/{id}": {
    summary: "Delete table",
    description: "Deletes a table if it has no active orders. Requires `table:manage` or `table:delete`.",
    responseExample: { success: true, message: "Table deleted successfully" },
  },

  // ── Tenants & Branches ──────────────────────────────────────────────────────
  "GET /api/v1/tenants": {
    summary: "List all tenants",
    description: "Lists all tenants in the platform (GLOBAL scope). Requires `tenant:list`.",
    responseExample: { success: true, data: [{ id: SAMPLE_UUID_2, name: "Kopi Nusantara", slug: "kopi-nusantara" }] },
  },
  "GET /api/v1/tenants/me": {
    summary: "Get current tenant",
    description: "Returns the signed-in user's current tenant profile. Requires any signed-in user.",
    responseExample: { success: true, data: { id: SAMPLE_UUID_2, name: "Kopi Nusantara", isOpen: true } },
  },
  "PATCH /api/v1/tenants/me": {
    summary: "Update current tenant",
    description: "Updates the caller's own tenant settings (including `isOpen` for QR ordering and `menuTheme`, the public menu design; unset theme fields inherit the master tenant's). Requires `tenant:manage-own`.",
    body: updateTenantSchema,
    requestExample: {
      isOpen: true,
      tagline: "Freshly brewed daily",
      menuTheme: {
        logoUrl: "branding/<tenant-id>/<uuid>.png",
        banners: [
          { imageUrl: "branding/<tenant-id>/<uuid>.jpg", menuId: SAMPLE_UUID },
          { imageUrl: "branding/<tenant-id>/<uuid>.jpg", url: "https://instagram.com/kopinusantara" },
        ],
        colors: { ink: "#1F3A2E", accent: "#C08A2E" },
        font: "inter",
        radius: "round",
        layout: { showCategoryRail: false, cardStyle: "list" },
      },
    },
    responseExample: { success: true, data: { id: SAMPLE_UUID_2, isOpen: true, tagline: "Freshly brewed daily" } },
  },
  "DELETE /api/v1/tenants/me": {
    summary: "Delete current tenant",
    description: "Deletes the caller's own tenant. Requires `tenant:manage-own`.",
    responseExample: { success: true, message: "Tenant deleted successfully" },
  },
  "GET /api/v1/tenants/branches": {
    summary: "List branches",
    description: "Lists branches under the master tenant. Requires `branch:list` or `branch:manage`.",
    responseExample: { success: true, data: [] },
  },
  "GET /api/v1/tenants/branches/summary": {
    summary: "Get branches summary",
    description: "Returns aggregated sales and order metrics across branches. Requires `branch:list` or `branch:manage`.",
    responseExample: { success: true, data: [] },
  },
  "POST /api/v1/tenants/branches/push-menu": {
    summary: "Push menu items to branches",
    description: "Copies or syncs selected menu items from the master tenant to target branches. Requires `branch:manage`.",
    body: pushMenuSchema,
    requestExample: { targetTenantIds: [SAMPLE_UUID], menuIds: [SAMPLE_UUID_2] },
    responseExample: { success: true, data: { synced: 1 } },
  },
  "GET /api/v1/tenants/branches/access/{userId}": {
    summary: "Get user branch access",
    description: "Lists branch tenant IDs a staff user can access. Requires `branch:manage`.",
    responseExample: { success: true, data: [SAMPLE_UUID_2] },
  },
  "PATCH /api/v1/tenants/branches/move-user/{userId}": {
    summary: "Move user to another branch",
    description: "Reassigns a user to another branch outlet with a role from that branch. Requires `branch:manage`.",
    body: moveUserSchema,
    requestExample: { tenantId: SAMPLE_UUID_2, roleId: SAMPLE_UUID },
    responseExample: { success: true, data: { id: SAMPLE_UUID, tenantId: SAMPLE_UUID_2 } },
  },
  "PATCH /api/v1/tenants/branches/access/{userId}": {
    summary: "Set user branch access",
    description: "Updates the list of branches a user can switch into. Requires `branch:manage`.",
    body: branchAccessSchema,
    requestExample: { tenantIds: [SAMPLE_UUID_2] },
    responseExample: { success: true, data: [SAMPLE_UUID_2] },
  },
  "POST /api/v1/tenants/branches": {
    summary: "Create branch",
    description: "Creates a new branch outlet under the master tenant. Requires `branch:manage`.",
    body: createBranchSchema,
    requestExample: { name: "Kopi Nusantara Kemang", address: "Jl. Kemang Raya No. 10" },
    responseStatus: 201,
    responseExample: { success: true, data: { id: SAMPLE_UUID_2, name: "Kopi Nusantara Kemang" } },
  },
  "PATCH /api/v1/tenants/branches/{id}": {
    summary: "Update branch",
    description: "Updates branch details. Requires `branch:manage`.",
    body: updateTenantSchema,
    requestExample: { name: "Kopi Nusantara Kemang Timur" },
    responseExample: { success: true, data: { id: SAMPLE_UUID_2, name: "Kopi Nusantara Kemang Timur" } },
  },
  "DELETE /api/v1/tenants/branches/{id}": {
    summary: "Delete branch",
    description: "Deletes a branch outlet. Requires `branch:manage`.",
    responseExample: { success: true, message: "Branch deleted successfully" },
  },
  "GET /api/v1/tenants/{id}": {
    summary: "Get tenant by ID",
    description: "Fetches a tenant by UUID (GLOBAL scope only).",
    responseExample: { success: true, data: { id: SAMPLE_UUID_2, name: "Kopi Nusantara" } },
  },
  "POST /api/v1/tenants": {
    summary: "Create tenant",
    description: "Creates a new tenant (GLOBAL scope only).",
    body: createTenantSchema,
    requestExample: { name: "Resto Bahari", slug: "resto-bahari", plan: "starter" },
    responseStatus: 201,
    responseExample: { success: true, data: { id: SAMPLE_UUID_2, name: "Resto Bahari" } },
  },
  "PATCH /api/v1/tenants/{id}": {
    summary: "Update tenant by ID",
    description: "Updates a tenant's details (GLOBAL scope only).",
    body: updateTenantSchema,
    requestExample: { plan: "business" },
    responseExample: { success: true, data: { id: SAMPLE_UUID_2, plan: "business" } },
  },
  "DELETE /api/v1/tenants/{id}": {
    summary: "Delete tenant by ID",
    description: "Deletes a tenant by UUID (GLOBAL scope only).",
    responseExample: { success: true, message: "Tenant deleted successfully" },
  },

  // ── Transactions ────────────────────────────────────────────────────────────
  "GET /api/v1/transactions": {
    summary: "List transactions",
    description: "Lists recorded sales transactions scoped to the tenant. Requires `transaction:list`.",
    queryParams: [TENANT_QUERY_PARAM],
    responseExample: {
      success: true,
      data: [{ id: SAMPLE_UUID, orderId: SAMPLE_UUID_2, amount: 56000, paymentMethod: "CASH" }],
    },
  },
  "GET /api/v1/transactions/order/{orderId}": {
    summary: "Get transactions by order",
    description: "Lists transactions linked to a specific order UUID. Requires `transaction:view`.",
    responseExample: { success: true, data: [] },
  },
  "GET /api/v1/transactions/{id}": {
    summary: "Get transaction by ID",
    description: "Fetches a single transaction record. Requires `transaction:view`.",
    responseExample: { success: true, data: { id: SAMPLE_UUID, amount: 56000, paymentMethod: "CASH" } },
  },
  "POST /api/v1/transactions": {
    summary: "Create transaction",
    description: "Records a completed payment transaction for an order. Requires `transaction:manage` or `transaction:create`.",
    body: createTransactionSchema,
    requestExample: { orderId: SAMPLE_UUID, amount: 56000, paymentMethod: "CASH" },
    responseStatus: 201,
    responseExample: { success: true, data: { id: SAMPLE_UUID, amount: 56000, paymentMethod: "CASH" } },
  },
  "DELETE /api/v1/transactions/{id}": {
    summary: "Delete transaction",
    description: "Deletes a transaction record. Requires `transaction:manage` or `transaction:delete`.",
    responseExample: { success: true, message: "Transaction deleted successfully" },
  },

  // ── Feedbacks ───────────────────────────────────────────────────────────────
  "GET /api/v1/feedbacks": {
    summary: "List customer feedbacks (paginated)",
    description:
      "Lists customer emoticon ratings, comments, and itemized menu ratings with optional `overallRating` filter and pagination. Requires staff bearer token.",
    query: feedbackQuerySchema,
    responseExample: {
      success: true,
      data: {
        items: [
          {
            id: SAMPLE_UUID,
            tableName: "Meja 04",
            customerName: "Andi",
            overallRating: 5,
            comment: "Kopinya mantap!",
            createdAt: "2026-12-01T00:15:00.000Z",
            items: [{ id: SAMPLE_UUID_2, menuId: SAMPLE_UUID, menuName: "Es Kopi Susu", rating: 5 }],
          },
        ],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    },
  },
  "GET /api/v1/feedbacks/summary": {
    summary: "Get feedback metrics summary",
    description:
      "Returns overall average score, total review count, emoticon rating distribution (1–5), and top/bottom rated menus. Requires staff bearer token.",
    queryParams: [TENANT_QUERY_PARAM],
    responseExample: {
      success: true,
      data: {
        totalReviews: 24,
        averageRating: 4.6,
        distribution: [
          { rating: 5, count: 16 },
          { rating: 4, count: 6 },
          { rating: 3, count: 2 },
        ],
        menuRatings: [{ menuId: SAMPLE_UUID, menuName: "Es Kopi Susu", avgRating: 4.9, totalRatings: 14 }],
      },
    },
  },
  "POST /api/v1/feedbacks/public": {
    summary: "Submit guest feedback (legacy endpoint)",
    description: "Submits guest emoticon feedback using `X-Guest-Token` or Bearer guest token.",
    security: "guest",
    body: createFeedbackSchema,
    requestExample: {
      overallRating: 5,
      customerName: "Andi",
      comment: "Enak!",
      items: [{ menuId: SAMPLE_UUID, rating: 5 }],
    },
    responseStatus: 201,
    responseExample: {
      success: true,
      data: { id: SAMPLE_UUID, overallRating: 5 },
      message: "Terima kasih atas ulasan Anda!",
    },
  },

  // ── Uploads ─────────────────────────────────────────────────────────────────
  "POST /api/v1/uploads/menu": {
    summary: "Upload menu image",
    description:
      "Requests a presigned R2 PUT URL for a menu image (max 5 MB, JPEG/PNG/WebP/GIF). Requires `menu:manage`, `menu:create`, or `menu:update`.",
    requestExample: { contentType: "image/jpeg", size: 245760 },
    responseStatus: 201,
    responseExample: {
      success: true,
      data: {
        uploadUrl: "https://account.r2.cloudflarestorage.com/...",
        imageUrl: "https://account.r2.cloudflarestorage.com/...",
      },
    },
  },
  "POST /api/v1/uploads/avatar": {
    summary: "Upload user avatar image",
    description:
      "Requests a presigned R2 PUT URL for the signed-in user's profile photo (max 5 MB, JPEG/PNG/WebP/GIF). Available to any signed-in user.",
    requestExample: { contentType: "image/jpeg", size: 150000 },
    responseStatus: 201,
    responseExample: {
      success: true,
      data: {
        uploadUrl: "https://account.r2.cloudflarestorage.com/...",
        imageUrl: "https://account.r2.cloudflarestorage.com/...",
      },
    },
  },
  "POST /api/v1/uploads/branding": {
    summary: "Upload public menu logo / banner",
    description:
      "Requests a presigned R2 PUT URL for the current tenant's menu logo or banner image (max 5 MB, JPEG/PNG/WebP/GIF). Requires `tenant:manage-own`.",
    requestExample: { contentType: "image/png", size: 80000 },
    responseStatus: 201,
    responseExample: {
      success: true,
      data: {
        uploadUrl: "https://account.r2.cloudflarestorage.com/...",
        imageUrl: "https://account.r2.cloudflarestorage.com/...",
      },
    },
  },
  "POST /api/v1/uploads/attendance-selfie": {
    summary: "Upload attendance selfie image",
    description:
      "Requests a presigned R2 PUT URL for an attendance clock-in/out selfie (max 5 MB, JPEG/PNG/WebP/GIF). Requires `attendance:clock`.",
    requestExample: { contentType: "image/jpeg", size: 180000 },
    responseStatus: 201,
    responseExample: {
      success: true,
      data: {
        uploadUrl: "https://account.r2.cloudflarestorage.com/...",
        imageUrl: "https://account.r2.cloudflarestorage.com/...",
      },
    },
  },

  // ── Attendance ──────────────────────────────────────────────────────────────
  "GET /api/v1/attendance/passkeys": {
    summary: "List passkeys & WebAuthn challenge options",
    description:
      "Lists enrolled Fingerprint/Face ID passkeys for the signed-in user. Pass `?mode=register-options` or `?mode=auth-options` to get WebAuthn options + challengeToken. Requires `attendance:clock`.",
    responseExample: { success: true, data: { passkeys: [] } },
  },
  "POST /api/v1/attendance/passkeys": {
    summary: "Enroll biometric passkey",
    description:
      "Verifies WebAuthn registration response and stores a Fingerprint/Face ID passkey. Requires `attendance:clock`.",
    responseStatus: 201,
    responseExample: { success: true, data: { id: SAMPLE_UUID, deviceName: "iPhone Face ID" } },
  },
  "DELETE /api/v1/attendance/passkeys/{id}": {
    summary: "Delete biometric passkey",
    description: "Removes an enrolled passkey. Requires `attendance:clock` or `attendance:manage`.",
    responseExample: { success: true, data: null },
  },
  "GET /api/v1/attendance/settings": {
    summary: "Get attendance settings",
    description:
      "Returns selfie, biometric, break, grace period, and anti-fake GPS geofence settings. Requires `attendance:clock` or `attendance:list`.",
    responseExample: {
      success: true,
      data: {
        requireSelfie: true,
        requireBiometric: false,
        allowBreak: true,
        requireLocation: false,
        geofenceRadiusMeters: 100,
        maxGpsAccuracyMeters: 150,
      },
    },
  },
  "PUT /api/v1/attendance/settings": {
    summary: "Update attendance settings",
    description: "Updates selfie, biometric, break, and geofence anti-fake GPS rules. Requires `attendance:manage`.",
    responseExample: { success: true, data: { requireSelfie: true, geofenceRadiusMeters: 100 } },
  },
  "GET /api/v1/attendance/shifts": {
    summary: "List shifts & assignments",
    description: "Returns shift templates and staff shift assignments. Requires `shift:list` or `attendance:clock`.",
    responseExample: { success: true, data: { shifts: [], assignments: [] } },
  },
  "POST /api/v1/attendance/shifts": {
    summary: "Create shift template",
    description: "Creates a new shift template. Requires `shift:manage`.",
    responseStatus: 201,
    responseExample: { success: true, data: { id: SAMPLE_UUID, name: "Morning Shift" } },
  },
  "POST /api/v1/attendance/shifts/assign": {
    summary: "Assign shift to staff",
    description: "Assigns a shift template to a staff member. Requires `shift:manage`.",
    responseStatus: 201,
    responseExample: { success: true, data: { id: SAMPLE_UUID } },
  },
  "DELETE /api/v1/attendance/shifts/{id}": {
    summary: "Archive shift template",
    description: "Deactivates a shift template. Requires `shift:manage`.",
    responseExample: { success: true, data: { id: SAMPLE_UUID, isActive: false } },
  },
  "POST /api/v1/attendance/clock-in": {
    summary: "Clock in",
    description:
      "Clocks in with selfie, optional Fingerprint/Face ID WebAuthn verification, and anti-fake GPS radius validation. Requires `attendance:clock`.",
    responseStatus: 201,
    responseExample: { success: true, data: { id: SAMPLE_UUID, status: "CLOCKED_IN" } },
  },
  "POST /api/v1/attendance/break-start": {
    summary: "Start break",
    description: "Starts a break on the active clock-in session. Requires `attendance:clock`.",
    responseStatus: 201,
    responseExample: { success: true, data: { session: { id: SAMPLE_UUID, status: "ON_BREAK" } } },
  },
  "POST /api/v1/attendance/break-end": {
    summary: "End break",
    description: "Ends the active break and records break duration. Requires `attendance:clock`.",
    responseStatus: 201,
    responseExample: { success: true, data: { durationMinutes: 30 } },
  },
  "POST /api/v1/attendance/clock-out": {
    summary: "Clock out",
    description:
      "Clocks out with selfie, optional biometric verification, and anti-fake GPS + travel speed check. Requires `attendance:clock`.",
    responseStatus: 201,
    responseExample: { success: true, data: { id: SAMPLE_UUID, status: "COMPLETED", workMinutes: 480 } },
  },
  "GET /api/v1/attendance/sessions": {
    summary: "List attendance sessions",
    description:
      "Lists attendance records and active session. Staff with `attendance:list` see all tenant records; others see only their own.",
    responseExample: { success: true, data: { sessions: [], activeSession: null } },
  },
  "PATCH /api/v1/attendance/sessions/{id}": {
    summary: "Adjust attendance session",
    description: "Allows managers to adjust session status, clock-out time, or notes. Requires `attendance:manage`.",
    responseExample: { success: true, data: { id: SAMPLE_UUID, status: "COMPLETED" } },
  },

  // ── Users ───────────────────────────────────────────────────────────────────
  "GET /api/v1/users": {
    summary: "List users",
    description: "Lists staff users scoped to the tenant (or all users for GLOBAL admins). Requires `user:list`.",
    responseExample: {
      success: true,
      data: [{ id: SAMPLE_UUID, name: "Kasir 1", email: "kasir1@kopi.id", roleId: SAMPLE_UUID_2 }],
    },
  },
  "GET /api/v1/users/tenant/{tenantId}": {
    summary: "List users by tenant",
    description: "Lists users belonging to a specific tenant UUID. Requires `user:list`.",
    responseExample: { success: true, data: [] },
  },
  "GET /api/v1/users/{id}": {
    summary: "Get user by ID",
    description: "Fetches a single user record (password hash and refresh tokens are never exposed). Requires `user:view`.",
    responseExample: {
      success: true,
      data: { id: SAMPLE_UUID, name: "Kasir 1", email: "kasir1@kopi.id", roleId: SAMPLE_UUID_2 },
    },
  },
  "POST /api/v1/users": {
    summary: "Create & invite staff user",
    description:
      "Creates a new staff or global user and sends an invitation email via Resend with a link to set their password via `/reset-password`. Password is optional. Requires `user:manage` or `user:create`.",
    body: createUserSchema,
    requestExample: {
      name: "Dewi Lestari",
      email: "dewi@kopinusantara.id",
      roleId: SAMPLE_UUID,
    },
    responseStatus: 201,
    responseExample: {
      success: true,
      data: {
        id: SAMPLE_UUID,
        name: "Dewi Lestari",
        email: "dewi@kopinusantara.id",
        roleId: SAMPLE_UUID,
        emailVerifiedAt: null,
      },
    },
  },
  "POST /api/v1/users/{id}/resend-invite": {
    summary: "Resend staff invitation email",
    description:
      "Resends the invitation email (with a fresh 72-hour `/reset-password` link) to a staff user who has not yet activated their account. Requires `user:manage`, `user:create`, or `user:update`.",
    responseExample: { success: true, message: "Invitation email sent" },
  },
  "PATCH /api/v1/users/{id}": {
    summary: "Update user",
    description: "Updates a user's name, email, role, or password. Requires `user:manage` or `user:update`.",
    body: updateUserSchema,
    requestExample: { name: "Dewi Lestari S." },
    responseExample: { success: true, data: { id: SAMPLE_UUID, name: "Dewi Lestari S." } },
  },
  "DELETE /api/v1/users/{id}": {
    summary: "Delete user",
    description: "Deletes a user account. Requires `user:manage` or `user:delete`.",
    responseExample: { success: true, message: "User deleted successfully" },
  },
};

function toOpenApiSchema(zodSchema: ZodType): Record<string, unknown> {
  const jsonSchema = z.toJSONSchema(zodSchema, {
    target: "openapi-3.0",
    unrepresentable: "any",
  }) as Record<string, unknown>;
  delete jsonSchema.$schema;
  return jsonSchema;
}

function errorResponseSchema(exampleMessage: string) {
  return {
    description: exampleMessage,
    content: {
      "application/json": {
        schema: {
          type: "object" as const,
          properties: {
            success: { type: "boolean" as const, example: false },
            message: { type: "string" as const, example: exampleMessage },
          },
        },
        example: { success: false, message: exampleMessage },
      },
    },
  };
}

function enrichOpenApiDocument(document: OpenAPIObject): OpenAPIObject {
  for (const [path, pathItem] of Object.entries(document.paths ?? {})) {
    if (!pathItem) continue;
    const methods: HttpMethod[] = ["get", "post", "patch", "put", "delete"];

    for (const method of methods) {
      const operation = pathItem[method];
      if (!operation) continue;

      const key = `${method.toUpperCase()} ${path}`;
      const doc = ENDPOINT_DOCS[key];

      if (doc) {
        delete operation.summary;
        operation.description = `**${doc.summary}**\n\n${doc.description}`;
      }

      const securityMode =
        doc?.security ??
        (path.startsWith("/api/v1/public/") ? "guest" : "staff");

      if (securityMode === "public") {
        operation.security = [];
      } else if (securityMode === "guest") {
        operation.security = [{ "guest-token": [] }];
      } else {
        operation.security = [{ "staff-bearer": [] }];
      }

      // Request body (JSON via Zod or multipart file upload)
      if (doc?.body) {
        const schema = toOpenApiSchema(doc.body);
        operation.requestBody = {
          required: true,
          content: {
            "application/json": {
              schema: schema as never,
              ...(doc.requestExample !== undefined ? { example: doc.requestExample } : {}),
            },
          },
        };
      } else if (doc?.multipartFile) {
        operation.requestBody = {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: [doc.multipartFile.fieldName],
                properties: {
                  [doc.multipartFile.fieldName]: {
                    type: "string",
                    format: "binary",
                    description: doc.multipartFile.description,
                  },
                },
              } as never,
            },
          },
        };
      }

      // Query parameters (from Zod schema or explicit queryParams list)
      const existingParams = (operation.parameters ?? []).filter(
        (p) => "in" in p && p.in !== "query",
      );

      if (doc?.query) {
        const schema = toOpenApiSchema(doc.query) as {
          properties?: Record<string, Record<string, unknown>>;
          required?: string[];
        };
        const requiredSet = new Set(schema.required ?? []);
        const queryParams = Object.entries(schema.properties ?? {}).map(
          ([name, propSchema]) => ({
            name,
            in: "query" as const,
            required: requiredSet.has(name),
            schema: propSchema as never,
          }),
        );
        operation.parameters = [...existingParams, ...queryParams];
      } else if (doc?.queryParams) {
        const queryParams = doc.queryParams.map((q) => ({
          name: q.name,
          in: "query" as const,
          required: q.required ?? false,
          description: q.description,
          schema: {
            type: q.type ?? "string",
            ...(q.enum ? { enum: q.enum } : {}),
            ...(q.example !== undefined ? { example: q.example } : {}),
          } as never,
        }));
        operation.parameters = [...existingParams, ...queryParams];
      }

      // Response examples
      const status = String(
        doc?.responseStatus ?? (method === "post" ? 201 : 200),
      );
      const isSse = path.endsWith("/events");
      if (doc?.responseExample !== undefined) {
        operation.responses = {
          [status]: {
            description: "Success",
            content: {
              [isSse ? "text/event-stream" : "application/json"]: {
                example: doc.responseExample,
              },
            },
          },
          ...(doc.body || doc.query || doc.multipartFile
            ? { "400": errorResponseSchema("Validation failed") }
            : {}),
          ...(securityMode !== "public"
            ? {
                "401": errorResponseSchema(
                  securityMode === "guest" ? "Sesi meja diperlukan" : "No token provided",
                ),
              }
            : {}),
        };
      }
    }
  }

  return document;
}

export function setupApiDocs(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle("Oryx POS API")
    .setDescription(
      "REST API for Oryx POS — multi-tenant point of sale, QR table ordering, kitchen display, Midtrans payments, and customer feedback.",
    )
    .setVersion("1.0.0")
    .addBearerAuth(
      {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "Staff JWT access token from POST /api/v1/auth/login",
      },
      "staff-bearer",
    )
    .addApiKey(
      {
        type: "apiKey",
        in: "header",
        name: "X-Guest-Token",
        description:
          "Guest session token from POST /api/v1/public/tables/{qrToken}/session",
      },
      "guest-token",
    )
    .build();

  const rawDocument = SwaggerModule.createDocument(app, config);
  const document = enrichOpenApiDocument(rawDocument);

  app.getHttpAdapter().get(
    "/openapi.json",
    (_req: unknown, res: { json: (body: unknown) => void }) => {
      res.json(document);
    },
  );

  app.getHttpAdapter().get(
    "/docs",
    (_req: unknown, res: { type: (t: string) => { send: (body: string) => void } }) => {
      res.type("text/html").send(`<!doctype html>
<html>
  <head>
    <title>Oryx POS API Reference</title>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <script
      id="api-reference"
      data-url="/openapi.json"
      data-configuration='${JSON.stringify({
        theme: "kepler",
        defaultHttpClient: { targetKey: "js", clientKey: "fetch" },
      })}'
    ></script>
    <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
  </body>
</html>`);
    },
  );
}
