import type {
  Day,
  Income,
  IncomeChange,
  Receipt,
  Obligation,
  Occurrence,
  Definition,
} from "../models";
import { civil, dates, daysAfter, monthDay } from "./calendar";
import { cents, unique } from "../calculations/money";

export function occurrenceId(id: string, date: Day | null) {
  return id + "@" + (date ?? "undated");
}
export function validateDefinitions(items: readonly Definition[]) {
  unique(items, (i) => i.id);
  for (const item of items) cents(item.amount);
}
export function incomesBetween(
  incomes: readonly Income[],
  changes: readonly IncomeChange[],
  from: Day,
  to: Day,
): Receipt[] {
  civil(from);
  civil(to);
  if (from > to) throw new RangeError("Invalid range");
  validateDefinitions(incomes);
  const key = (c: IncomeChange) => occurrenceId(c.incomeId, c.date);
  unique(changes, key);
  const overrides = new Map(
    changes.map((c) => {
      civil(c.date);
      if (c.receivedOn !== undefined) {
        civil(c.receivedOn);
        if (c.status !== "received" || c.receivedOn < c.date)
          throw new RangeError("Invalid receipt date");
      }
      if (c.amount !== undefined) cents(c.amount);
      if (c.includedInBalance && c.status !== "received")
        throw new RangeError("Only received income can be included");
      return [key(c), c];
    }),
  );
  const receipts: Receipt[] = [];
  for (const income of incomes) {
    if (income.active === false) continue;
    for (const date of dates(income.schedule, from, to)) {
      const id = occurrenceId(income.id, date);
      const change = overrides.get(id);
      receipts.push({
        id,
        incomeId: income.id,
        name: income.name,
        date: change?.receivedOn ?? date,
        amount: change?.amount ?? income.amount,
        status: change?.status ?? "expected",
        includedInBalance: change?.includedInBalance ?? false,
        extraordinary: income.extraordinary ?? income.schedule.unit === "once",
      });
    }
  }
  const generated = new Set(receipts.map((r) => r.id));
  for (const change of changes) {
    if (change.date >= from && change.date <= to && !generated.has(key(change)))
      throw new RangeError("Change outside active recurrence: " + key(change));
  }
  return receipts.sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0,
  );
}
export function obligationsThrough(
  items: readonly Obligation[],
  to: Day,
): Occurrence[] {
  civil(to);
  validateDefinitions(items);
  const result: Occurrence[] = [];
  for (const item of items) {
    if (item.active === false) continue;
    if (item.fundingFrom) civil(item.fundingFrom);
    const base = {
      fundingFrom: item.fundingFrom,
      definitionId: item.id,
      name: item.name,
      amount: item.amount,
      estimated: item.estimated ?? false,
    };
    if (!item.schedule) {
      const target = item.resolvedDate ?? null;
      if (target !== null) civil(target);
      if (
        item.intervalMonths !== undefined &&
        (!Number.isSafeInteger(item.intervalMonths) || item.intervalMonths < 1)
      )
        throw new RangeError("Invalid interval");
      result.push({
        ...base,
        id: occurrenceId(item.id, null),
        target,
        deadline: target,
        previous: null,
        weeklyAmount: cents(item.weeklyAmount ?? 0),
      });
      continue;
    }
    let previous: Day | null = null;
    const anchor = item.schedule.anchor;
    for (const target of dates(
      item.schedule,
      anchor > to ? to : anchor,
      to,
      true,
    )) {
      const window = item.window;
      const deadline = !window
        ? target
        : "days" in window
          ? daysAfter(target, window.days)
          : monthDay(target, window.endDay);
      if (deadline < target) throw new RangeError("Window ends before target");
      result.push({
        ...base,
        id: occurrenceId(item.id, target),
        target,
        deadline,
        previous,
        weeklyAmount: 0,
      });
      previous = target;
    }
  }
  return result;
}
