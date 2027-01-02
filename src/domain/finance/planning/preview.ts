import type { Day, Contribution, ProjectionInput } from "../models";
import type { Protection } from "../protection/types";
import {
  calculateReport,
  planWithProtection,
  type ProtectedProjection,
} from "../protection/report";
import { sum } from "../calculations/money";
import { daysAfter, monday } from "../recurrence/calendar";
import { normalizeEdits, pairKey } from "./edits";

// Serializable optimistic concurrency value. Deliberately not a security credential.
export function snapshot(value: unknown) {
  return JSON.stringify(value, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );
}

function selections(
  report: ProtectedProjection,
  edits: readonly Contribution[],
) {
  const amounts = new Map<string, Contribution>();
  for (const c of [...report.plans.flatMap((p) => p.proposed), ...edits])
    amounts.set(pairKey(c), c);
  return amounts;
}
function differences(
  before: ProtectedProjection,
  after: ProtectedProjection,
  edits: readonly Contribution[],
) {
  if (!edits.length) return [];
  const original = selections(before, []),
    selected = selections(after, edits);
  const keys = new Set([...original.keys(), ...selected.keys()]);
  return [...keys].flatMap((key) => {
    const c = selected.get(key) ?? original.get(key)!;
    const originalAmount = original.get(key)?.amount ?? 0;
    const amount = selected.get(key)?.amount ?? 0;
    const manual = edits.some(
      (e) => e.incomeId === c.incomeId && e.occurrenceId === c.occurrenceId,
    );
    return amount !== originalAmount || manual
      ? [
          {
            incomeId: c.incomeId,
            occurrenceId: c.occurrenceId,
            originalAmount,
            amount,
            delta: amount - originalAmount,
            manual,
          },
        ]
      : [];
  });
}

export function financialSummary(report: ProtectedProjection) {
  const { plans, diagnostics: d, original } = report;
  const expected = new Set(
    original.projection.receipts
      .filter((r) => r.status === "expected")
      .map((r) => r.id),
  );
  const unknown = plans.filter((p) => !p.deadline && p.pending > 0);
  const provisionalIds = new Set(
    original.plans.filter((p) => p.weeklyAmount).map((p) => p.id),
  );
  const provisional = unknown.filter((p) => provisionalIds.has(p.id));
  const flexible = unknown.filter((p) => !provisionalIds.has(p.id));
  const dependent = plans.filter(
    (p) =>
      p.proposed.some((c) => expected.has(c.incomeId)) ||
      report.previews.some(
        (c) => c.occurrenceId === p.id && expected.has(c.incomeId),
      ),
  );
  const provisionalGap = sum(provisional.map((p) => p.missing));
  const flexibleDebt = sum(flexible.map((p) => p.missing));
  const excesses = original.plans
    .filter((p) => p.excess > 0)
    .map((p) => ({ occurrenceId: p.id, amount: p.excess }));
  const risks = [
    ...(d.shortfall ? ["DATED_SHORTFALL" as const] : []),
    ...(provisionalGap ? ["PROVISIONAL_SHORTFALL" as const] : []),
    ...(d.protectionShortfall ? ["PROTECTION_SHORTFALL" as const] : []),
    ...(d.expenseShortfall ? ["UNCOVERED_EXPENSE" as const] : []),
    ...(flexibleDebt ? ["FLEXIBLE_DEBT" as const] : []),
    ...(dependent.length ? ["DEPENDS_ON_FORECAST" as const] : []),
    ...(unknown.length ? ["UNKNOWN_DEADLINE" as const] : []),
    ...(excesses.length ? ["RESERVE_EXCESS" as const] : []),
    ...(plans.some((p) => p.late) ? ["DEADLINE_WINDOW_USED" as const] : []),
    ...(plans.some((p) => p.forecast === "uncertain")
      ? ["UNCERTAIN_COVERAGE" as const]
      : []),
  ];
  return {
    datedShortfall: d.shortfall,
    provisionalGap,
    protectionShortfall: d.protectionShortfall,
    uncoveredExpenses: d.expenseShortfall,
    flexibleDebt,
    minimumProtectionReduction: d.minimumProtectionReduction,
    provisional: provisional.map((p) => ({
      id: p.id,
      remaining: p.missing,
      projected: p.funded,
    })),
    futureDependent: dependent.map((p) => p.id),
    unknownDeadlines: unknown.map((p) => p.id),
    excesses,
    actual: original.actual,
    projectedFree: report.totals.free,
    risks,
    hasWarnings: risks.length > 0,
  };
}

export function previewContributions(
  input: ProjectionInput,
  policy: Protection = { mode: "DISABLED" },
  changes: readonly Contribution[] = [],
) {
  const edits = normalizeEdits(changes);
  const before = planWithProtection(input, policy);
  const report = edits.length
    ? calculateReport(input, policy, edits, before)
    : before;
  const changesByPair = differences(before, report, edits);
  const distributions = report.rows.map((r) => {
    const selected = edits.filter((c) => c.incomeId === r.income.id);
    const reserved = sum([r.manual, r.suggested, r.confirmed]);
    const state = incomeStatus(input, r, selected.length > 0);
    return {
      ...r,
      selected,
      reserved,
      toReserve: sum([r.manual, r.suggested]),
      state,
      differences: changesByPair.filter((c) => c.incomeId === r.income.id),
    };
  });
  const upcoming = report.plans
    .filter((p) => p.deadline && p.deadline >= input.from && p.pending)
    .sort((a, b) =>
      a.deadline! < b.deadline! ? -1 : a.deadline! > b.deadline! ? 1 : 0,
    );
  return {
    closedThrough: input.closedThrough,
    version: snapshot([input, policy]),
    edits,
    report,
    distributions,
    upcoming,
    differences: changesByPair,
    summary: financialSummary(report),
    protectionImpact: sum(report.weeks.map((w) => w.protectionImpact)),
    requiresAuthorization: report.previews.some((p) => p.requiresAuthorization),
  };
}
export type ContributionPreview = ReturnType<typeof previewContributions>;
export type WeekStatus =
  | "UPCOMING"
  | "INCOME_PENDING"
  | "READY_TO_PLAN"
  | "PARTIALLY_CONFIRMED"
  | "CONFIRMED"
  | "CLOSED";

function incomeStatus(
  input: ProjectionInput,
  row: ProtectedProjection["rows"][number],
  hasEdits: boolean,
): WeekStatus {
  if (input.closedThrough && row.income.date <= input.closedThrough)
    return "CLOSED";
  if (row.income.status !== "received")
    return row.income.date > input.from ? "UPCOMING" : "INCOME_PENDING";
  if (!row.fixed.length) return "READY_TO_PLAN";
  return row.proposed.length || hasEdits ? "PARTIALLY_CONFIRMED" : "CONFIRMED";
}
export function incomeDistribution(
  preview: ContributionPreview,
  incomeId: string,
) {
  const row = preview.distributions.find((r) => r.income.id === incomeId);
  if (!row) throw new RangeError("Income unavailable");
  return row;
}
export function weekPlan(preview: ContributionPreview, date: Day) {
  const start = monday(date),
    end = daysAfter(start, 6);
  const { original } = preview.report;
  const inside = (d: Day) => d >= start && d <= end;
  const receipts = original.projection.receipts.filter(
    (r) => inside(r.date) && r.date <= original.to,
  );
  const rows = preview.distributions.filter((r) => inside(r.income.date));
  const ordinary = receipts.some(
    (r) => !r.extraordinary && r.status !== "skipped",
  )
    ? rows.filter((r) => !r.income.extraordinary)
    : rows;
  const pending = receipts.some(
    (r) =>
      !r.extraordinary && r.status === "expected" && r.date <= original.from,
  );
  const processed = ordinary.some((r) => r.fixed.length);
  const skipped = receipts.filter((r) => r.status === "skipped");
  const state: WeekStatus =
    (preview.closedThrough && end <= preview.closedThrough) ||
    end < original.from
      ? "CLOSED"
      : start > original.from
        ? "UPCOMING"
        : processed
          ? pending || ordinary.some((r) => r.state !== "CONFIRMED")
            ? "PARTIALLY_CONFIRMED"
            : "CONFIRMED"
          : ordinary.some((r) => r.income.status === "received")
            ? "READY_TO_PLAN"
            : "INCOME_PENDING";
  return {
    start,
    end,
    state,
    receipts,
    skipped,
    rows,
    protection: preview.report.weeks.find((w) => w.dates.some(inside)),
    confirmed: sum(rows.map((r) => r.confirmed)),
    plannedExpenses: sum(rows.map((r) => r.expense)),
    free: sum(rows.map((r) => r.free)),
  };
}
