import type { Contribution } from "../models";
import type { Projection } from "../projections/project";
import { cents, sum } from "../calculations/money";
import { weekIndex } from "../recurrence/calendar";
import type { Protection, Preview } from "./types";

export function protectedAmount(income: number, policy: Protection) {
  cents(income);
  const fixed =
    policy.mode === "FIXED" || policy.mode === "COMBINED"
      ? cents(policy.fixedMinimum)
      : 0;
  const points =
    policy.mode === "PERCENTAGE" || policy.mode === "COMBINED"
      ? cents(policy.basisPoints)
      : 0;
  if (points > 10000) throw new RangeError("Invalid basis points");
  const percent = Number((BigInt(income) * BigInt(points) + 9999n) / 10000n);
  switch (policy.mode) {
    case "DISABLED":
      return 0;
    case "FIXED":
      return fixed;
    case "PERCENTAGE":
      return percent;
    case "COMBINED":
      return Math.max(fixed, percent);
    default:
      throw new RangeError("Invalid protection mode");
  }
}

export function capacity(
  base: Projection,
  policy: Protection,
  edits: readonly Contribution[] = [],
) {
  protectedAmount(0, policy);

  let paid = base.paidFromFree;
  const charges = new Map<string, number>();
  // Debits use ordinary receipts first, independent of extraordinary input order.
  const received = base.projection.rows.filter(
    (r) => r.income.status === "received",
  );
  for (const r of received.sort(
    (a, b) => Number(a.income.extraordinary) - Number(b.income.extraordinary),
  )) {
    const amount = Math.min(paid, r.income.amount - r.confirmed);
    charges.set(r.income.id, amount);
    paid -= amount;
  }
  const rows = base.projection.rows.map((row) => {
    const { income, expense, confirmed } = row;
    const excluded = income.extraordinary;
    const executed = charges.get(income.id) ?? 0;
    const fixed = sum([expense, confirmed, executed]);
    const manual = sum(
      edits.filter((c) => c.incomeId === income.id).map((c) => cents(c.amount)),
    );
    const cash = Math.max(0, income.amount - fixed);
    if (manual > cash)
      throw new RangeError("Manual amount exceeds real income capacity");
    return {
      ...row,
      executed,
      excluded,
      manual,
      cash,
      week: weekIndex(base.from, income.date),
    };
  });
  const weeks = [
    ...new Set(rows.filter((r) => !r.excluded).map((r) => r.week)),
  ].map((week) => {
    const group = rows.filter((r) => r.week === week && !r.excluded);
    const income = sum(group.map((r) => r.income.amount));
    const locked = sum(
      group.map((r) => sum([r.confirmed, r.expense, r.executed])),
    );
    const requested = protectedAmount(income, policy);
    const available = Math.max(0, income - locked);
    const capacity = Math.max(0, available - requested);
    const manual = sum(group.map((r) => r.manual));
    if (manual > available)
      throw new RangeError("Manual amount exceeds weekly cash");
    const achievable = Math.min(requested, available - manual);
    return {
      week,
      income,
      locked,
      requested,
      achievable,
      capacity,
      manual,
      remaining: Math.max(0, capacity - manual),
      shortfall: requested - achievable,
      protectionImpact: Math.max(0, manual - capacity),
      dates: group.map((r) => r.income.date),
    };
  });
  const previews: Preview[] = edits.map((edit) => {
    const row = rows.find((r) => r.income.id === edit.incomeId);
    const plan = base.plans.find((p) => p.id === edit.occurrenceId);
    if (
      !row ||
      !plan ||
      row.income.date > base.to ||
      plan.confirmed.some((c) => c.incomeId === edit.incomeId)
    )
      throw new RangeError("Invalid manual contribution");
    const protectionImpact = row.excluded
      ? 0
      : weeks.find((w) => w.week === row.week)!.protectionImpact;
    const received = row.income.status === "received";
    return {
      ...edit,
      protectionImpact,
      requiresAuthorization: protectionImpact > 0,
      received,
      canConfirm: received && !protectionImpact,
    };
  });
  return {
    rows,
    weeks,
    previews,
    preview: previews.length === 1 ? previews[0] : undefined,
    unassignedPaid: paid,
  };
}
export type Budget = ReturnType<typeof capacity>;
