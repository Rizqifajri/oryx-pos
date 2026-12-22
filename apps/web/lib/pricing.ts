/** Basis points: 1000 = 10%. */
export type Rates = { taxBps: number; serviceBps: number }

/** The API's fallback when an outlet sets no rates (Pajak PB1 10%, service 5%). */
export const DEFAULT_RATES: Rates = { taxBps: 1000, serviceBps: 500 }

/** Same rounding as the API (pricing.ts); only an estimate, the server computes the real amounts. */
export function charges(subtotal: number, rates: Rates = DEFAULT_RATES) {
  const tax = Math.round((subtotal * rates.taxBps) / 10000)
  const service = Math.round((subtotal * rates.serviceBps) / 10000)
  return { tax, service, total: subtotal + tax + service }
}

/** 1000 → "10%", 1050 → "10.5%" */
export const formatRate = (bps: number) => `${(bps / 100).toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`
