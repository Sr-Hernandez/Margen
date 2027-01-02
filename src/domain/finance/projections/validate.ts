import type { ProjectionInput, Occurrence, Receipt } from "../models";
import { cents, sum, unique } from "../calculations/money";
import { civil } from "../recurrence/calendar";
import { validateDefinitions } from "../recurrence/generate";
export function validate(
  input: ProjectionInput,
  bills: Occurrence[],
  receipts: Receipt[],
) {
  const {
    from,
    openingBalance,
    reserves = [],
    payments = [],
    confirmed = [],
    expenses = [],
  } = input;
  cents(openingBalance);
  validateDefinitions(expenses);
  unique(reserves, (r) => r.occurrenceId);
  unique(payments, (p) => p.id);
  unique(confirmed, (c) => JSON.stringify([c.incomeId, c.occurrenceId]));
  const ids = new Set(bills.map((b) => b.id));
  for (const item of [...reserves, ...payments, ...confirmed]) {
    cents(item.amount);
    if (!ids.has(item.occurrenceId))
      throw new RangeError("Unknown occurrence: " + item.occurrenceId);
  }
  for (const payment of payments) {
    civil(payment.date);
    if (payment.date > from || cents(payment.fromReserve ?? 0) > payment.amount)
      throw new RangeError("Invalid confirmed payment");
  }
  const receiptDates = new Map(receipts.map((r) => [r.id, r.date]));
  const spent = new Map<string, number>();
  for (const c of confirmed) {
    const r = receipts.find((r) => r.id === c.incomeId);
    if (!r || r.status !== "received" || r.date > from)
      throw new RangeError("Unconfirmed income: " + c.incomeId);
    const total = sum([spent.get(r.id) ?? 0, c.amount]);
    if (total > r.amount) throw new RangeError("Income already allocated");
    spent.set(r.id, total);
  }
  // Opening reserves predate the listed confirmations. A later deposit cannot fund an earlier payment.
  const buckets = new Map(reserves.map((r) => [r.occurrenceId, r.amount]));
  const movements = [
    ...confirmed.map((c) => ({
      date: receiptDates.get(c.incomeId)!,
      id: c.occurrenceId,
      delta: c.amount,
    })),
    ...payments.map((p) => ({
      date: p.date,
      id: p.occurrenceId,
      delta: -(p.fromReserve ?? 0),
    })),
  ].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  for (const m of movements)
    buckets.set(m.id, cents(sum([buckets.get(m.id) ?? 0, m.delta])));
  for (const receipt of receipts) {
    if (receipt.status === "received" && receipt.date > from)
      throw new RangeError("Future receipt");
  }
  return receiptDates;
}
