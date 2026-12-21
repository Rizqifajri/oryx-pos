import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MAX_RANGE_DAYS, withRange } from "./report.schema";

const range = withRange({});
const ok = (from: string, to: string) => range.safeParse({ from, to }).success;

describe("withRange", () => {
  it("allows up to one month, both ends included", () => {
    assert.equal(MAX_RANGE_DAYS, 31);
    assert.equal(ok("2026-12-01", "2026-12-01"), true);
    assert.equal(ok("2026-12-01", "2026-12-31"), true); // 31 days
    assert.equal(ok("2026-02-01", "2026-03-03"), true); // 31 days across a short month
  });

  it("refuses longer or reversed ranges", () => {
    assert.equal(ok("2026-12-01", "2027-01-01"), false); // 32 days
    assert.equal(ok("2026-01-01", "2026-12-31"), false);
    assert.equal(ok("2026-12-10", "2026-12-09"), false);
  });
});
