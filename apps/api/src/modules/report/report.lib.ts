import { computeState, effectiveEnd } from "../subscription/features";

const DAY_MS = 24 * 60 * 60 * 1000;
export const INACTIVE_DAYS = 14;
export const ENDING_SOON_DAYS = 7;

export type AttentionReason = "read_only" | "grace" | "ending_soon" | "inactive";

type AttentionInput = {
  subscription: {
    status: "trial" | "active" | "suspended" | "cancelled";
    trialEndsAt: Date | null;
    currentPeriodEnd: Date | null;
  } | null;
  /** YYYY-MM-DD of the account's latest order, any outlet. */
  lastOrderAt: string | null;
  createdAt: string;
};

/** Why a platform admin should look at this tenant, most urgent first. */
export function attentionFor(row: AttentionInput, now: Date): AttentionReason[] {
  const reasons: AttentionReason[] = [];
  const state = row.subscription ? computeState(row.subscription, now) : "active";
  if (state !== "active") reasons.push(state);
  else if (row.subscription) {
    const end = effectiveEnd(row.subscription);
    if (end && end.getTime() - now.getTime() <= ENDING_SOON_DAYS * DAY_MS) reasons.push("ending_soon");
  }

  const cutoff = now.getTime() - INACTIVE_DAYS * DAY_MS;
  const quiet = !row.lastOrderAt || Date.parse(row.lastOrderAt) < cutoff;
  if (state !== "read_only" && quiet && Date.parse(row.createdAt) < cutoff) reasons.push("inactive");
  return reasons;
}

/** Recurring revenue in cents. Plan prices are whole rupiah; only paying (active) subscriptions count. */
export function mrrCents(sub: {
  status: string;
  billingCycle: "monthly" | "yearly";
  priceMonthly: number;
  priceYearly: number;
} | null): number {
  if (!sub || sub.status !== "active") return 0;
  const rupiah = sub.billingCycle === "yearly" ? Math.round(sub.priceYearly / 12) : sub.priceMonthly;
  return rupiah * 100;
}

/** YYYY-MM-DD, UTC, `n` days before `now`. */
export function isoDaysAgo(now: Date, n: number): string {
  return new Date(now.getTime() - n * DAY_MS).toISOString().slice(0, 10);
}

/** One entry per day from `from` to `to`, zero-filled where a day has no rows. */
export function fillDays<T extends { date: string }>(
  from: string,
  to: string,
  rows: T[],
  empty: (date: string) => T,
): T[] {
  const byDate = new Map(rows.map((r) => [r.date, r]));
  const out: T[] = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += DAY_MS) {
    const date = new Date(t).toISOString().slice(0, 10);
    out.push(byDate.get(date) ?? empty(date));
  }
  return out;
}

export type CsvColumn<T> = [label: string, value: (row: T) => string | number | boolean | null | undefined];

/** RFC 4180 CSV; a leading = + - @ is prefixed with ' so spreadsheets don't run it as a formula. */
export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [columns.map(([label]) => cell(label)).join(",")];
  for (const row of rows) lines.push(columns.map(([, value]) => cell(value(row))).join(","));
  // BOM so Excel opens UTF-8 names correctly.
  return `﻿${lines.join("\r\n")}\r\n`;
}

/** Cents → rupiah for spreadsheets. */
export const rupiah = (cents: number) => cents / 100;
