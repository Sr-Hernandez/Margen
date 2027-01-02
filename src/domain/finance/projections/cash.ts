import type {
  Plan,
  ProjectionInput,
  Receipt,
  Day,
  Contribution,
  Suggestion,
} from "../models";
import { sum } from "../calculations/money";
export function confirmedCash(
  input: ProjectionInput,
  plans: Plan[],
  available: Receipt[],
  receiptDates: ReadonlyMap<string, Day>,
) {
  const { openingBalance, from, confirmed = [], payments = [] } = input;
  // Opening cash reflects historical payments. New payments only consume the unreserved part of free cash.
  const historicalReserved = sum([
    ...(input.reserves ?? []).map((c) => c.amount),
    ...confirmed
      .filter((c) => receiptDates.get(c.incomeId)! < from)
      .map((c) => c.amount),
    ...payments.filter((p) => p.date < from).map((p) => -(p.fromReserve ?? 0)),
  ]);
  const todayPaid = payments.filter((p) => p.date === from);
  const todayFromFree = sum(
    todayPaid.map((p) => p.amount - (p.fromReserve ?? 0)),
  );
  const cashAdded = sum(
    available
      .filter(
        (r) =>
          r.status === "received" && r.date === from && !r.includedInBalance,
      )
      .map((r) => r.amount),
  );
  const balance = sum([
    openingBalance,
    cashAdded,
    ...todayPaid.map((p) => -p.amount),
  ]);
  const reserved = sum(plans.map((p) => p.reserved));
  const actual = { balance, reserved, free: sum([balance, -reserved]) };
  if (actual.free < 0)
    throw new RangeError(
      "Confirmed cash cannot fund all payments and reserves",
    );

  // Include each receipt once, even if the caller's balance already contains it.
  const included = sum(
    available
      .filter((r) => r.date === from && r.includedInBalance)
      .map((r) => r.amount),
  );
  const atCut = sum([openingBalance, -included, -historicalReserved]);
  if (atCut < 0)
    throw new RangeError("Opening balance does not back existing reserves");
  // Same-week receipts before the cut already belong to the opening balance.
  // Reconstruct their unprocessed portion without creating a second cash inflow.
  const earlier = available.filter((r) => r.date < from);
  const earlierIds = new Set(earlier.map((r) => r.id));
  const netEarlier = sum([
    ...earlier.map((r) => r.amount),
    ...confirmed
      .filter((c) => earlierIds.has(c.incomeId))
      .map((c) => -c.amount),
  ]);
  const previousDebits = earlier.length
    ? sum(
        payments
          .filter((p) => p.date >= earlier[0].date && p.date < from)
          .map((p) => p.amount - (p.fromReserve ?? 0)),
      )
    : 0;
  const previousFree = Math.max(0, sum([atCut, -netEarlier, previousDebits]));
  const paidFromFree = sum([
    todayFromFree,
    Math.max(previousDebits, netEarlier - atCut),
  ]);
  return { actual, previousFree, paidFromFree, todayPaid };
}
export function incomeRows(
  end: Day,
  expenses: { date: Day; incomeId: string | null; amount: number }[],
  available: Receipt[],
  confirmed: readonly Contribution[],
  suggestions: Suggestion[],
  initialFree: number,
) {
  const selectedExpenses = expenses.filter((e) => e.date <= end);
  let accumulated = sum([
    initialFree,
    ...selectedExpenses.filter((e) => !e.incomeId).map((e) => -e.amount),
  ]);
  return available
    .filter((r) => r.date <= end)
    .map((income) => {
      const proposed = suggestions.filter((c) => c.incomeId === income.id);
      const fixed = confirmed
        .filter((c) => c.incomeId === income.id)
        .map((c) => ({ ...c }));
      const suggested = sum(proposed.map((c) => c.amount));
      const allocated = sum(fixed.map((c) => c.amount));
      const expense = sum(
        selectedExpenses
          .filter((e) => e.incomeId === income.id)
          .map((e) => e.amount),
      );
      const required = sum([allocated, suggested, expense]);
      const shortfall = Math.max(0, required - income.amount);
      const free = income.amount - required;
      const prior = accumulated;
      accumulated = sum([prior, free]);
      return {
        income,
        prior,
        proposed,
        fixed,
        suggested,
        confirmed: allocated,
        expense,
        required,
        free,
        accumulated,
        shortfall,
      };
    });
}
