import type { Projection } from "../projections/project";
import type { Explanation, Reason } from "./types";
import type { FundingPlan } from "./report";
import type { Budget } from "./capacity";
export function explain(
  base: Projection,
  budget: Budget,
  plans: FundingPlan[],
  enabled: boolean,
  unprotected: FundingPlan[],
  incomeGap: number,
) {
  const events: Explanation[] = [];
  function record(
    type: Explanation["type"],
    reason: Reason,
    originalAmount: number,
    adjustedAmount: number,
    dates: string[],
    plan?: (typeof plans)[number],
    incomeId?: string,
  ) {
    events.push({
      type,
      reason,
      originalAmount,
      adjustedAmount,
      difference: adjustedAmount - originalAmount,
      affectedIncomeDates: [...new Set(dates)],
      incomeId,
      obligationId: plan?.obligationId,
      occurrenceId: plan?.id,
      deadline: plan?.deadline,
    });
  }
  for (const week of budget.weeks) {
    if (week.shortfall)
      record(
        "PROTECTION_SHORTFALL",
        week.manual ? "MANUAL_OVERRIDE" : "PROTECTED_MINIMUM",
        week.requested,
        week.achievable,
        week.dates,
      );
  }
  for (const r of budget.rows) {
    if (r.excluded)
      record(
        "EXTRAORDINARY_INCOME_EXCLUDED",
        "EXTRAORDINARY_INCOME_EXCLUDED",
        r.income.amount,
        0,
        [r.income.date],
        undefined,
        r.income.id,
      );
    if (r.shortfall)
      record(
        "INSUFFICIENT_INCOME",
        "ORIGINAL_DISTRIBUTION",
        r.required,
        r.income.amount,
        [r.income.date],
        undefined,
        r.income.id,
      );
  }
  for (const [index, p] of plans.entries()) {
    const original = base.plans[index];
    const changes = budget.rows
      .map((r) => {
        const id = r.income.id;
        const old =
          original.suggestions.find((c) => c.incomeId === id)?.amount ?? 0;
        const manual = budget.previews.find(
          (c) => c.occurrenceId === p.id && c.incomeId === id,
        );
        const next = manual
          ? manual.amount
          : (p.proposed.find((c) => c.incomeId === id)?.amount ?? 0);
        return { id, date: r.income.date, old, next, manual };
      })
      .filter((c) => c.old !== c.next || c.manual);
    const dates = changes.map((c) => c.date);
    if (!p.target)
      record(
        "UNKNOWN_DEADLINE",
        "UNKNOWN_DEADLINE",
        p.pending,
        p.funded,
        dates,
        p,
      );
    if (p.late)
      record(
        "DEADLINE_WINDOW_USED",
        "DEADLINE_WINDOW_USED",
        0,
        p.late,
        dates,
        p,
      );
    for (const c of changes) {
      const earlier =
        c.next > c.old &&
        changes.some((d) => d.date > c.date && d.old > d.next);
      const reason: Reason = budget.previews.some(
        (c) => c.occurrenceId === p.id,
      )
        ? "MANUAL_OVERRIDE"
        : p.late
          ? "DEADLINE_WINDOW_USED"
          : original.warnings.includes("income-shortfall")
            ? "ORIGINAL_DISTRIBUTION"
            : "PROTECTED_MINIMUM";
      record(
        c.manual
          ? "MANUAL_OVERRIDE"
          : earlier
            ? "CONTRIBUTION_ANTICIPATED"
            : "CONTRIBUTION_RESCHEDULED",
        reason,
        c.old,
        c.next,
        dates,
        p,
        c.id,
      );
    }
    if (enabled && p.deadline && p.missing)
      record(
        "IMPOSSIBLE_COVERAGE",
        p.missing > unprotected[index].missing
          ? "PROTECTED_MINIMUM"
          : incomeGap
            ? "INSUFFICIENT_INCOME"
            : "DEADLINE_CONSTRAINT",
        p.pending,
        p.funded,
        [p.deadline],
        p,
      );
  }
  return events;
}
