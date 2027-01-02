import type { Contribution, ProjectionInput } from "../models";
import { scenario } from "./chihuahua";
import { combined, scenarios } from "./protection";

export const choices: Contribution[] = [
  { occurrenceId: "rent@2027-02-01", amount: 50000 },
  { occurrenceId: "internet@2027-01-17", amount: 40000 },
  { occurrenceId: "power@undated", amount: 10000 },
  { occurrenceId: "gas@2027-01-16", amount: 15000 },
].map((c) => ({ ...c, incomeId: "salary@2027-01-08" }));
export const bonusInput: ProjectionInput = {
  ...scenario,
  incomes: scenarios.extra.input.incomes,
  changes: scenarios.extra.input.changes,
};
export const bonusChoices = choices
  .slice(0, 3)
  .map((c, i) => ({
    ...c,
    incomeId: "bonus@2027-01-08",
    amount: [300000, 57000, 100000][i],
  }));
export const planningScenarios: Record<
  string,
  {
    input: ProjectionInput;
    edits: Contribution[];
    confirm?: boolean;
    authorize?: boolean;
  }
> = {
  "multi-edit": { input: scenario, edits: choices },
  "batch-confirm": { input: scenario, edits: choices, confirm: true },
  "partial-week": {
    input: {
      ...scenario,
      from: "2027-01-09",
      openingBalance: 550000,
      confirmed: choices.slice(0, 1),
    },
    edits: choices.slice(1, 2),
  },
  override: {
    input: scenarios.vacation.input,
    edits: choices.map((c, i) => (i ? c : { ...c, amount: 65000 })),
    confirm: true,
    authorize: true,
  },
  "extra-manual": { input: bonusInput, edits: bonusChoices, confirm: true },
  diagnostics: { input: scenarios.low.input, edits: [] },
};
export const developmentPolicy = combined;
