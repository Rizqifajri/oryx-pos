// ─── Labels ───────────────────────────────────────────────────────────────────
// Permissions are named `resource:action`. Groups are built from whatever the
// API returns for this user, so a checkbox can never refer to a permission the
// user is not allowed to assign — the old hard-coded list silently dropped them.

const RESOURCE_LABELS: Record<string, string> = {
  tenant: "Restaurant",
  user: "Users",
  role: "Roles",
  permission: "Permissions",
  category: "Menu categories",
  menu: "Menu & inventory",
  table: "Tables",
  order: "Orders",
  customer: "Customers",
  transaction: "Payments",
  branch: "Branches",
  attendance: "Attendance",
  shift: "Shifts",
  feedback: "Guest feedback",
  report: "Platform reports",
  subscription: "Subscriptions",
  plan: "Plans",
  invoice: "Invoices",
  audit: "Activity log",
  "role-preset": "Default roles",
}

// Read actions first, then writes — the order people think in.
const ACTION_ORDER = ["list", "view", "clock", "export", "create", "update", "delete", "manage-own", "manage"]

const ACTION_LABELS: Record<string, { label: string; hint: string }> = {
  list: { label: "View list", hint: "Open the page and see all records" },
  view: { label: "View details", hint: "Open a single record" },
  create: { label: "Create", hint: "Add new records" },
  update: { label: "Edit", hint: "Change existing records" },
  delete: { label: "Delete", hint: "Remove records" },
  manage: { label: "Full write access", hint: "Create, edit and delete in one" },
  "manage-own": { label: "Manage own settings", hint: "Edit this restaurant's own settings" },
}

function splitPermission(name: string) {
  const i = name.indexOf(":")
  return i === -1
    ? { resource: name, action: name }
    : { resource: name.slice(0, i), action: name.slice(i + 1) }
}

function titleCase(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export type PermItem = { id: string; name: string; action: string; label: string; hint: string }
export type PermGroup = { resource: string; label: string; items: PermItem[] }

export function groupPermissions(perms: { id: string; name: string }[]): PermGroup[] {
  const byResource = new Map<string, PermItem[]>()

  for (const p of perms) {
    const { resource, action } = splitPermission(p.name)
    const meta = ACTION_LABELS[action]
    const list = byResource.get(resource) ?? []
    list.push({
      id: p.id,
      name: p.name,
      action,
      label: meta?.label ?? titleCase(action),
      hint: meta?.hint ?? "",
    })
    byResource.set(resource, list)
  }

  return [...byResource.entries()]
    .map(([resource, items]) => ({
      resource,
      label: RESOURCE_LABELS[resource] ?? titleCase(resource),
      items: items.sort((a, b) => {
        const ai = ACTION_ORDER.indexOf(a.action)
        const bi = ACTION_ORDER.indexOf(b.action)
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
      }),
    }))
    .sort((a, b) => a.label.localeCompare(b.label))
}

// Mirrors GLOBAL_ONLY_PERMISSIONS in the API: never allowed on a tenant role.
export const GLOBAL_ONLY = new Set([
  "tenant:view", "tenant:create", "tenant:update", "tenant:delete", "tenant:manage",
  "permission:view", "permission:create", "permission:update", "permission:delete", "permission:manage",
  "report:view", "report:export", "subscription:list", "subscription:manage", "plan:list", "plan:manage",
  "invoice:manage", "audit:list", "role-preset:list", "role-preset:manage",
])

/** Mirrors isPlatformPermission in the API: what a platform (GLOBAL) account can use. */
export const isPlatformPermission = (p: string) =>
  p !== "tenant:manage-own" && /^(tenant|permission|role|user|report|subscription|plan|invoice|audit|role-preset):/.test(p)

