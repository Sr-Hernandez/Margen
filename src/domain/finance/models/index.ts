/** Civil dates in YYYY-MM-DD. All monetary fields are integer MXN cents. */
export type Day = string;
export type Schedule = {
  anchor: Day;
  start?: Day;
  end?: Day;
} & (
  | { unit: "once" }
  | { unit: "explicit"; events: readonly Day[] }
  | { unit: "week" | "month" | "year"; every?: number }
);
export interface Definition {
  id: string;
  name: string;
  amount: number;
  active?: boolean;
}
export interface Income extends Definition {
  schedule: Schedule;
  extraordinary?: boolean;
}
export interface IncomeChange {
  incomeId: string;
  date: Day;
  amount?: number;
  status: "received" | "expected" | "skipped";
  includedInBalance?: boolean;
  receivedOn?: Day;
}
export interface Receipt extends IncomeChange {
  id: string;
  name: string;
  amount: number;
  extraordinary: boolean;
}
export type Obligation = Definition & {
  estimated?: boolean;
  fundingFrom?: Day;
} & (
    | {
        schedule: Schedule;
        /** Day of month for a monthly payment window, or fixed days after target. */
        window?: { endDay: number } | { days: number };
      }
    | {
        schedule: null;
        intervalMonths?: number;
        weeklyAmount?: number;
        resolvedDate?: Day;
      }
  );
export interface Expense extends Definition {
  schedule: Schedule;
}
export interface Occurrence {
  id: string;
  definitionId: string;
  name: string;
  amount: number;
  estimated: boolean;
  target: Day | null;
  deadline: Day | null;
  previous: Day | null;
  fundingFrom?: Day;
  weeklyAmount: number;
}
export interface Reserve {
  occurrenceId: string;
  amount: number;
}
export interface Payment extends Reserve {
  id: string;
  date: Day;
  fromReserve?: number;
}
export interface Contribution extends Reserve {
  incomeId: string;
}
export interface ProjectionInput {
  closedThrough?: Day;
  from: Day;
  to: Day;
  openingBalance: number;
  incomes: readonly Income[];
  changes?: readonly IncomeChange[];
  obligations: readonly Obligation[];
  reserves?: readonly Reserve[];
  payments?: readonly Payment[];
  confirmed?: readonly (Contribution & { operationId?: string })[];
  expenses?: readonly Expense[];
  allowExpectedOnTarget?: boolean;
}
export interface Suggestion extends Contribution {
  provisional: boolean;
}
export type Warning =
  | "overdue"
  | "partial"
  | "unknown-date"
  | "no-income"
  | "depends-on-forecast"
  | "window-income"
  | "income-shortfall"
  | "unassigned-expense"
  | "horizon-shortfall"
  | "excess"
  | "deadline-shortfall";
export interface Plan extends Occurrence {
  paid: number;
  reserved: number;
  pending: number;
  excess: number;
  confirmed: Contribution[];
  suggestions: Suggestion[];
  windowIncomeIds: string[];
  coverage: "paid" | "covered" | "partial" | "open";
  forecast: "covered" | "projected" | "insufficient" | "uncertain" | "undated";
  warnings: Warning[];
}
