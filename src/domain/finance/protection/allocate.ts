import { weekIndex } from "../recurrence/calendar";
import { distribute } from "../calculations/money";
import type { Plan, ProjectionInput, Suggestion } from "../models";
import type { Budget } from "./capacity";
import { Network } from "./flow";

type Row = Budget["rows"][number];
function eligible(plan: Plan, row: Row, input: ProjectionInput) {
  const { date, status, id } = row.income;
  if (
    plan.confirmed.some((c) => c.incomeId === id) ||
    (plan.previous && date <= plan.previous) ||
    (plan.fundingFrom && date < plan.fundingFrom)
  )
    return false;
  if (!plan.target) return date <= input.to;
  return (
    date < plan.target ||
    (date === plan.target &&
      (status === "received" || !!input.allowExpectedOnTarget)) ||
    plan.windowIncomeIds.includes(id)
  );
}

function goal(plan: Plan, budget: Budget, input: ProjectionInput) {
  const edit =
    budget.preview?.occurrenceId === plan.id ? budget.preview : undefined;
  const choices = budget.rows.filter((r) => eligible(plan, r, input));
  if (edit && !choices.some((r) => r.income.id === edit.incomeId))
    throw new RangeError("Ineligible manual date");
  const candidates = choices.filter(
    (r) => !r.excluded && r.income.id !== edit?.incomeId,
  );
  const early = candidates.filter(
    (r) => !plan.windowIncomeIds.includes(r.income.id),
  );
  const remaining = plan.pending - (edit?.amount ?? 0);
  const preferred = new Map<string, number>();
  if (plan.target && early.length) {
    const parts = distribute(remaining, early.length);
    early.forEach((r, i) => preferred.set(r.income.id, parts[i]));
  }
  return { plan, edit, candidates, remaining, preferred };
}

export function allocate(
  plans: Plan[],
  budget: Budget,
  input: ProjectionInput,
  relax = false,
) {
  const graph = new Network(),
    sink = graph.node();
  const nodes = new Map<string, number>();
  for (const week of budget.weeks) {
    const group = graph.node();
    graph.connect(
      group,
      sink,
      relax
        ? Math.max(0, week.income - week.locked - week.manual)
        : week.remaining,
    );
    for (const row of budget.rows.filter(
      (r) => r.week === week.week && !r.excluded,
    )) {
      const node = graph.node();
      graph.connect(node, group, row.cash - row.manual);
      nodes.set(row.income.id, node);
    }
  }
  const goals = plans.map((p) => goal(p, budget, input));
  const dated = goals.filter((g) => g.plan.target && g.remaining);
  const urgent = (p: Plan) => Number(p.target! <= input.from);
  dated.sort(
    (a, b) =>
      urgent(b.plan) - urgent(a.plan) ||
      a.candidates.length - b.candidates.length ||
      (a.plan.deadline! < b.plan.deadline!
        ? -1
        : a.plan.deadline! > b.plan.deadline!
          ? 1
          : 0) ||
      (a.plan.id < b.plan.id ? -1 : 1),
  );
  const edges: {
    incomeId: string;
    occurrenceId: string;
    read: () => number;
    provisional: boolean;
  }[] = [];
  // One late cent costs more than moving the entire on-time schedule.
  const moveCost =
    BigInt(dated.length + 1) * BigInt(Number.MAX_SAFE_INTEGER) + 1n;
  const windowCost = moveCost * 4n * BigInt(Number.MAX_SAFE_INTEGER);
  for (const [rank, g] of dated.entries()) {
    const source = graph.node();
    for (const r of g.candidates) {
      const incomeId = r.income.id;
      const preferred = g.preferred.get(incomeId) ?? 0;
      const to = nodes.get(incomeId)!;
      const keep = graph.connect(source, to, preferred);
      const extra = graph.connect(
        source,
        to,
        g.remaining - preferred,
        g.plan.windowIncomeIds.includes(incomeId)
          ? windowCost
          : moveCost + BigInt(dated.length - rank),
      );
      edges.push({
        incomeId,
        occurrenceId: g.plan.id,
        read: () => keep() + extra(),
        provisional: false,
      });
    }
    graph.send(source, sink, g.remaining);
  }
  // Undated funds use only residual capacity. They must not force a dated payment into its window.
  for (const g of goals.filter((g) => !g.plan.target && g.plan.weeklyAmount)) {
    const source = graph.node();
    for (const week of budget.weeks) {
      const ids = budget.rows
        .filter((r) => r.week === week.week)
        .map((r) => r.income.id);
      if (
        g.plan.confirmed.some(
          (c) => weekIndex(input.from, c.incomeId.slice(-10)) === week.week,
        ) ||
        (g.edit && ids.includes(g.edit.incomeId))
      )
        continue;
      const group = graph.node();
      graph.connect(source, group, g.plan.weeklyAmount);
      for (const r of g.candidates.filter((r) => r.week === week.week)) {
        const incomeId = r.income.id;
        const read = graph.connect(group, nodes.get(incomeId)!, g.remaining);
        edges.push({
          incomeId,
          occurrenceId: g.plan.id,
          read,
          provisional: true,
        });
      }
    }
    graph.send(source, sink, g.remaining, moveCost * BigInt(dated.length + 1));
  }
  const allocations: Suggestion[] = edges
    .map(({ read, ...c }) => ({ ...c, amount: read() }))
    .filter((c) => c.amount);
  return allocations;
}
