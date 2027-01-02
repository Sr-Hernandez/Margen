import { it, expect } from "vitest";
import {
  previewContributions as preview,
  prepareBatch,
  authorizeException,
  confirmContributions as confirm,
  weekPlan,
  incomeDistribution,
  resetContributions,
  setContribution,
  project,
  type ProjectionInput,
  type Protection,
} from "..";
import { scenario } from "../scenarios/chihuahua";
import { combined, scenarios } from "../scenarios/protection";
import {
  bonusInput,
  bonusChoices,
  choices,
  planningScenarios,
} from "../scenarios/planning";
import { capacity } from "../protection/capacity";
import { allocate } from "../protection/allocate";

const day = scenario.from;
const id = choices[0].incomeId;
const trial = () => preview(scenario, combined, choices);
const batch = () => prepareBatch(trial(), "first");
const current = (p: ReturnType<typeof preview>) => incomeDistribution(p, id);
const disable: Protection = { mode: "DISABLED" };

it("splits four edits, expenses and free cash", () => {
  const p = trial();
  expect(current(p)).toMatchObject({
    manual: 115000,
    expense: 50000,
    required: 165000,
    free: 385000,
    confirmed: 0,
    suggested: 0,
  });
  expect(p.summary.actual).toEqual({
    balance: 550000,
    reserved: 0,
    free: 550000,
  });
  expect(p.differences.filter((c) => c.manual)).toHaveLength(4);
  expect(
    p.differences.find(
      (c) => c.occurrenceId === choices[0].occurrenceId && c.incomeId === id,
    ),
  ).toMatchObject({ delta: -25000 });
  expect(
    p.report.plans.filter((g) => g.deadline).every((g) => g.missing === 0),
  ).toBe(true);
});
it("canonicalizes decisions in any input order", () => {
  expect(preview(scenario, combined, [...choices].reverse())).toEqual(trial());
});
it("updates one slider and restores one or all suggestions", () => {
  const edited = setContribution(choices, { ...choices[0], amount: 0 });
  expect(edited).toHaveLength(4);
  const zero = preview(scenario, combined, edited);
  expect(current(zero).manual).toBe(65000);
  expect(current(zero).proposed).toHaveLength(0);
  const one = preview(
    scenario,
    combined,
    resetContributions(edited, choices[0]),
  );
  expect(current(one).suggested).toBe(75000);
  expect(current(one).manual).toBe(65000);
  expect(preview(scenario, combined, resetContributions(edited))).toEqual(
    preview(scenario, combined),
  );
});
it("applies the whole batch while preserving total cash and planned expenses", () => {
  const p = confirm(scenario, combined, batch());
  expect(p.state.confirmed).toHaveLength(4);
  expect(p.preview.summary.actual).toEqual({
    balance: 550000,
    reserved: 115000,
    free: 435000,
  });
  expect(current(p.preview)).toMatchObject({
    confirmed: 115000,
    expense: 50000,
    free: 385000,
    suggested: 0,
  });
  expect(p.state.payments).toEqual(scenario.payments);
  expect(p.preview.report.totals.free).toBe(trial().report.totals.free);
  expect(project(p.state).actual.reserved).toBe(115000);
  expect(
    p.preview.report.plans.find((g) => g.id === choices[0].occurrenceId)
      ?.pending,
  ).toBe(250000);
  expect(weekPlan(p.preview, day).state).toBe("CONFIRMED");
});
it("preserves a confirmed zero as a processed pair", () => {
  const choice = { ...choices[0], amount: 0 };
  const p = confirm(
    scenario,
    combined,
    prepareBatch(preview(scenario, combined, [choice]), "zero"),
  );
  expect(
    current(p.preview).proposed.some(
      (c) => c.occurrenceId === choice.occurrenceId,
    ),
  ).toBe(false);
  expect(p.state.confirmed?.[0].amount).toBe(0);
});
it.each([
  { amount: -1 },
  { amount: 1.1 },
  { amount: Number.MAX_SAFE_INTEGER + 1 },
  { amount: 300001 },
  { occurrenceId: "unknown" },
  { incomeId: "unknown" },
  { incomeId: "salary@2027-01-15" },
])("rejects the whole batch for %j", (invalid) => {
  const input = structuredClone(scenario);
  const bad = batch();
  bad.edits = [...choices.slice(1), { ...choices[0], ...invalid }];
  expect(() => confirm(input, combined, bad)).toThrow();
  expect(input).toEqual(scenario);
});
it("rejects duplicates, cumulative overfunding and excess cash", () => {
  expect(() => preview(scenario, combined, [...choices, choices[0]])).toThrow();
  expect(() =>
    preview(bonusInput, combined, [choices[0], bonusChoices[0]]),
  ).toThrow();
  expect(() => preview(scenarios.low.input, combined, choices)).toThrow();
});
it("pins multiple receipts for one goal independently", () => {
  const second = {
    ...choices[0],
    incomeId: "salary@2027-01-15",
    amount: 60000,
  };
  const p = preview(scenario, combined, [second, choices[0]]);
  expect(
    p.report.plans
      .find((g) => g.id === second.occurrenceId)
      ?.proposed.map((c) => c.amount),
  ).toEqual([95000, 95000]);
  expect(
    p.report.events
      .filter((e) => e.type === "MANUAL_OVERRIDE")
      .map((e) => e.adjustedAmount),
  ).toEqual([50000, 60000]);
});
it("replays after a JSON round trip and detects a conflicting operation id", () => {
  const result = confirm(scenario, combined, batch());
  const recovered = JSON.parse(JSON.stringify(result.state));
  const replay = confirm(recovered, combined, batch());
  expect(replay.replayed).toBe(true);
  expect(replay.state).toEqual(result.state);
  expect(replay.preview).toEqual(result.preview);
  expect(() =>
    confirm(recovered, combined, { ...batch(), edits: choices.slice(0, 1) }),
  ).toThrow(/conflict/);
  expect(() =>
    confirm(recovered, combined, { ...batch(), id: "next" }),
  ).toThrow(/Stale/);
});
it("rejects stale state or policy even when the selected amounts still fit", () => {
  expect(() =>
    confirm({ ...scenario, openingBalance: 100 }, combined, batch()),
  ).toThrow(/Stale/);
  expect(() => confirm(scenario, disable, batch())).toThrow(/Stale/);
});
it("binds the exception to the entire operation", () => {
  const { input, edits } = planningScenarios.override;
  const p = preview(input, combined, edits);
  expect(p.protectionImpact).toBe(30000);
  expect(current(p).free).toBe(170000);
  const command = prepareBatch(p, "exception");
  expect(() => confirm(input, combined, command)).toThrow(/exception/);
  const authorized = authorizeException(command);
  expect(() =>
    confirm(input, combined, { ...authorized, id: "new" }),
  ).toThrow();
  expect(() =>
    confirm(input, combined, {
      ...authorized,
      edits: setContribution(edits, { ...edits[0], amount: 66000 }),
    }),
  ).toThrow();
  expect(
    confirm(input, combined, authorized).preview.summary.protectionShortfall,
  ).toBe(30000);
  expect(combined.fixedMinimum).toBe(200000);
});
it("measures the minimum aggregate release only for feasible coverage", () => {
  expect(
    preview(scenarios.insufficient.input, combined).summary
      .minimumProtectionReduction,
  ).toBe(150000);
  expect(
    preview(scenarios.unavoidable.input, combined).summary
      .minimumProtectionReduction,
  ).toBeNull();
});
it.each([combined, disable])(
  "isolates and voluntarily earmarks the bonus under $mode",
  (policy) => {
    const p = preview(bonusInput, policy);
    expect(current(p).proposed).toEqual(
      current(preview(scenario, policy)).proposed,
    );
    expect(p.summary.actual.balance).toBe(2500000);
    const selection = preview(bonusInput, policy, bonusChoices);
    expect(incomeDistribution(selection, bonusChoices[0].incomeId).free).toBe(
      1493000,
    );
    const next = confirm(bonusInput, policy, prepareBatch(selection, "bonus"));
    expect(next.preview.summary.actual.reserved).toBe(457000);
    expect(current(next.preview).proposed.map((c) => c.amount)).toEqual([
      10000,
    ]);
  },
);
it("does not use a pending bonus", () => {
  const p = preview({ ...bonusInput, changes: scenario.changes });
  expect(p.summary.actual.balance).toBe(550000);
  expect(current(p).proposed).toEqual(current(preview(scenario)).proposed);
});
it("derives weekly states for pending, skipped, upcoming, ready and closed weeks", () => {
  const p = preview(scenario, combined);
  expect(weekPlan(p, day).state).toBe("READY_TO_PLAN");
  expect(weekPlan(p, "2027-01-15").state).toBe("UPCOMING");
  expect(weekPlan(p, "2027-01-01").state).toBe("CLOSED");
  expect(weekPlan(preview({ ...scenario, changes: [] }), day).state).toBe(
    "INCOME_PENDING",
  );
  const skipped = preview({
    ...scenario,
    changes: [{ date: day, incomeId: "salary", status: "skipped" }],
  });
  expect(weekPlan(skipped, day).receipts[0].status).toBe("skipped");
  const closed = { ...scenario, closedThrough: "2027-01-10" };
  expect(weekPlan(preview(closed), day).state).toBe("CLOSED");
  expect(() => preview(closed, combined, choices)).toThrow();
});
it("reuses a partially processed receipt in the same week without adding it twice", () => {
  const { input } = planningScenarios["partial-week"];
  const p = preview(input, combined);
  expect(weekPlan(p, input.from).state).toBe("PARTIALLY_CONFIRMED");
  expect(p.summary.actual).toEqual({
    balance: 550000,
    reserved: 50000,
    free: 500000,
  });
  expect(current(p).expense).toBe(50000);
  const next = confirm(
    input,
    combined,
    prepareBatch(preview(input, combined, choices.slice(1)), "finish"),
  );
  expect(next.preview.summary.actual.reserved).toBe(115000);
  expect(weekPlan(next.preview, input.from).state).toBe("CONFIRMED");
});
it("retains the scheduled identity of a late, smaller payment", () => {
  const input: ProjectionInput = {
    ...scenario,
    from: "2027-01-11",
    changes: [
      {
        date: day,
        receivedOn: "2027-01-11",
        incomeId: "salary",
        status: "received",
        amount: 350000,
      },
    ],
  };
  const p = preview(input, combined);
  expect(current(p).income).toMatchObject({ date: input.from, amount: 350000 });
  expect(weekPlan(p, input.from).rows).toHaveLength(2);
  expect(p.summary.actual.balance).toBe(350000);
});
it("separates low-income diagnostics", () => {
  const p = preview(scenarios.low.input, combined);
  expect(p.summary).toMatchObject({
    datedShortfall: 0,
    provisionalGap: 12500,
    protectionShortfall: 100000,
    uncoveredExpenses: 0,
    flexibleDebt: 300000,
    hasWarnings: true,
  });
  expect(p.summary.futureDependent.length).toBeGreaterThan(0);
  expect(p.summary.unknownDeadlines).toContain("power@undated");
  expect(p.summary.risks).not.toContain("DATED_SHORTFALL");
});
it("preserves cents and inputs on repeated calculations", () => {
  const copy = structuredClone(scenario);
  const edits = choices.map((c, i) => ({ ...c, amount: c.amount + i }));
  const p = preview(copy, combined, edits);
  expect(p).toEqual(preview(copy, combined, edits));
  expect(copy).toEqual(scenario);
  for (const row of p.distributions)
    expect(row.income.amount).toBe(
      row.free + row.reserved + row.expense + row.executed,
    );
});
it("matches the original residual solver with and without available preferred paths", () => {
  for (const { input, policy, edit } of Object.values(scenarios)) {
    const base = project(input),
      budget = capacity(base, policy, edit ? [edit] : []);
    expect(allocate(base.plans, budget, input)).toEqual(
      allocate(base.plans, budget, input, false, false),
    );
  }
});
it("does not let the bonus silently resolve a dated coverage gap", () => {
  const input = {
    ...bonusInput,
    incomes: bonusInput.incomes.slice(1),
    changes: bonusInput.changes!.slice(1),
  };
  const p = preview(input);
  expect(p.summary.actual.free).toBe(1950000);
  expect(p.summary.datedShortfall).toBeGreaterThan(0);
  expect(p.report.original.totals.horizonShortfall).toBeGreaterThan(0);
  expect(p.distributions[0].proposed).toHaveLength(0);
});
it("detects reserve excess and keeps it out of free cash", () => {
  const p = preview(
    {
      ...scenario,
      openingBalance: 320000,
      reserves: [{ occurrenceId: choices[0].occurrenceId, amount: 320000 }],
    },
    combined,
  );
  expect(p.summary.excesses).toEqual([
    { occurrenceId: choices[0].occurrenceId, amount: 20000 },
  ]);
  expect(p.summary.actual.free).toBe(550000);
});
it("preserves the weekly cap after a late receipt crosses into a new week", () => {
  const input: ProjectionInput = {
    ...scenario,
    from: "2027-01-11",
    changes: [
      {
        date: day,
        receivedOn: "2027-01-11",
        incomeId: "salary",
        status: "received",
      },
    ],
    confirmed: [choices[2]],
  };
  const p = preview(input, combined);
  expect(
    weekPlan(p, input.from)
      .rows.flatMap((r) => r.proposed)
      .filter((c) => c.occurrenceId === choices[2].occurrenceId),
  ).toEqual([]);
});
