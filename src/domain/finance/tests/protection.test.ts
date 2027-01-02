import { it, expect } from "vitest";
import {
  planWithProtection as plan,
  protectedAmount,
  project,
  confirmContribution,
  type ProjectionInput,
  type Protection,
} from "..";
import { scenarios, combined, manual } from "../scenarios/protection";
import { scenario } from "../scenarios/chihuahua";
const fixed = { mode: "FIXED", fixedMinimum: 200000 } as const;
function run(name: string) {
  const { input, policy, edit } = scenarios[name];
  return plan(input, policy, edit);
}
const four = scenarios.manual.input;
it("A preserves the old projection without configuration and with disabled protection", () => {
  const old = project(scenario);
  const plain = plan(scenario);
  expect(plain).toEqual(run("default"));
  expect(plain.original).toEqual(old);
  expect(plain.rows.map((r) => r.required)).toEqual(
    old.rows.map((r) => r.required),
  );
  expect(plain.totals).toEqual({
    income: 4400000,
    originalCommitted: 1322500,
    committed: 1322500,
    free: 3077500,
    redistributed: 0,
  });
});
it("B leaves an already feasible plan unchanged", () => {
  const p = run("protected");
  expect(p.weeks[0]).toMatchObject({
    requested: 220000,
    achievable: 220000,
    capacity: 280000,
    committed: 176000,
    free: 374000,
  });
  expect(p.totals.redistributed).toBe(0);
  expect(p.rows.every((r) => r.difference === 0)).toBe(true);
});
it("C reschedules the excess without sacrificing dated goals", () => {
  const p = run("vacation");
  expect(p.rows[0]).toMatchObject({
    original: 176000,
    required: 150000,
    free: 200000,
    capacity: 100000,
  });
  expect(p.totals.redistributed).toBe(26000);
  expect(p.plans.filter((b) => b.target).every((b) => !b.missing)).toBe(true);
  expect(p.events).toContainEqual(
    expect.objectContaining({
      type: "CONTRIBUTION_RESCHEDULED",
      reason: "PROTECTED_MINIMUM",
      difference: -26000,
    }),
  );
});
it("D reports unmet protection separately from dated obligations", () => {
  const p = run("low");
  expect(p.rows[0]).toMatchObject({ free: 100000, capacity: 0, suggested: 0 });
  expect(p.weeks[0]).toMatchObject({ shortfall: 100000, achievable: 100000 });
  expect(p.diagnostics.shortfall).toBe(0);
  expect(p.plans.find((g) => g.obligationId === "power")?.missing).toBe(12500);
});
it("E anticipates a constrained future Friday", () => {
  const p = run("anticipation");
  expect(p.weeks[2]).toMatchObject({ shortfall: 50000, capacity: 0 });
  expect(p.events.some((e) => e.type === "CONTRIBUTION_ANTICIPATED")).toBe(
    true,
  );
  expect(p.plans[0].funded).toBe(300000);
});
it.each([
  ["insufficient", 150000, 0],
  ["unavoidable", 300000, 100000],
] as const)(
  "F/G distinguishes safety and cash deficits in %s",
  (name, shortfall, withoutProtection) => {
    const p = run(name);
    expect(p.diagnostics).toMatchObject({
      shortfall,
      withoutProtection,
      canResolveByReducingProtection: !withoutProtection,
    });
    expect(p.plans[0]).toMatchObject({
      forecast: "insufficient",
      missing: shortfall,
      deadline: "2027-02-01",
    });
    expect(p.rows[0].free).toBe(200000);
  },
);
it.each([
  [45000, 85000],
  [120000, 60000],
  [40000, 86667],
  [0, 100000],
])("H simulates %i without changing confirmed history", (amount, next) => {
  const p = plan(four, fixed, { ...manual, amount });
  expect(p.rows[0]).toMatchObject({
    confirmed: 0,
    manual: amount,
    suggested: 0,
  });
  expect(p.rows[1].suggested).toBe(next);
  expect(p.totals.committed).toBe(300000);
  expect(p.original.actual.reserved).toBe(0);
  expect(p.events.some((e) => e.type === "MANUAL_OVERRIDE")).toBe(true);
});
it("I never incorporates opening cash into the graph", () => {
  const p = run("surplus");
  expect(p.rows[0].capacity).toBe(150000);
  expect(p.original.previousFree).toBe(120000);
  expect(p.totals.free).toBe(1820000);
});
it("J isolates extraordinary income unless specifically earmarked", () => {
  const p = run("extra");
  expect(p.original.actual.free).toBe(2500000);
  expect(p.rows.map((r) => r.suggested)).toEqual([
    75000, 0, 75000, 75000, 75000,
  ]);
  expect(p.events.some((e) => e.type === "EXTRAORDINARY_INCOME_EXCLUDED")).toBe(
    true,
  );
  const edit = { ...manual, incomeId: "bonus@2027-01-08", amount: 100000 };
  const preview = plan(scenarios.extra.input, fixed, edit);
  expect(preview.rows[1].manual).toBe(100000);
  expect(preview.rows[0].suggested).toBe(50000);
});
it("K resolves overlapping obligations with no remaining slack", () => {
  const p = run("competition");
  expect(p.rows.map((r) => r.required)).toEqual([100000, 100000, 100000]);
  expect(p.diagnostics.shortfall).toBe(0);
});
it("uses a window only when necessary and reports exact missing cents", () => {
  const p = run("window");
  expect(p.plans[0]).toMatchObject({
    forecast: "window",
    late: 57000,
    missing: 0,
  });
  expect(p.events.some((e) => e.type === "DEADLINE_WINDOW_USED")).toBe(true);
  const q = plan(scenarios.window.input, {
    mode: "FIXED",
    fixedMinimum: 500000,
  });
  expect(q.plans[0]).toMatchObject({
    late: 50000,
    missing: 7000,
    forecast: "insufficient",
  });
  expect(q.diagnostics.dateGap).toBe(0);
});
it("prioritizes target coverage over preserving the initial distribution", () => {
  const base = scenarios.window.input;
  const p = plan(
    { ...base, incomes: four.incomes, changes: four.changes },
    fixed,
  );
  expect(p.plans[0].late).toBe(0);
});
it("reports a timing gap rather than an aggregate resource gap", () => {
  const p = plan(
    {
      ...four,
      obligations: [
        {
          ...four.obligations[0],
          amount: 600000,
          schedule: { unit: "once", anchor: "2027-01-09" },
        },
      ],
    },
    fixed,
  );
  expect(p.diagnostics).toMatchObject({
    shortfall: 250000,
    withoutProtection: 50000,
    incomeGap: 0,
    dateGap: 50000,
  });
});
it("requires authorization per operation and forbids impossible spending", () => {
  const input = scenarios.insufficient.input;
  const edit = { ...manual, amount: 220000 };
  const p = plan(input, fixed, edit);
  expect(p.preview).toMatchObject({
    protectionImpact: 120000,
    requiresAuthorization: true,
    canConfirm: false,
  });
  expect(() => confirmContribution(input, fixed, edit)).toThrow();
  const next = confirmContribution(input, fixed, edit, true);
  expect(plan(next, fixed).rows[0].confirmed).toBe(220000);
  expect(input.confirmed).toBeUndefined();
  expect(() => confirmContribution(next, fixed, edit, true)).toThrow();
  expect(() =>
    confirmContribution(
      scenarios.unavoidable.input,
      fixed,
      { ...edit, amount: 300001 },
      true,
    ),
  ).toThrow();
  expect(() =>
    confirmContribution(
      four,
      fixed,
      { ...edit, incomeId: "salary@2027-01-15" },
      true,
    ),
  ).toThrow();
});
it("uses ceiling and safe integer arithmetic for percentages", () => {
  const percent = (basisPoints: number): Protection => ({
    mode: "PERCENTAGE",
    basisPoints,
  });
  expect(protectedAmount(101, percent(3000))).toBe(31);
  expect(protectedAmount(Number.MAX_SAFE_INTEGER, percent(10000))).toBe(
    Number.MAX_SAFE_INTEGER,
  );
  expect(protectedAmount(350000, combined)).toBe(200000);
  expect(protectedAmount(550000, combined)).toBe(220000);
  for (const n of [-1, 1.1, 10001, NaN])
    expect(() => protectedAmount(500, percent(n))).toThrow();
});
it("shares one minimum across ordinary receipts in a week", () => {
  const p = plan(
    {
      ...four,
      incomes: [
        {
          ...four.incomes[0],
          schedule: {
            unit: "explicit",
            anchor: four.from,
            events: ["2027-01-09"],
          },
          amount: 250000,
        },
      ],
      changes: [{ date: four.from, incomeId: "salary", status: "received" }],
    },
    fixed,
  );
  expect(p.weeks).toHaveLength(1);
  expect(p.weeks[0]).toMatchObject({
    income: 500000,
    capacity: 300000,
    free: 200000,
  });
  expect(p.diagnostics.shortfall).toBe(0);
});
it("keeps confirmed payments, existing reserves and manual cash separate", () => {
  const p = plan(
    {
      ...four,
      openingBalance: 50000,
      reserves: [{ occurrenceId: manual.occurrenceId, amount: 50000 }],
      confirmed: [manual],
      payments: [
        {
          id: "paid",
          date: four.from,
          amount: 70000,
          fromReserve: 50000,
          occurrenceId: manual.occurrenceId,
        },
      ],
    },
    fixed,
  );
  expect(p.rows[0]).toMatchObject({
    confirmed: 45000,
    suggested: 0,
    executed: 20000,
    capacity: 285000,
  });
  expect(p.totals.free).toBe(1950000);
  expect(p.totals.committed).toBe(250000);
  expect(p.original.actual.reserved).toBe(45000);
});
it("keeps the visible prefix consistent", () => {
  const input = scenarios.vacation.input;
  const short = plan({ ...input, to: "2027-02-05" }, combined);
  const full = plan(input, combined);
  expect(short.rows).toEqual(full.rows.slice(0, 5));
});
it("does not mutate inputs and is deterministic", () => {
  const input = structuredClone(scenarios.vacation.input);
  expect(plan(input, combined)).toEqual(plan(input, combined));
  expect(input).toEqual(scenarios.vacation.input);
});

// Independent exhaustive assignment of individual cents for small bipartite instances.
function optimum(
  supply: number[],
  jobs: { lo: number; hi: number; amount: number }[],
) {
  const units = jobs.flatMap((job) =>
    Array.from({ length: job.amount }, () => job),
  );
  function search(i: number): number {
    if (i === units.length) return 0;
    let best = search(i + 1);
    for (let j = units[i].lo; j <= units[i].hi; j++) {
      if (!supply[j]) continue;
      supply[j]--;
      best = Math.max(best, 1 + search(i + 1));
      supply[j]++;
    }
    return best;
  }
  return search(0);
}
it("matches exhaustive maximum coverage on 160 seeded networks", () => {
  let seed = 20270108;
  const rand = (n: number) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * n);
  };
  const dates = ["2027-01-08", "2027-01-15", "2027-01-22"];
  const ends = ["2027-01-09", "2027-01-16", "2027-01-23"];
  for (let i = 0; i < 160; i++) {
    const supply = dates.map(() => rand(4));
    const jobs = dates.map(() => {
      const lo = rand(3);
      return { lo, hi: lo + rand(3 - lo), amount: 1 + rand(2) };
    });
    const input: ProjectionInput = {
      ...four,
      changes: dates.map((date, j) => ({
        date,
        incomeId: "salary",
        status: j ? "expected" : "received",
        amount: supply[j] + 1,
      })),
      incomes: [
        {
          ...four.incomes[0],
          schedule: { unit: "week", anchor: dates[0], end: dates[2] },
        },
      ],
      obligations: jobs.map((job, j) => ({
        id: String(j),
        name: "Job",
        amount: job.amount,
        fundingFrom: dates[job.lo],
        schedule: { unit: "once", anchor: ends[job.hi] },
      })),
    };
    const p = plan(input, { mode: "FIXED", fixedMinimum: 1 });
    const expected = optimum(supply, jobs);
    expect(p.totals.committed).toBe(expected);
    expect(p.diagnostics.shortfall).toBe(
      jobs.reduce((n, g) => n + g.amount, 0) - expected,
    );
    for (const [j, r] of p.rows.entries()) {
      expect(r.free).toBeGreaterThanOrEqual(1);
      expect(r.suggested).toBeLessThanOrEqual(supply[j]);
      for (const a of r.proposed) {
        expect(Number.isSafeInteger(a.amount) && a.amount > 0).toBe(true);
        const job = jobs[Number(a.occurrenceId.split("@")[0])];
        expect(j >= job.lo && j <= job.hi).toBe(true);
      }
    }
    expect(
      p.plans.every(
        (b) => b.missing >= 0 && b.funded + b.missing === b.pending,
      ),
    ).toBe(true);
  }
});
it("keeps a manual exception limited to its exact operation", () => {
  const input = scenarios.insufficient.input;
  const edit = { ...manual, amount: 180000 };
  const next = confirmContribution(input, fixed, edit, true);
  const p = plan(next, fixed);
  expect(p.weeks[0].requested).toBe(200000);
  expect(p.weeks[0].shortfall).toBe(80000);
  expect(p.diagnostics.causes).toContain("CONFIRMED_CONTRIBUTION");
  expect(p.rows[0].suggested).toBe(0);
  expect(p.original.actual.reserved).toBe(180000);
});
it("never funds an overdue goal with future cash", () => {
  const p = plan(
    {
      ...four,
      obligations: [
        {
          ...four.obligations[0],
          schedule: { unit: "once", anchor: "2027-01-07" },
        },
      ],
    },
    fixed,
  );
  expect(p.plans[0]).toMatchObject({ funded: 0, missing: 300000 });
  expect(p.diagnostics.dateGap).toBe(300000);
});
it("distinguishes mandatory expense deficits from protection shortfalls", () => {
  const p = plan(
    {
      ...scenarios.insufficient.input,
      obligations: [],
      expenses: [
        {
          id: "e",
          name: "Gas",
          amount: 350000,
          schedule: { unit: "once", anchor: four.from },
        },
      ],
    },
    fixed,
  );
  expect(p.diagnostics).toMatchObject({
    expenseShortfall: 50000,
    protectionShortfall: 200000,
    additionalRequired: 50000,
  });
});
it("moves only the missing share into a window and leaves later cash untouched", () => {
  const input = scenarios.window.input;
  const p = plan(
    {
      ...input,
      incomes: [
        {
          ...four.incomes[0],
          amount: 230000,
          schedule: { unit: "week", anchor: "2027-01-13" },
        },
      ],
    },
    fixed,
  );
  expect(p.rows.map((r) => r.required)).toEqual([30000, 27000, 0]);
  expect(p.plans[0].forecast).toBe("window");
});
it("reassigns a preferred receipt to satisfy a later narrow funding interval", () => {
  const input = scenarios.competition.input;
  const p = plan(
    {
      ...input,
      obligations: [
        {
          id: "a",
          name: "First",
          amount: 100000,
          schedule: { unit: "once", anchor: "2027-01-16" },
        },
        {
          id: "b",
          name: "Second",
          amount: 200000,
          fundingFrom: "2027-01-15",
          schedule: { unit: "once", anchor: "2027-01-23" },
        },
      ],
    },
    fixed,
  );
  expect(p.plans[0].proposed).toEqual([
    expect.objectContaining({ amount: 100000, incomeId: manual.incomeId }),
  ]);
  expect(p.diagnostics.shortfall).toBe(0);
});
it("reports a mandatory expense before the first receipt once", () => {
  const p = plan(
    {
      ...four,
      from: "2027-01-07",
      changes: [],
      obligations: [],
      expenses: [
        {
          id: "e",
          name: "Gas",
          amount: 10000,
          schedule: { unit: "once", anchor: "2027-01-07" },
        },
      ],
    },
    fixed,
  );
  expect(p.diagnostics.expenseShortfall).toBe(10000);
  expect(p.totals.committed).toBe(10000);
});
it("keeps manual undated savings outside automatic funding", () => {
  const p = run("protected");
  expect(p.plans.find((b) => b.obligationId === "water")).toMatchObject({
    funded: 0,
    missing: 300000,
    forecast: "undated",
  });
  expect(p.diagnostics.shortfall).toBe(0);
});
