import type { ProjectionInput, Contribution } from "../models";
import type { Protection } from "../protection/types";
import { scenario } from "./chihuahua";
export const combined = {
  mode: "COMBINED",
  fixedMinimum: 200000,
  basisPoints: 4000,
} as const;
const fixed = { mode: "FIXED", fixedMinimum: 200000 } as const;
const from = scenario.from;
const rent = {
  id: "rent",
  name: "Renta",
  amount: 300000,
  schedule: { unit: "once", anchor: "2027-02-01" },
} as const;
const salary = scenario.incomes[0];
const reduced = (amount: number): ProjectionInput => ({
  ...scenario,
  changes: [{ date: from, incomeId: "salary", status: "received", amount }],
});
const four: ProjectionInput = {
  ...reduced(550000),
  to: "2027-01-31",
  obligations: [rent],
  expenses: [],
  payments: [],
};
const single = (amount: number): ProjectionInput => ({
  ...four,
  changes: reduced(300000).changes,
  incomes: [{ ...salary, schedule: { unit: "week", anchor: from, end: from } }],
  obligations: [{ ...rent, amount }],
});
export const manual = {
  incomeId: "salary@" + from,
  occurrenceId: "rent@2027-02-01",
  amount: 45000,
};
const bonus = {
  id: "bonus",
  name: "Bono",
  amount: 1950000,
  schedule: { unit: "once", anchor: from },
} as const;
const competition: ProjectionInput = {
  ...four,
  changes: reduced(300000).changes,
  incomes: [
    {
      ...salary,
      amount: 300000,
      schedule: { ...salary.schedule, end: "2027-01-22" },
    },
  ],
  obligations: [
    {
      id: "flex",
      name: "Flexible",
      amount: 100000,
      schedule: { unit: "once", anchor: "2027-01-16" },
    },
    {
      id: "early",
      name: "Primero",
      amount: 100000,
      schedule: { unit: "once", anchor: "2027-01-09" },
    },
    {
      id: "other",
      name: "Otro",
      amount: 100000,
      fundingFrom: "2027-01-15",
      schedule: { unit: "once", anchor: "2027-01-23" },
    },
  ],
};
export const scenarios: Record<
  string,
  { input: ProjectionInput; policy: Protection; edit?: Contribution }
> = {
  default: { input: scenario, policy: { mode: "DISABLED" } },
  protected: { input: scenario, policy: combined },
  vacation: { input: reduced(350000), policy: combined },
  low: { input: reduced(150000), policy: combined },
  anticipation: {
    input: {
      ...four,
      from: "2027-01-07",
      changes: [
        {
          incomeId: "salary",
          date: "2027-01-22",
          amount: 150000,
          status: "expected",
        },
      ],
    },
    policy: fixed,
  },
  insufficient: { input: single(250000), policy: fixed },
  unavoidable: { input: single(400000), policy: fixed },
  manual: { input: four, policy: fixed, edit: manual },
  surplus: {
    input: {
      ...four,
      openingBalance: 120000,
      changes: reduced(350000).changes,
    },
    policy: fixed,
  },
  extra: {
    input: {
      ...four,
      incomes: [salary, bonus],
      changes: [
        ...four.changes!,
        { date: from, incomeId: "bonus", status: "received" },
      ],
    },
    policy: fixed,
  },
  competition: { input: competition, policy: fixed },
  window: {
    input: {
      ...four,
      obligations: [
        {
          id: "net",
          name: "Internet",
          amount: 57000,
          schedule: { unit: "once", anchor: "2027-01-17" },
          window: { endDay: 21 },
        },
      ],
      incomes: [
        { ...salary, schedule: { unit: "week", anchor: "2027-01-20" } },
      ],
      changes: [],
    },
    policy: fixed,
  },
};
