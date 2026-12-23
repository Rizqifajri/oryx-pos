/**
 * Server-side pricing rules. Tax and service charge are computed here so the
 * amount recorded in a Transaction is always authoritative — the frontend may
 * show an estimate using the same rates, but it is never trusted as input.
 *
 * All amounts are integer cents.
 */
/** Tax and service charge in basis points (1000 = 10%). */
export interface Rates {
  taxBps: number;
  serviceBps: number;
}

/** Used when neither the outlet nor its main outlet sets a rate (Pajak PB1 10%, service 5%). */
export const DEFAULT_RATES: Rates = { taxBps: 1000, serviceBps: 500 };

export interface PriceBreakdown {
  subtotal: number;
  taxAmount: number;
  serviceAmount: number;
  totalAmount: number;
}

/**
 * `rates` is required on purpose: pass the order's own frozen rates
 * (orders.tax_bps / service_bps), never the outlet's current ones.
 */
export const computePriceBreakdown = (subtotal: number, rates: Rates): PriceBreakdown => {
  // Integer maths: subtotal * bps / 10000, rounded like before.
  const taxAmount = Math.round((subtotal * rates.taxBps) / 10000);
  const serviceAmount = Math.round((subtotal * rates.serviceBps) / 10000);
  return {
    subtotal,
    taxAmount,
    serviceAmount,
    totalAmount: subtotal + taxAmount + serviceAmount,
  };
};

/**
 * Totals for a table bill: the sum of each non-cancelled order's breakdown.
 * Summing per order (rather than taxing the combined subtotal) keeps the bill
 * equal, to the cent, to the Transactions recorded per order when it is paid.
 */
export const computeBillTotals = (
  orders: ({ status: string; totalPrice: number } & Rates)[],
): PriceBreakdown => {
  return orders
    .filter((order) => order.status !== "CANCELED")
    .map((order) => computePriceBreakdown(order.totalPrice, order))
    .reduce<PriceBreakdown>(
      (sum, b) => ({
        subtotal: sum.subtotal + b.subtotal,
        taxAmount: sum.taxAmount + b.taxAmount,
        serviceAmount: sum.serviceAmount + b.serviceAmount,
        totalAmount: sum.totalAmount + b.totalAmount,
      }),
      { subtotal: 0, taxAmount: 0, serviceAmount: 0, totalAmount: 0 },
    );
};
