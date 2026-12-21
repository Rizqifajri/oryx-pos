import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isPlatformPermission } from "./permissions";

describe("isPlatformPermission", () => {
  it("allows tenant, account, role and permission management", () => {
    for (const p of ["tenant:list", "tenant:update", "user:create", "role:list", "permission:view", "report:view", "invoice:manage", "role-preset:manage", "audit:list"]) {
      assert.equal(isPlatformPermission(p), true, p);
    }
  });

  it("refuses a tenant's own operations", () => {
    for (const p of ["tenant:manage-own", "menu:list", "order:create", "customer:view", "transaction:list", "attendance:clock", "branch:manage", "shift:list", "feedback:list"]) {
      assert.equal(isPlatformPermission(p), false, p);
    }
  });
});
