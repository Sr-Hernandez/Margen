import type { Day, ProjectionInput, Warning, Receipt, Plan } from "../models";
import { sum } from "../calculations/money";
import { isAvailable, planOccurrence } from "../calculations/plan";
import { civil, dates, monday } from "../recurrence/calendar";
import {
  incomesBetween,
  obligationsThrough,
  occurrenceId,
} from "../recurrence/generate";
import { confirmedCash, incomeRows } from "./cash";
import { validate } from "./validate";

function expensesThrough(input: ProjectionInput, end: Day, incomes: Receipt[]) {
  return (input.expenses ?? [])
    .filter((e) => e.active !== false)
    .flatMap((e) =>
      dates(e.schedule, input.from, end).map((date) => ({
        id: occurrenceId(e.id, date),
        name: e.name,
        date,
        amount: e.amount,
        incomeId: incomes.filter((r) => r.date <= date).at(-1)?.id ?? null,
      })),
    )
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

function byDay<T>(items: T[], key: (i: T) => Day | null) {
  const groups: Record<Day, T[]> = {};
  for (const item of items) {
    const date = key(item);
    if (date) (groups[date] ??= []).push(item);
  }
  return groups;
}

function summarize(plans: Plan[], visibleIds: Set<string>) {
  const groups = new Map<
    string,
    { id: string; name: string; suggested: number; confirmed: number }
  >();
  for (const plan of plans) {
    const id = plan.definitionId;
    const row = groups.get(id) ?? {
      id,
      name: plan.name,
      suggested: 0,
      confirmed: 0,
    };
    for (const kind of ["suggestions", "confirmed"] as const) {
      const field = kind === "suggestions" ? "suggested" : "confirmed";
      row[field] = sum([
        row[field],
        ...plan[kind]
          .filter((c) => visibleIds.has(c.incomeId))
          .map((c) => c.amount),
      ]);
    }
    groups.set(id, row);
  }
  return Array.from(groups.values(), (g) => ({
    ...g,
    total: sum([g.suggested, g.confirmed]),
  }));
}

function deadlineDeficits(
  free: number,
  plans: Plan[],
  expenses: ReturnType<typeof expensesThrough>,
  available: Receipt[],
  from: Day,
) {
  const changes = new Map<Day, number[]>();
  function record(date: Day, delta: number) {
    const day = date < from ? from : date;
    const row = changes.get(day) ?? [];
    row.push(delta);
    changes.set(day, row);
  }
  for (const r of available)
    if (r.status === "expected") record(r.date, r.amount);
  for (const p of plans)
    if (p.deadline && p.pending) record(p.deadline, -p.pending);
  for (const e of expenses) record(e.date, -e.amount);
  const gaps: { date: Day; amount: number }[] = [];
  for (const date of [...changes.keys()].sort()) {
    const deltas = changes.get(date)!;
    free = sum([free, ...deltas]);
    if (free < 0 && deltas.some((d) => d < 0))
      gaps.push({ date, amount: -free });
  }
  return gaps;
}
export function project(input: ProjectionInput) {
  const { from, to, confirmed = [] } = input;
  civil(from);
  civil(to);
  if (from > to) throw new RangeError("Invalid projection range");
  const bills = obligationsThrough(input.obligations, to);
  const horizon = bills.reduce(
    (end, b) => (b.deadline && b.deadline > end ? b.deadline : end),
    to,
  );
  const start = monday(from);
  if (input.closedThrough) civil(input.closedThrough);
  const historyStart = (input.changes ?? []).reduce(
    (first, c) => (c.date < first ? c.date : first),
    start,
  );
  const history = incomesBetween(
    input.incomes,
    input.changes ?? [],
    historyStart,
    horizon,
  );
  const receiptDates = validate(input, bills, history);
  const receipts = history.filter((r) => r.date >= start);
  const earlier = receipts.filter(
    (r) => r.date < from && r.status === "received" && !r.extraordinary,
  );
  const weekInput = earlier.length
    ? { ...input, from: earlier[0].date }
    : input;
  const available = receipts.filter((r) => isAvailable(r, from));
  const ordinary = available.filter((r) => !r.extraordinary);
  const plans = bills.map((b) => {
    const plan = planOccurrence(b, input, ordinary, receiptDates);
    // A received bonus can be assigned manually inside a window without entering the baseline split.
    if (plan.target && plan.deadline && plan.deadline > plan.target) {
      for (const r of available) {
        if (
          r.extraordinary &&
          r.date > plan.target &&
          r.date <= plan.deadline &&
          (!plan.fundingFrom || r.date >= plan.fundingFrom)
        )
          plan.windowIncomeIds.push(r.id);
      }
    }
    return plan;
  });
  const expenses = expensesThrough(weekInput, horizon, ordinary);
  const warnings = new Set<Warning>();
  const suggestions = plans.flatMap((p) => p.suggestions);
  const visibleExpenses = expenses.filter((e) => e.date <= to);
  const unassigned = sum(
    visibleExpenses.filter((e) => !e.incomeId).map((e) => e.amount),
  );
  if (unassigned) warnings.add("unassigned-expense");

  const { actual, previousFree, paidFromFree, todayPaid } = confirmedCash(
    input,
    plans,
    available,
    receiptDates,
  );
  const buildRows = (end: Day) =>
    incomeRows(
      end,
      expenses,
      available,
      confirmed,
      suggestions,
      sum([previousFree, -paidFromFree]),
    );
  const rows = buildRows(to);
  const allRows = horizon === to ? rows : buildRows(horizon);
  const constrained = new Set(
    allRows.filter((r) => r.shortfall).map((r) => r.income.id),
  );
  if (constrained.size) warnings.add("income-shortfall");
  for (const p of plans) {
    if (p.suggestions.some((c) => constrained.has(c.incomeId))) {
      p.warnings.push("income-shortfall");
      if (p.target) p.forecast = "uncertain";
    }
    if (p.forecast !== "projected" && p.windowIncomeIds.length)
      p.warnings.push("window-income");
    for (const warning of p.warnings) warnings.add(warning);
  }
  // Optimistic upper bound: pool all projected resources through the last deadline.
  // No transfers are made. Flexible, undated goals do not prove an inevitable deficit.
  const mandatory = sum([
    ...plans.filter((p) => p.target).map((p) => p.pending),
    ...expenses.map((e) => e.amount),
  ]);
  const unassignedBonuses = sum(
    allRows
      .filter((r) => r.income.extraordinary)
      .map((r) => r.income.amount - r.confirmed),
  );
  const ordinaryFree = Math.max(0, actual.free - unassignedBonuses);
  const resources = sum([
    ordinaryFree,
    ...available.filter((r) => r.status === "expected").map((r) => r.amount),
  ]);
  const horizonShortfall = Math.max(0, sum([mandatory, -resources]));
  if (horizonShortfall) warnings.add("horizon-shortfall");
  // Even if all resources were pooled, later receipts cannot cure an earlier cash gap on time.
  const deadlineGaps = deadlineDeficits(
    ordinaryFree,
    plans,
    expenses,
    available,
    from,
  );
  if (deadlineGaps.length) warnings.add("deadline-shortfall");
  const visible = receipts.filter((r) => r.date <= to);
  const byObligation = summarize(plans, new Set(rows.map((r) => r.income.id)));
  const income = sum(rows.map((r) => r.income.amount));
  const committed = sum([unassigned, ...rows.map((r) => r.required)]);
  const totals = {
    income,
    received: sum(
      rows
        .filter((r) => r.income.status === "received")
        .map((r) => r.income.amount),
    ),
    suggested: sum(rows.map((r) => r.suggested)),
    confirmed: sum(rows.map((r) => r.confirmed)),
    expenses: sum(visibleExpenses.map((e) => e.amount)),
    committed,
    free: sum([previousFree, -paidFromFree, income, -committed]),
    distributionShortfall: sum(rows.map((r) => r.shortfall)),
    horizonShortfall,
  };
  const timeline = [
    ...visible.map((event) => ({
      type: "income" as const,
      date: event.date,
      event,
    })),
    ...plans
      .filter((p) => p.target && p.target >= from && p.target <= to)
      .map((event) => ({
        type: "target" as const,
        date: event.target!,
        event,
      })),
    ...plans
      .filter(
        (p) =>
          p.deadline &&
          p.deadline !== p.target &&
          p.deadline >= from &&
          p.deadline <= to,
      )
      .map((event) => ({
        type: "deadline" as const,
        date: event.deadline!,
        event,
      })),
    ...visibleExpenses.map((event) => ({
      type: "expense" as const,
      date: event.date,
      event,
    })),
    ...todayPaid.map((p) => ({
      type: "payment" as const,
      date: p.date,
      event: { ...p },
    })),
    ...rows.flatMap((r) => [
      ...r.proposed.map((event) => ({
        type: "suggestion" as const,
        date: r.income.date,
        event,
      })),
      ...r.fixed.map((event) => ({
        type: "confirmation" as const,
        date: r.income.date,
        event,
      })),
    ]),
  ].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return {
    from,
    to,
    horizon,
    deadlineGaps,
    previousFree,
    paidFromFree,
    actual,
    rows,
    plans,
    byObligation,
    totals,
    timeline,
    warnings: [...warnings],
    incomesByDate: byDay(visible, (r) => r.date),
    obligationsByDate: byDay(plans, (p) => p.target),
    expenses: visibleExpenses,
    projection: { receipts, expenses, rows: allRows, mandatory, resources },
  };
}
export type Projection = ReturnType<typeof project>;
