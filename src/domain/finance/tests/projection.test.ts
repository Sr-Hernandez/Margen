import { it, expect } from "vitest";
import {
  project,
  type ProjectionInput,
  type Income,
  type Obligation,
} from "..";
import { scenario } from "../scenarios/chihuahua";
const from = scenario.from;
const rent = {
  id: "rent",
  name: "Renta",
  amount: 300000,
  schedule: { unit: "once", anchor: "2027-02-01" },
} as const;
const occurrenceId = "rent@2027-02-01";
const incomeId = "salary@" + from;
const salary = scenario.incomes[0];
const input: ProjectionInput = {
  from,
  to: "2027-02-01",
  openingBalance: 0,
  incomes: [salary],
  changes: scenario.changes,
  obligations: [rent],
};
const simulate = (patch: Partial<ProjectionInput> = {}) =>
  project({ ...input, ...patch });
const amounts = (patch: Partial<ProjectionInput> = {}) =>
  simulate(patch).plans[0].suggestions.map((c) => c.amount);
const extra: Income = {
  id: "bonus",
  name: "Extra",
  amount: 100000,
  schedule: { unit: "once", anchor: from },
};
const internet: Obligation = {
  id: "net",
  name: "Internet",
  amount: 57000,
  schedule: { unit: "once", anchor: "2027-01-17" },
  window: { endDay: 21 },
};
it("plans four Fridays", () =>
  expect(amounts()).toEqual([75000, 75000, 75000, 75000]));
it("plans five Fridays", () =>
  expect(
    amounts({
      from: "2027-01-01",
      changes: [{ date: "2027-01-01", incomeId: "salary", status: "received" }],
      incomes: [
        { ...salary, schedule: { unit: "week", anchor: "2027-01-01" } },
      ],
    }),
  ).toEqual(Array(5).fill(60000)));
it("assigns everything to the last available income", () =>
  expect(
    amounts({
      incomes: [{ ...salary, schedule: { ...salary.schedule, end: from } }],
    }),
  ).toEqual([300000]));
it("flags missing receipts", () => {
  const p = simulate({ incomes: [], changes: [] });
  expect(p.plans[0].warnings).toContain("no-income");
  expect(p.totals.horizonShortfall).toBe(300000);
});
it.each([100000, 300000, 320000])("accounts for reserves of %i", (amount) => {
  const p = simulate({
    openingBalance: amount,
    reserves: [{ occurrenceId, amount }],
  });
  expect(p.plans[0].coverage).toBe(amount < 300000 ? "partial" : "covered");
  expect(p.plans[0].excess).toBe(Math.max(0, amount - 300000));
  expect(p.plans[0].suggestions.map((c) => c.amount)).toEqual(
    amount === 100000 ? Array(4).fill(50000) : [],
  );
  expect(p.actual.reserved).toBe(amount);
});
it.each([
  [45000, 85000],
  [120000, 60000],
  [0, 100000],
])(
  "locks actual amount %i and recalculates future suggestions",
  (amount, next) => {
    const confirmed = [{ occurrenceId, incomeId, amount }];
    const p = simulate({ confirmed });
    expect(p.rows[0].suggested).toBe(0);
    expect(p.plans[0].confirmed).toEqual(confirmed);
    expect(p.plans[0].suggestions.map((c) => c.amount)).toEqual([
      next,
      next,
      next,
    ]);
    expect(p.actual.balance).toBe(salary.amount);
    expect(p.actual.reserved).toBe(amount);
    expect(p.actual.free + p.actual.reserved).toBe(p.actual.balance);
  },
);
it("retains a historical confirmation without replaying the income", () => {
  const report = simulate({
    from: "2027-01-15",
    openingBalance: 550000,
    changes: [
      ...scenario.changes!,
      { incomeId: "salary", date: "2027-01-15", status: "received" },
    ],
    confirmed: [{ occurrenceId, incomeId, amount: 45000 }],
  });
  expect(report.previousFree).toBe(505000);
  expect(report.actual.free).toBe(1055000);
  expect(report.totals.confirmed).toBe(0);
  expect(report.rows.map((r) => r.suggested)).toEqual([85000, 85000, 85000]);
});
it("changes one receipt without affecting subsequent Fridays", () => {
  const report = simulate({
    changes: [
      { incomeId: "salary", date: from, status: "received", amount: 350000 },
    ],
  });
  expect(report.rows.map((r) => r.income.amount)).toEqual([
    350000, 550000, 550000, 550000,
  ]);
  expect(report.actual.balance).toBe(350000);
});
it("excludes skipped receipts", () => {
  const report = simulate({
    changes: [
      ...input.changes!,
      { incomeId: "salary", date: "2027-01-15", status: "skipped" },
    ],
  });
  expect(report.rows.map((r) => r.suggested)).toEqual([100000, 100000, 100000]);
  expect(report.incomesByDate["2027-01-15"][0].status).toBe("skipped");
});
it("excludes pending extraordinary income even in future weeks", () => {
  expect(
    amounts({
      incomes: [
        salary,
        { ...extra, schedule: { unit: "once", anchor: "2027-01-12" } },
      ],
    }),
  ).toHaveLength(4);
});
it("includes received extraordinary income exactly once", () => {
  const p = simulate({
    incomes: [salary, extra],
    changes: [
      ...input.changes!,
      {
        date: from,
        incomeId: "bonus",
        status: "received",
        includedInBalance: true,
      },
    ],
    openingBalance: 100000,
  });
  expect(p.actual.balance).toBe(650000);
  expect(p.previousFree).toBe(0);
  expect(p.rows).toHaveLength(5);
  expect(p.totals.free).toBe(2000000);
});
it("does not advance installments from a prior surplus", () => {
  const p = simulate({
    openingBalance: 120000,
    confirmed: [{ incomeId, occurrenceId, amount: 200000 }],
  });
  expect(p.rows[0]).toMatchObject({
    prior: 120000,
    free: 350000,
    accumulated: 470000,
    confirmed: 200000,
    suggested: 0,
  });
  expect(p.actual.free).toBe(470000);
});
it("distinguishes distribution strain from an inevitable horizon deficit", () => {
  const p = project({
    ...scenario,
    changes: [
      { incomeId: "salary", date: from, status: "received", amount: 150000 },
    ],
  });
  expect(p.rows[0]).toMatchObject({
    required: 176000,
    shortfall: 26000,
    free: -26000,
  });
  expect(p.totals.horizonShortfall).toBe(0);
  expect(p.plans.find((b) => b.id === occurrenceId)?.forecast).toBe(
    "uncertain",
  );
});
it("does not promise the same cash to two obligations", () => {
  const p = simulate({
    incomes: [{ ...salary, schedule: { ...salary.schedule, end: from } }],
    obligations: [rent, { ...rent, id: "other" }],
  });
  expect(p.totals.horizonShortfall).toBe(50000);
  expect(
    p.plans.every((b) => b.forecast === "uncertain" && b.coverage === "open"),
  ).toBe(true);
  expect(() =>
    simulate({
      obligations: [rent, { ...rent, id: "other" }],
      confirmed: [occurrenceId, "other@2027-02-01"].map((id) => ({
        occurrenceId: id,
        incomeId,
        amount: 300000,
      })),
    }),
  ).toThrow();
});
it("does not treat an open window as overdue and finds late receipts", () => {
  const p = simulate({
    from: "2027-01-18",
    obligations: [internet],
    changes: [],
    incomes: [{ ...salary, schedule: { unit: "week", anchor: "2027-01-21" } }],
  });
  expect(p.plans[0].warnings).not.toContain("overdue");
  expect(p.plans[0].warnings).toContain("window-income");
  expect(p.plans[0].windowIncomeIds).toEqual(["salary@2027-01-21"]);
});
it("flags overdue after the last day only", () => {
  for (const date of ["2027-01-21", "2027-01-22"]) {
    expect(
      simulate({
        from: date,
        obligations: [internet],
      }).plans[0].warnings.includes("overdue"),
    ).toBe(date === "2027-01-22");
  }
});
it("keeps confirmed same-day income and excludes uncertain ordering by default", () => {
  const due = (anchor: string): Obligation => ({
    ...rent,
    schedule: { anchor, unit: "once" },
  });
  expect(amounts({ obligations: [due(from)] })).toEqual([300000]);
  expect(amounts({ obligations: [due("2027-01-15")] })).toEqual([300000]);
  expect(
    amounts({ obligations: [due("2027-01-15")], allowExpectedOnTarget: true }),
  ).toEqual([150000, 150000]);
});
it("caps provisional contributions and keeps the reserve after date resolution", () => {
  const unknown = {
    id: "power",
    name: "Luz",
    amount: 20000,
    schedule: null,
    weeklyAmount: 12500,
  } as const;
  const p = simulate({ obligations: [unknown] }).plans[0];
  expect(p.suggestions.map((s) => s.amount)).toEqual([12500, 7500]);
  expect(p.suggestions.every((s) => s.provisional)).toBe(true);
  expect(p.deadline).toBeNull();
  expect(p.forecast).toBe("undated");
  expect(p.warnings).not.toContain("overdue");
  expect(
    amounts({
      obligations: [{ ...unknown, resolvedDate: "2027-01-17" }],
      openingBalance: 10000,
      reserves: [{ occurrenceId: p.id, amount: 10000 }],
    }),
  ).toEqual([5000, 5000]);
});
it("rejects repeated records rather than counting twice", () => {
  const c = { incomeId, occurrenceId, amount: 1000 };
  const payment = { id: "one", date: from, occurrenceId, amount: 1000 };
  expect(() => simulate({ confirmed: [c, c] })).toThrow();
  expect(() => simulate({ payments: [payment, payment] })).toThrow();
  expect(() => simulate({ incomes: [salary, salary] })).toThrow();
  expect(() => simulate({ reserves: [c, c] })).toThrow();
});
it("pays from the reserve without debiting free money twice", () => {
  const p = simulate({
    openingBalance: 200000,
    reserves: [{ occurrenceId, amount: 200000 }],
    payments: [
      {
        id: "p",
        occurrenceId,
        amount: 150000,
        date: from,
        fromReserve: 120000,
      },
    ],
  });
  expect(p.actual).toEqual({ balance: 600000, reserved: 80000, free: 520000 });
  expect(p.plans[0].pending).toBe(70000);
  expect(p.totals.free).toBe(2100000);
});
it("keeps the horizon independent of the visible end", () => {
  const short = project({ ...scenario, to: "2027-02-05" });
  const full = project(scenario);
  expect(short.rows.map((r) => r.proposed)).toEqual(
    full.rows.slice(0, 5).map((r) => r.proposed),
  );
  expect(
    short.plans.find((p) => p.id === "rent@2027-03-01")?.suggestions,
  ).toHaveLength(4);
});
it("separates paid, current and future cycles", () => {
  const bills = project(scenario).plans.filter(
    (p) => p.definitionId === "rent",
  );
  expect(bills.map((b) => b.coverage)).toEqual(["paid", "open", "open"]);
  expect(
    new Set(bills.flatMap((b) => b.suggestions.map((c) => c.incomeId))).size,
  ).toBe(8);
});
it("is deterministic and does not mutate inputs", () => {
  const copy = structuredClone(scenario);
  const first = project(copy);
  expect(copy).toEqual(scenario);
  expect(project(copy)).toEqual(first);
});
it("reconciles eight Fridays and leaves flexible water debt out", () => {
  const p = project(scenario);
  expect(p.rows.map((r) => r.required)).toEqual([
    176000,
    176000,
    ...Array(6).fill(161750),
  ]);
  expect(p.rows.map((r) => r.free)).toEqual([
    374000,
    374000,
    ...Array(6).fill(388250),
  ]);
  expect(p.byObligation.map((b) => b.total)).toEqual([
    600000, 142500, 100000, 80000, 0,
  ]);
  expect(p.totals).toMatchObject({
    income: 4400000,
    expenses: 400000,
    committed: 1322500,
    free: 3077500,
    distributionShortfall: 0,
    horizonShortfall: 0,
  });
  expect(p.actual).toEqual({ balance: 550000, reserved: 0, free: 550000 });
  expect(p.rows.at(-1)?.accumulated).toBe(p.totals.free);
  for (const plan of p.plans.filter((p) => p.target)) {
    expect(plan.suggestions.reduce((a, c) => a + c.amount, 0)).toBe(
      plan.pending,
    );
  }
});
it("reports a deadline gap even when later money eliminates the aggregate deficit", () => {
  const p = simulate({
    changes: [
      { incomeId: "salary", status: "received", date: from, amount: 10000 },
    ],
    obligations: [
      { ...rent, schedule: { unit: "once", anchor: "2027-01-09" } },
    ],
  });
  expect(p.deadlineGaps).toEqual([{ date: "2027-01-09", amount: 290000 }]);
  expect(p.totals.horizonShortfall).toBe(0);
});
it("rejects reserves promised twice against one opening balance", () => {
  expect(() =>
    simulate({
      openingBalance: 100000,
      obligations: [rent, { ...rent, id: "second" }],
      reserves: [occurrenceId, "second@2027-02-01"].map((id) => ({
        occurrenceId: id,
        amount: 100000,
      })),
    }),
  ).toThrow();
});
it("rejects a payment consuming a later confirmed deposit", () => {
  expect(() =>
    simulate({
      confirmed: [{ incomeId, occurrenceId, amount: 3000 }],
      payments: [
        {
          id: "x",
          date: "2027-01-02",
          occurrenceId,
          amount: 3000,
          fromReserve: 3000,
        },
      ],
    }),
  ).toThrow();
});
it("keeps future expenses outside a short visible range", () => {
  const p = simulate({
    to: from,
    incomes: [],
    changes: [],
    expenses: [
      {
        id: "tax",
        name: "Tax",
        amount: 3000,
        schedule: { unit: "once", anchor: "2027-01-09" },
      },
    ],
  });
  expect(p.totals.committed).toBe(0);
  expect(p.projection.mandatory).toBe(303000);
});
it("does not suggest twice for the same provisional week with two sources", () => {
  const p = simulate({
    incomes: [salary, extra],
    changes: [
      ...input.changes!,
      { incomeId: "bonus", date: from, status: "received" },
    ],
    obligations: [scenario.obligations[2]],
  });
  expect(p.rows.slice(0, 2).map((r) => r.suggested)).toEqual([12500, 0]);
});
it("lists both ends of a window and reconciles visible and projected expense rows", () => {
  const p = project(scenario);
  expect(
    p.timeline.some((t) => t.type === "deadline" && t.date === "2027-01-21"),
  ).toBe(true);
  expect(p.projection.rows.at(-1)?.expense).toBe(50000);
  expect(
    p.obligationsByDate["2027-01-17"][0].suggestions.map((s) => s.amount),
  ).toEqual([28500, 28500]);
});
it("keeps a funded estimate undated without promising a deadline", () => {
  const plan = simulate({
    obligations: [scenario.obligations[2]],
    openingBalance: 100000,
    reserves: [{ occurrenceId: "power@undated", amount: 100000 }],
  }).plans[0];
  expect(plan.forecast).toBe("undated");
  expect(plan.suggestions).toHaveLength(0);
});
it("rejects an override outside the defined recurrence", () => {
  expect(() =>
    simulate({
      changes: [{ incomeId: "salary", date: "2027-01-10", status: "received" }],
    }),
  ).toThrow();
});
