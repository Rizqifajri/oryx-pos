import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeState, resolveEntitlement } from "./features";

const now = new Date("2026-12-07T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);

describe("computeState", () => {
  it("is active with no end date", () => {
    assert.equal(computeState({ status: "active", trialEndsAt: null, currentPeriodEnd: null }, now), "active");
  });

  it("uses the trial end while on trial", () => {
    const sub = { status: "trial" as const, trialEndsAt: daysAgo(-3), currentPeriodEnd: daysAgo(30) };
    assert.equal(computeState(sub, now), "active");
  });

  it("gives 7 days of grace, then read-only", () => {
    const sub = (end: Date) => ({ status: "active" as const, trialEndsAt: null, currentPeriodEnd: end });
    assert.equal(computeState(sub(daysAgo(3)), now), "grace");
    assert.equal(computeState(sub(daysAgo(7)), now), "grace");
    assert.equal(computeState(sub(daysAgo(8)), now), "read_only");
  });

  it("is read-only when suspended, even before the end date", () => {
    const sub = { status: "suspended" as const, trialEndsAt: null, currentPeriodEnd: daysAgo(-30) };
    assert.equal(computeState(sub, now), "read_only");
  });
});

describe("resolveEntitlement", () => {
  const plan = {
    features: ["qr_ordering", "feedback", "unknown_feature"],
    limits: { maxTables: 10, maxUsers: 5 },
  };

  it("applies feature add/remove overrides and drops unknown keys", () => {
    const { features } = resolveEntitlement(plan, {
      featureOverrides: { add: ["attendance"], remove: ["feedback"] },
      limitOverrides: {},
    });
    assert.deepEqual(features, ["qr_ordering", "attendance"]);
  });

  it("lets a limit override win, including null for unlimited", () => {
    const { limits } = resolveEntitlement(plan, {
      featureOverrides: {},
      limitOverrides: { maxTables: 25, maxUsers: null },
    });
    assert.deepEqual(limits, { maxBranches: null, maxUsers: null, maxTables: 25, maxMenus: null });
  });
});
