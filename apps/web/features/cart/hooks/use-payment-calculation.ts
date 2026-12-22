import { useMemo } from "react"
import { charges, type Rates } from "@/lib/pricing"

/** Estimate for the outlet's rates (10% tax, 5% service when unknown). */
export function usePaymentCalculation(subtotal: number, rates?: Rates | null) {
  return useMemo(() => {
    const { tax, service, total } = charges(subtotal, rates ?? undefined)
    return { subtotal, tax, service, totalPayment: total }
  }, [subtotal, rates])
}
