import type {
  Occurrence,
  Plan,
  ProjectionInput,
  Receipt,
  Suggestion,
  Warning,
} from "../models";
import { weekIndex } from "../recurrence/calendar";
import { cents, coverage, distribute, sum } from "./money";

export function isAvailable(receipt: Receipt, from: string) {
  return (
    receipt.amount > 0 &&
    (receipt.status === "received" ||
      (receipt.status === "expected" &&
        !receipt.extraordinary &&
        receipt.date > from))
  );
}
export function planOccurrence(
  bill: Occurrence,
  input: ProjectionInput,
  receipts: Receipt[],
  receiptDates: ReadonlyMap<string, string>,
): Plan {
  const matches = (r: { occurrenceId: string }) => r.occurrenceId === bill.id;
  const confirmed = (input.confirmed ?? [])
    .filter(matches)
    .map((c) => ({ ...c }));
  const payments = (input.payments ?? []).filter(matches);
  const paid = sum(payments.map((p) => p.amount));
  const initial = input.reserves?.find(matches)?.amount ?? 0;
  const reserved = cents(
    sum([
      initial,
      ...confirmed.map((c) => c.amount),
      ...payments.map((p) => -(p.fromReserve ?? 0)),
    ]),
  );
  const { pending, excess } = coverage(bill.amount, paid, reserved);
  const processed = new Set(confirmed.map((c) => c.incomeId));
  const candidates = receipts.filter(
    (r) =>
      isAvailable(r, input.from) &&
      (!input.closedThrough || r.date > input.closedThrough) &&
      (!bill.deadline || bill.deadline >= input.from) &&
      !processed.has(r.id) &&
      (!bill.previous || r.date > bill.previous) &&
      (!bill.fundingFrom || r.date >= bill.fundingFrom),
  );
  const target = bill.target;
  const eligible = candidates.filter((r) =>
    target === null
      ? r.date <= input.to
      : (input.from <= target && r.date < target) ||
        (r.date === target &&
          (r.status === "received" || input.allowExpectedOnTarget)),
  );
  const warnings: Warning[] = [];
  if (excess) warnings.push("excess");
  if (pending && (paid || reserved)) warnings.push("partial");
  const suggestions: Suggestion[] = [];
  const windowIncomeIds: string[] = [];
  if (target === null) {
    warnings.push("unknown-date");
    const weeks = new Set(
      confirmed.map((c) =>
        weekIndex(input.from, receiptDates.get(c.incomeId)!),
      ),
    );
    let remaining = pending;
    for (const r of eligible) {
      const week = weekIndex(input.from, r.date);
      if (weeks.has(week) || !remaining || !bill.weeklyAmount) continue;
      const amount = Math.min(remaining, bill.weeklyAmount);
      suggestions.push({
        incomeId: r.id,
        occurrenceId: bill.id,
        amount,
        provisional: true,
      });
      remaining -= amount;
      weeks.add(week);
    }
  } else if (pending) {
    if (bill.deadline! < input.from) warnings.push("overdue");
    if (!eligible.length) warnings.push("no-income");
    else {
      const amounts = distribute(pending, eligible.length);
      eligible.forEach((r, i) => {
        if (amounts[i])
          suggestions.push({
            incomeId: r.id,
            occurrenceId: bill.id,
            amount: amounts[i],
            provisional: false,
          });
      });
    }
    if (bill.deadline! > target) {
      for (const r of candidates)
        if (
          (r.date >= target || input.from > target) &&
          r.date <= bill.deadline! &&
          !eligible.includes(r)
        )
          windowIncomeIds.push(r.id);
    }
  }
  if (
    suggestions.some((s) =>
      eligible.some((r) => r.id === s.incomeId && r.status === "expected"),
    )
  )
    warnings.push("depends-on-forecast");
  return {
    ...bill,
    paid,
    reserved,
    confirmed,
    pending,
    excess,
    suggestions,
    windowIncomeIds,
    warnings,
    coverage:
      paid >= bill.amount
        ? "paid"
        : !pending
          ? "covered"
          : paid || reserved
            ? "partial"
            : "open",
    forecast: !target
      ? "undated"
      : !pending
        ? "covered"
        : eligible.length
          ? "projected"
          : "insufficient",
  };
}
