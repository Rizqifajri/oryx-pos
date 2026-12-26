import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isUniqueViolation, USER_EMAIL_INDEX } from "./unique-violation";

describe("isUniqueViolation", () => {
  it("matches a direct or drizzle-wrapped 23505", () => {
    assert.equal(isUniqueViolation({ code: "23505" }), true);
    assert.equal(isUniqueViolation({ cause: { code: "23505", constraint: USER_EMAIL_INDEX } }, USER_EMAIL_INDEX), true);
  });
  it("rejects other errors and other constraints", () => {
    assert.equal(isUniqueViolation(new Error("x")), false);
    assert.equal(isUniqueViolation({ code: "23503" }), false);
    assert.equal(isUniqueViolation({ code: "23505", constraint: "tenants_slug_unique" }, USER_EMAIL_INDEX), false);
  });
});
