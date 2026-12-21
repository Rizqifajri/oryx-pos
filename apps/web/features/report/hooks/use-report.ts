import { useState } from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { api, type ApiError } from "@/lib/api"

export type ReportParams = Record<string, string | number | null | undefined>

const clean = (params: ReportParams) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""))

export const reportKeys = {
  all: ["admin", "reports"] as const,
  report: (path: string, params: ReportParams) => [...reportKeys.all, path, clean(params)] as const,
}

/** GET /admin/reports/<path> (or another admin path starting with "/"). Keeps the last result on screen while filters change. */
export function useReport<T>(path: string, params: ReportParams, enabled = true) {
  const url = path.startsWith("/") ? path : `/admin/reports/${path}`
  return useQuery<T, ApiError>({
    queryKey: reportKeys.report(url, params),
    queryFn: () => api.get<T>(url, { params: clean(params) }),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Filter state where any change but paging goes back to page 1. */
export function useFilters<T extends { page?: number }>(initial: T) {
  const [filters, setFilters] = useState(initial)
  const update = (patch: Partial<T>) =>
    setFilters((f) => ({ ...f, ...patch, page: "page" in patch ? (patch.page ?? 1) : 1 }))
  return [filters, update] as const
}

type CsvFile = { filename: string; csv: string; truncated: boolean }

/** Asks the API for the CSV of a report with the same filters, then saves it. Returns whether rows were cut off. */
export async function downloadReportCsv(path: string, params: ReportParams) {
  // The API ignores page/limit on exports and returns every matching row (up to its cap).
  const file = await api.get<CsvFile>(`/admin/reports/${path}/export`, { params: clean(params), timeout: 60_000 })
  const url = URL.createObjectURL(new Blob([file.csv], { type: "text/csv;charset=utf-8" }))
  const a = Object.assign(document.createElement("a"), { href: url, download: file.filename })
  a.click()
  URL.revokeObjectURL(url)
  return file.truncated
}

const DAY_MS = 864e5
export const isoDay = (offsetDays = 0) => new Date(Date.now() - offsetDays * DAY_MS).toISOString().slice(0, 10)
export const defaultRange = (days = 30) => ({ from: isoDay(days - 1), to: isoDay(0) })
/** Same cap as the API: a report range covers at most one month (31 days, both ends included). */
export const MAX_RANGE_DAYS = 31
/** YYYY-MM-DD moved by n days. */
export const shiftDay = (iso: string, n: number) => new Date(Date.parse(iso) + n * DAY_MS).toISOString().slice(0, 10)
