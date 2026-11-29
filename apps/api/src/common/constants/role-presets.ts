import { GLOBAL_ONLY_PERMISSIONS } from "./permissions";

/**
 * The starting set of default roles. Seeded into the role_presets table on the
 * first boot (only while it is empty); after that GLOBAL admins manage them on
 * the Default Roles page and these values are no longer read.
 */
export type RolePreset = {
  key: string;
  name: string;
  description: string;
  /** main = tenants without a parent (incl. stand-alone), branch = branches. */
  appliesTo: "main" | "branch" | "all";
  /** Picks this preset's permissions from every permission name in the DB. */
  permissions: (all: string[]) => string[];
};

// Owner-only: redefining roles, and tenant:manage-own (rename, change the slug
// printed in every QR code, delete the tenant).
const OWNER_ONLY = new Set([
  "role:create", "role:update", "role:delete", "role:manage",
  "tenant:manage-own",
]);

/** Runs an outlet and assigns roles, but cannot redefine roles, the tenant, or branches. */
const managerSet = (all: string[]) =>
  all.filter(
    (p) => !GLOBAL_ONLY_PERMISSIONS.has(p) && !p.startsWith("branch:") && !OWNER_ONLY.has(p),
  );

const only = (names: string[]) => (all: string[]) => all.filter((p) => names.includes(p));

export const ROLE_PRESETS: RolePreset[] = [
  { key: "manager", name: "Manager", description: "Runs the outlet; assigns roles but can't change them", appliesTo: "main", permissions: managerSet },
  {
    key: "area_manager",
    name: "Area Manager",
    description: "Manager + enters the branches you assign",
    appliesTo: "main",
    // branch:list = enters only the branches assigned under Users → Branch access.
    permissions: (all) => [...managerSet(all), ...all.filter((p) => p === "branch:list")],
  },
  { key: "branch_manager", name: "Branch Manager", description: "Runs this branch; assigns roles but can't change them", appliesTo: "branch", permissions: managerSet },
  {
    key: "cashier",
    name: "Cashier",
    description: "POS, settle tables, take payments",
    appliesTo: "all",
    permissions: only([
      "order:list", "order:view", "order:create", "order:update",
      "table:list", "table:view", "table:update",
      "transaction:list", "transaction:view", "transaction:create",
      "customer:list", "customer:view", "customer:create",
      "menu:list", "menu:view",
      "category:list", "category:view",
    ]),
  },
  {
    key: "waiter",
    name: "Waiter",
    description: "Take orders and run tables",
    appliesTo: "all",
    permissions: only([
      "order:list", "order:view", "order:create", "order:update",
      "table:list", "table:view", "table:update",
      "customer:list", "customer:view", "customer:create",
      "menu:list", "menu:view",
      "category:list", "category:view",
    ]),
  },
  {
    key: "kitchen",
    name: "Kitchen",
    description: "Kitchen board, mark items sold out",
    appliesTo: "all",
    // menu:update lets the kitchen mark items sold out.
    permissions: only([
      "order:list", "order:view", "order:update",
      "menu:list", "menu:view", "menu:update",
      "category:list",
    ]),
  },
];
