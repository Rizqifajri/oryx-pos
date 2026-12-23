import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeBillTotals, computePriceBreakdown, DEFAULT_RATES } from "./pricing";

describe("computePriceBreakdown", () => {
  it("matches the old fixed 10% / 5% maths with the default rates", () => {
    for (const subtotal of [0, 1, 5, 12_345, 99_999, 1_234_567]) {
      const old = { tax: Math.round(subtotal * 0.1), service: Math.round(subtotal * 0.05) };
      const b = computePriceBreakdown(subtotal, DEFAULT_RATES);
      assert.equal(b.taxAmount, old.tax, `tax for ${subtotal}`);
      assert.equal(b.serviceAmount, old.service, `service for ${subtotal}`);
      assert.equal(b.totalAmount, subtotal + old.tax + old.service);
    }
  });

  it("uses the given rates, including zero", () => {
    assert.deepEqual(computePriceBreakdown(10_000, { taxBps: 1100, serviceBps: 0 }), {
      subtotal: 10_000,
      taxAmount: 1_100,
      serviceAmount: 0,
      totalAmount: 11_100,
    });
  });
});

describe("computeBillTotals", () => {
  it("charges each order at its own frozen rates and skips cancelled ones", () => {
    const totals = computeBillTotals([
      { status: "COMPLETED", totalPrice: 10_000, taxBps: 1000, serviceBps: 500 },
      { status: "NEW", totalPrice: 10_000, taxBps: 1100, serviceBps: 0 },
      { status: "CANCELED", totalPrice: 50_000, taxBps: 1000, serviceBps: 500 },
    ]);
    assert.deepEqual(totals, { subtotal: 20_000, taxAmount: 2_100, serviceAmount: 500, totalAmount: 22_600 });
  });
});
