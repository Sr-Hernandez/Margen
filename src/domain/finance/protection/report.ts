import { sum } from "../calculations/money";
import type {
  Contribution,
  ProjectionInput,
  Plan,
  Suggestion,
} from "../models";
import { normalizeEdits } from "../planning/edits";
import { project } from "../projections/project";
import { capacity, type Budget } from "./capacity";
import { allocate } from "./allocate";
import { explain } from "./explain";
import type { Protection, Reason } from "./types";

function assess(
  plans: Plan[],
  allocations: Suggestion[],
  edits: readonly Contribution[] = [],
  keepForecast = false,
) {
  return plans.map((p) => {
    const proposed = allocations.filter((c) => c.occurrenceId === p.id);
    const selected = edits.filter((c) => c.occurrenceId === p.id);
    const manual = sum(selected.map((c) => c.amount));
    const funded = sum([manual, ...proposed.map((c) => c.amount)]);
    const missing = p.pending - funded;
    const late = sum(
      [...selected, ...proposed]
        .filter((c) => p.windowIncomeIds.includes(c.incomeId))
        .map((c) => c.amount),
    );
    return {
      id: p.id,
      obligationId: p.definitionId,
      name: p.name,
      deadline: p.deadline,
      target: p.target,
      pending: p.pending,
      coverage: p.coverage,
      proposed,
      manual,
      funded,
      late,
      missing,
      forecast: keepForecast
        ? p.forecast
        : !p.target
          ? "undated"
          : !p.pending
            ? "covered"
            : missing
              ? "insufficient"
              : late
                ? "window"
                : "projected",
    } as const;
  });
}
function gap(plans: ReturnType<typeof assess>) {
  return sum(plans.filter((p) => p.deadline).map((p) => p.missing));
}

export type FundingPlan = ReturnType<typeof assess>[number];
// Counterfactuals only. No edited history is returned or used to fund the chosen plan.
function compare(input: ProjectionInput, policy: Protection) {
  const base = project(input);
  const budget = capacity(base, policy);
  return {
    shortfall: gap(assess(base.plans, allocate(base.plans, budget, input))),
    protectionShortfall: sum(budget.weeks.map((w) => w.shortfall)),
  };
}
function confirmedConstraint(
  input: ProjectionInput,
  policy: Protection,
  budget: Budget,
  shortfall: number,
  protectionShortfall: number,
) {
  const current = new Set(
    budget.rows
      .filter((r) => !r.excluded && r.income.status === "received")
      .map((r) => r.income.id),
  );
  const consumed = new Set(
    input.payments?.filter((p) => p.fromReserve).map((p) => p.occurrenceId),
  );
  const confirmed = (input.confirmed ?? []).filter(
    (c) => !current.has(c.incomeId) || consumed.has(c.occurrenceId),
  );
  if (confirmed.length === (input.confirmed?.length ?? 0)) return 0;
  const relaxed = compare({ ...input, confirmed }, policy);
  return Math.max(
    0,
    shortfall - relaxed.shortfall,
    protectionShortfall - relaxed.protectionShortfall,
  );
}

export function planWithProtection(
  input: ProjectionInput,
  protection: Protection = { mode: "DISABLED" },
  edit?: Contribution | readonly Contribution[],
) {
  const edits = normalizeEdits(!edit ? [] : "incomeId" in edit ? [edit] : edit);
  return calculateReport(input, protection, edits);
}
export function calculateReport(
  input: ProjectionInput,
  protection: Protection,
  edits: readonly Contribution[],
  prior?: {
    original: ReturnType<typeof project>;
    diagnostics: { shortfall: number; protectionShortfall: number };
  },
) {
  const enabled = protection.mode !== "DISABLED";
  const base = prior?.original ?? project(input);
  const budget = capacity(base, protection, edits);
  const adjust = enabled || edits.length > 0;
  const allocations = adjust
    ? allocate(base.plans, budget, input)
    : base.plans.flatMap((p) => p.suggestions);
  const plans = assess(base.plans, allocations, edits, !adjust);
  const unprotected =
    adjust && gap(plans) > 0
      ? assess(base.plans, allocate(base.plans, budget, input, true), edits)
      : plans;
  const shortfall = gap(plans);
  const withoutProtection = gap(unprotected);
  const unconstrainedCash = sum(
    budget.weeks.map((w) => Math.max(0, w.income - w.locked - w.manual)),
  );
  const demand = sum(
    plans.filter((p) => p.deadline).map((p) => p.pending - p.manual),
  );
  const incomeGap = Math.max(0, demand - unconstrainedCash);

  const causes: Reason[] = [];
  if (budget.rows.some((r) => r.shortfall))
    causes.push("ORIGINAL_DISTRIBUTION");
  if (shortfall > withoutProtection) causes.push("PROTECTED_MINIMUM");
  if (incomeGap) causes.push("INSUFFICIENT_INCOME");
  if (withoutProtection > incomeGap) causes.push("DEADLINE_CONSTRAINT");
  const weeks = budget.weeks.map((w) => {
    const ids = budget.rows
      .filter((r) => r.week === w.week && !r.excluded)
      .map((r) => r.income.id);
    const assigned = sum(
      allocations.filter((c) => ids.includes(c.incomeId)).map((c) => c.amount),
    );
    const committed = sum([w.locked, w.manual, assigned]);
    const original = sum(
      budget.rows
        .filter((r) => ids.includes(r.income.id))
        .map((r) => r.suggested),
    );
    return {
      ...w,
      assigned,
      committed,
      free: w.income - committed,
      originalExcess: Math.max(0, original - w.capacity),
    };
  });
  if (
    weeks.some((w) => w.originalExcess) &&
    !causes.includes("ORIGINAL_DISTRIBUTION")
  )
    causes.push("ORIGINAL_DISTRIBUTION");
  const protectionShortfall = sum(weeks.map((w) => w.shortfall));
  const confirmedImpact =
    enabled && (shortfall || protectionShortfall) && !edits.length
      ? confirmedConstraint(
          input,
          protection,
          budget,
          shortfall,
          protectionShortfall,
        )
      : 0;
  if (confirmedImpact > 0) causes.push("CONFIRMED_CONTRIBUTION");
  if (edits.length && (shortfall || protectionShortfall)) {
    const before = prior?.diagnostics ?? compare(input, protection);
    if (
      shortfall > before.shortfall ||
      protectionShortfall > before.protectionShortfall
    )
      causes.push("MANUAL_OVERRIDE");
  }
  const events = explain(base, budget, plans, enabled, unprotected, incomeGap);
  const beforeFirstIncome = sum(
    base.projection.expenses.filter((e) => !e.incomeId).map((e) => e.amount),
  );
  const expenseShortfall = sum([
    Math.max(
      0,
      sum([beforeFirstIncome, budget.unassignedPaid, -base.previousFree]),
    ),
    ...weeks.map((w) => Math.max(0, w.locked - w.income)),
  ]);
  if (expenseShortfall && !causes.includes("INSUFFICIENT_INCOME"))
    causes.push("INSUFFICIENT_INCOME");
  const diagnostics = {
    minimumProtectionReduction:
      withoutProtection === 0 && !expenseShortfall
        ? sum([shortfall, ...weeks.map((w) => w.protectionImpact)])
        : null,
    expenseShortfall,
    additionalRequired: sum([shortfall, expenseShortfall]),
    causes,
    shortfall,
    withoutProtection,
    protectionGap: shortfall - withoutProtection,
    incomeGap,
    dateGap: Math.max(0, withoutProtection - incomeGap),
    canResolveByReducingProtection:
      shortfall > 0 && withoutProtection === 0 && !expenseShortfall,
    protectionShortfall,
    confirmedImpact,
  };
  const rows = base.rows.map((r) => {
    const row = budget.rows.find((b) => b.income.id === r.income.id)!;
    const proposed = allocations.filter((c) => c.incomeId === row.income.id);
    const suggested = sum(proposed.map((c) => c.amount));
    const original = enabled ? sum([r.required, row.executed]) : r.required;
    const required = sum([original, -r.suggested, suggested, row.manual]);
    const week = weeks.find((w) => w.week === row.week && !row.excluded);
    return {
      income: r.income,
      original,
      required,
      proposed,
      suggested,
      fixed: r.fixed,
      confirmed: r.confirmed,
      manual: row.manual,
      expense: r.expense,
      executed: enabled ? row.executed : 0,
      free: r.income.amount - required,
      difference: required - original,
      week: week?.week,
      cash: row.cash,
      capacity: week ? Math.min(row.cash, week.capacity) : 0,
    };
  });
  const changes = events.filter(
    (e) =>
      e.type === "CONTRIBUTION_RESCHEDULED" ||
      e.type === "CONTRIBUTION_ANTICIPATED" ||
      e.type === "MANUAL_OVERRIDE",
  );
  const redistributed = sum(
    plans.map((p) => {
      const deltas = changes
        .filter((e) => e.occurrenceId === p.id)
        .map((e) => e.difference);
      return Math.min(
        sum(deltas.filter((d) => d > 0)),
        -sum(deltas.filter((d) => d < 0)),
      );
    }),
  );
  const delta = sum(rows.map((r) => r.difference));
  const originalCommitted = sum([
    base.totals.committed,
    ...rows.map((r) => r.executed),
  ]);
  const totals = {
    income: base.totals.income,
    originalCommitted,
    committed: sum([originalCommitted, delta]),
    free: sum([base.totals.free, -delta]),
    redistributed,
  };
  return {
    original: base,
    rows,
    plans: plans.map((p, i) => ({
      ...p,
      withoutProtection: unprotected[i].missing,
    })),
    weeks,
    events,
    previews: budget.previews,
    preview: budget.preview,
    diagnostics,
    totals,
  };
}

export type ProtectedProjection = ReturnType<typeof planWithProtection>;

export function confirmContribution(
  input: ProjectionInput,
  policy: Protection,
  edit: Contribution,
  authorizeException = false,
): ProjectionInput {
  const { preview } = planWithProtection(input, policy, edit);
  if (!preview || (preview.requiresAuthorization && !authorizeException))
    throw new RangeError("Protection exception required");
  if (!preview.received)
    throw new RangeError("Cannot confirm a projected receipt");
  const result = {
    ...input,
    confirmed: [...(input.confirmed ?? []), { ...edit }],
  };
  project(result);
  return result;
}
