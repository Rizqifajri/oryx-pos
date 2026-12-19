import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { attentionFor, fillDays, isoDaysAgo, mrrCents, toCsv } from "./report.lib";

const now = new Date("2026-12-19T12:00:00Z");
const days = (n: number) => new Date(now.getTime() + n * 24 * 60 * 60 * 1000);
const sub = (status: "trial" | "active" | "suspended" | "cancelled", end: Date | null) => ({
  status,
  trialEndsAt: status === "trial" ? end : null,
  currentPeriodEnd: status === "trial" ? null : end,
});
const busy = { lastOrderAt: "2026-12-18", createdAt: "2026-01-01" };

describe("attentionFor", () => {
  it("flags nothing for a busy tenant with time left", () => {
    assert.deepEqual(attentionFor({ ...busy, subscription: sub("active", days(30)) }, now), []);
    assert.deepEqual(attentionFor({ ...busy, subscription: sub("active", null) }, now), []);
  });

  it("warns when the trial or period ends within 7 days", () => {
    assert.deepEqual(attentionFor({ ...busy, subscription: sub("trial", days(3)) }, now), ["ending_soon"]);
  });

  it("reports grace, then read-only, after the end date", () => {
    assert.deepEqual(attentionFor({ ...busy, subscription: sub("active", days(-2)) }, now), ["grace"]);
    assert.deepEqual(attentionFor({ ...busy, subscription: sub("active", days(-10)) }, now), ["read_only"]);
    assert.deepEqual(attentionFor({ ...busy, subscription: sub("suspended", days(30)) }, now), ["read_only"]);
  });

  it("flags no orders in 14 days, but not a brand-new or read-only tenant", () => {
    const quiet = { lastOrderAt: "2026-11-01", createdAt: "2026-01-01" };
    assert.deepEqual(attentionFor({ ...quiet, subscription: sub("active", null) }, now), ["inactive"]);
    assert.deepEqual(attentionFor({ lastOrderAt: null, createdAt: "2026-12-15", subscription: null }, now), []);
    assert.deepEqual(attentionFor({ ...quiet, subscription: sub("cancelled", null) }, now), ["read_only"]);
  });
});

describe("mrrCents", () => {
  it("counts only active subscriptions, yearly spread over 12 months", () => {
    const base = { priceMonthly: 100_000, priceYearly: 1_200_000 };
    assert.equal(mrrCents({ ...base, status: "active", billingCycle: "monthly" }), 10_000_000);
    assert.equal(mrrCents({ ...base, status: "active", billingCycle: "yearly" }), 10_000_000);
    assert.equal(mrrCents({ ...base, status: "trial", billingCycle: "monthly" }), 0);
    assert.equal(mrrCents(null), 0);
  });
});

describe("fillDays", () => {
  it("zero-fills missing days, inclusive of both ends", () => {
    const rows = [{ date: "2026-12-18", n: 5 }];
    const out = fillDays(isoDaysAgo(now, 2), isoDaysAgo(now, 0), rows, (date) => ({ date, n: 0 }));
    assert.deepEqual(out, [
      { date: "2026-12-17", n: 0 },
      { date: "2026-12-18", n: 5 },
      { date: "2026-12-19", n: 0 },
    ]);
  });
});

describe("toCsv", () => {
  it("quotes commas, quotes and newlines, and neutralises formulas", () => {
    const csv = toCsv(
      [{ a: 'Warung "Ana", Bali', b: "=HYPERLINK(1)", c: -5, d: null }],
      [["Name", (r) => r.a], ["Note", (r) => r.b], ["Amount", (r) => r.c], ["Empty", (r) => r.d]],
    );
    assert.equal(csv, '﻿Name,Note,Amount,Empty\r\n"Warung ""Ana"", Bali",\'=HYPERLINK(1),-5,\r\n');
  });
});
