import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { redact } from "./audit.lib";

describe("redact", () => {
  it("drops secret keys at any depth and keeps the rest", () => {
    assert.deepEqual(
      redact({ name: "Ana", password: "x", nested: { refreshToken: "y", plan: "pro" } }),
      { name: "Ana", nested: { plan: "pro" } },
    );
  });

  it("truncates long strings and long arrays", () => {
    const out = redact({ note: "a".repeat(600), list: Array.from({ length: 60 }, (_, i) => i) }) as any;
    assert.equal(out.note.length, 501);
    assert.equal(out.list.length, 50);
  });
});
