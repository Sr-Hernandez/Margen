import { addMonths, addDays, format, parseISO, startOfWeek } from "date-fns";
import {
  dates,
  occurrenceId,
  type ProjectionInput,
  type Protection,
  type Schedule,
  type IncomeChange,
  type Receipt,
  type Contribution,
  type ContributionPreview,
  incomeDistribution,
  previewContributions,
  prepareBatch,
  setContribution,
  weekPlan,
} from "@/domain/finance";
import type { Data, Entry, Planning } from "@/types";
import { totals } from "@/utils/finance";

export const shift = (date: string, n: number) =>
  format(addDays(parseISO(date), n), "yyyy-MM-dd");
export const monday = (date: string) =>
  format(startOfWeek(parseISO(date), { weekStartsOn: 1 }), "yyyy-MM-dd");
export const horizon = (date: string) =>
  format(addMonths(parseISO(date), 3), "yyyy-MM-dd");
export const billKey = (e: Entry) => occurrenceId(e.id, e.dueOn ?? e.date);
export function deposited(data: Data, e: Entry) {
  return data.planning.confirmed
    .filter((c) => c.occurrenceId === billKey(e))
    .reduce((n, c) => n + c.amount, 0);
}
export function ledger(data: Data) {
  return data.entries.map((e) => {
    const extra = e.kind === "bill" && !e.paid ? deposited(data, e) : 0;
    return extra ? { ...e, saved: e.saved + extra } : e;
  });
}
function schedule(e: Entry): Schedule {
  const anchor = e.date;
  switch (e.frequency) {
    case "Semanal":
      return { unit: "week", anchor };
    case "Quincenal":
      return { unit: "week", every: 2, anchor };
    case "Mensual":
      return { unit: "month", anchor };
    case "Anual":
      return { unit: "year", anchor };
    default:
      return { unit: "once", anchor };
  }
}
export function policy(p: Planning): Protection {
  const { mode, basisPoints, fixedMinimum } = p;
  switch (mode) {
    case "FIXED":
      return { mode, fixedMinimum };
    case "PERCENTAGE":
      return { mode, basisPoints };
    case "DISABLED":
      return { mode };
    default:
      return { mode, fixedMinimum, basisPoints };
  }
}
export function projection(data: Data, from: string): ProjectionInput {
  const { entries, planning: p } = data;
  const incomes: ProjectionInput["incomes"][number][] = entries
    .filter((e) => e.kind === "salary")
    .map((e) => ({
      id: e.id,
      name: e.name,
      amount: e.amount,
      schedule: schedule(e),
      extraordinary: false,
    }));
  const changes: IncomeChange[] = p.receipts.map((r) => {
    const movement = entries.find((e) => e.id === r.movement);
    if (r.movement && !movement) throw new Error("Movimiento ausente");
    const amount = movement?.amount ?? r.included;
    return {
      incomeId: r.incomeId,
      date: r.date,
      ...(amount === undefined
        ? { status: "skipped" as const }
        : {
            status: "received" as const,
            amount,
            receivedOn: r.receivedOn,
            includedInBalance: true,
          }),
    };
  });
  // Unlinked receipts are already in the ledger. A matching due payroll is reconciled explicitly.
  for (const e of entries) {
    if (
      e.kind !== "income" ||
      e.date > from ||
      p.receipts.some((r) => r.movement === e.id)
    )
      continue;
    const key = occurrenceId(e.id, e.date);
    const linked = p.confirmed.some((c) => c.incomeId === key);
    if (
      !linked &&
      incomes.some(
        (i) =>
          i.schedule.unit !== "once" &&
          i.name === e.name &&
          dates(i.schedule, monday(e.date), e.date).some(
            (date) =>
              !p.receipts.some((r) => r.incomeId === i.id && r.date === date),
          ),
      )
    )
      continue;
    incomes.push({
      id: e.id,
      name: e.name,
      amount: e.amount,
      schedule: { unit: "once", anchor: e.date },
      extraordinary: e.category !== "Salario",
    });
    changes.push({
      incomeId: e.id,
      date: e.date,
      status: "received",
      includedInBalance: true,
    });
  }
  const bills = entries.filter(
    (e) => e.kind === "bill" && (!e.paid || e.dueOn),
  );
  const payments = bills
    .filter((e) => e.paid)
    .map((e) => ({
      id: e.id,
      date: e.date,
      amount: e.amount,
      occurrenceId: billKey(e),
      fromReserve: e.saved + deposited(data, e),
    }));
  const openingBalance =
    totals(entries).balance +
    payments.filter((e) => e.date === from).reduce((n, e) => n + e.amount, 0);
  return {
    from,
    to: horizon(from),
    openingBalance,
    incomes,
    changes,
    confirmed: p.confirmed,
    payments,
    obligations: bills.map((e) => ({
      id: e.id,
      name: e.name,
      amount: e.amount,
      schedule: { unit: "once", anchor: e.dueOn ?? e.date },
    })),
    reserves: bills.map((e) => ({ occurrenceId: billKey(e), amount: e.saved })),
    expenses: p.direct
      ? [
          {
            id: "weekly",
            name: "Gasto directo",
            amount: p.direct,
            schedule: { unit: "week", anchor: shift(monday(from), 4) },
          },
        ]
      : [],
  };
}
export function candidates(data: Data, r: Receipt, from: string) {
  return data.entries.filter(
    (e) =>
      e.kind === "income" &&
      e.date >= r.date &&
      e.date <= from &&
      !data.planning.receipts.some((c) => c.movement === e.id) &&
      !data.planning.confirmed.some(
        (c) => c.incomeId === occurrenceId(e.id, e.date),
      ),
  );
}
export function receive(
  data: Data,
  r: Receipt,
  from: string,
  amount: number,
  source: string,
): Data {
  const p = data.planning;
  if (
    r.status !== "expected" ||
    r.date > from ||
    !data.entries.some((e) => e.kind === "salary" && e.id === r.incomeId) ||
    p.receipts.some((c) => occurrenceId(c.incomeId, c.date) === r.id)
  )
    throw new Error("Ingreso no disponible");
  const record: Planning["receipts"][number] = {
    incomeId: r.incomeId,
    date: r.date,
  };
  let entries = data.entries;
  if (source !== "skip") {
    if (!Number.isSafeInteger(amount) || amount <= 0)
      throw new Error("Importe inválido");
    record.receivedOn = from;
    const matches = candidates(data, r, from);
    if (source === "new") {
      if (
        matches.some(
          (e) =>
            e.amount === amount &&
            (e.name === r.name || e.category === "Salario"),
        )
      )
        throw new Error("Ingreso duplicado");
      record.movement = "pay-" + r.id;
      entries = [
        {
          id: record.movement,
          kind: "income",
          name: r.name,
          amount,
          date: from,
          frequency: "Única",
          category: "Salario",
          paid: false,
          saved: 0,
        },
        ...entries,
      ];
    } else if (source === "included") {
      if (matches.some((e) => e.amount === amount))
        throw new Error("Vincula el ingreso existente");
      record.included = amount;
    } else {
      const e = matches.find((e) => e.id === source && e.amount === amount);
      if (!e) throw new Error("Movimiento inválido");
      record.movement = e.id;
      record.receivedOn = e.date;
    }
  }
  const next = {
    ...data,
    entries,
    planning: { ...p, receipts: [...p.receipts, record] },
  };
  previewContributions(projection(next, from), policy(p));
  return next;
}
export function bankName(
  groups: Record<string, string>,
  id: string,
  name: string,
) {
  return groups[id] || (/renta/i.test(name) ? "Renta" : "Extras");
}
export function bankGroups(
  preview: ContributionPreview,
  groups: Record<string, string>,
) {
  const buckets = new Map<
    string,
    { name: string; total: number; items: { name: string; amount: number }[] }
  >();
  for (const edit of preview.edits) {
    if (!edit.amount) continue;
    const plan = preview.report.plans.find((p) => p.id === edit.occurrenceId)!;
    const name = bankName(groups, plan.obligationId, plan.name);
    const group = buckets.get(name) ?? { name, total: 0, items: [] };
    group.total += edit.amount;
    group.items.push({ name: plan.name, amount: edit.amount });
    buckets.set(name, group);
  }
  return [...buckets.values()];
}
export function review(
  input: ProjectionInput,
  protection: Protection,
  draft: ContributionPreview,
  id: string,
  operationId: string,
  groups: Record<string, string>,
) {
  const row = incomeDistribution(draft, id);
  if (row.income.status !== "received" || row.free < 0)
    throw new Error("Fondos insuficientes");
  let edits: Contribution[] = row.selected;
  for (const { occurrenceId, amount } of row.proposed)
    edits = setContribution(edits, { occurrenceId, amount, incomeId: id });
  const exact = previewContributions(input, protection, edits);
  if (exact.version !== draft.version || !edits.length)
    throw new Error("Plan desactualizado");
  const batch = prepareBatch(exact, operationId);
  const selected = incomeDistribution(exact, id);
  return {
    batch,
    preview: exact,
    row: selected,
    groups: bankGroups(exact, groups),
    week: weekPlan(exact, row.income.date),
  };
}
export function availableAfter(
  preview: ContributionPreview,
  row: ContributionPreview["distributions"][number],
) {
  return preview.summary.actual.free - row.toReserve - row.expense;
}
export type Review = ReturnType<typeof review>;
