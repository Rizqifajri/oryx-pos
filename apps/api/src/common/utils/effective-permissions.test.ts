import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { effectivePermissions, hasAccountAdmin, type PlatformAccess } from "./effective-permissions";

describe("effectivePermissions", () => {
  it("adds grants and removes denies", () => {
    const got = effectivePermissions(["order:list", "order:delete"], [
      { name: "transaction:delete", effect: "grant" },
      { name: "order:delete", effect: "deny" },
    ]);
    assert.deepEqual(got.sort(), ["order:list", "transaction:delete"]);
  });

  it("lets a deny win over a grant and never duplicates", () => {
    assert.deepEqual(
      effectivePermissions(["menu:list"], [{ name: "menu:list", effect: "grant" }]),
      ["menu:list"],
    );
    assert.deepEqual(effectivePermissions([], [{ name: "x:y", effect: "deny" }]), []);
  });
});

describe("hasAccountAdmin", () => {
  const admin: PlatformAccess = {
    userId: "a", roleId: "r", status: "active", rolePermissions: ["user:manage", "role:manage"], overrides: [],
  };

  it("counts only active users who can manage accounts and roles", () => {
    assert.equal(hasAccountAdmin([admin]), true);
    assert.equal(hasAccountAdmin([{ ...admin, status: "suspended" }]), false);
    assert.equal(hasAccountAdmin([{ ...admin, overrides: [{ name: "role:manage", effect: "deny" }] }]), false);
    assert.equal(hasAccountAdmin([{ ...admin, rolePermissions: ["user:manage"] }]), false);
  });

  it("accepts admin rights that come from a grant", () => {
    assert.equal(
      hasAccountAdmin([{ ...admin, rolePermissions: ["user:manage"], overrides: [{ name: "role:manage", effect: "grant" }] }]),
      true,
    );
  });
});
