import type { Contribution, Day } from "../models";

export type Protection =
  | { mode: "DISABLED" }
  | { mode: "FIXED"; fixedMinimum: number }
  | { mode: "PERCENTAGE"; basisPoints: number }
  | { mode: "COMBINED"; fixedMinimum: number; basisPoints: number };

export type Reason =
  | "PROTECTED_MINIMUM"
  | "PROTECTION_SHORTFALL"
  | "INSUFFICIENT_INCOME"
  | "DEADLINE_CONSTRAINT"
  | "CONFIRMED_CONTRIBUTION"
  | "MANUAL_OVERRIDE"
  | "ORIGINAL_DISTRIBUTION"
  | "DEADLINE_WINDOW_USED"
  | "EXTRAORDINARY_INCOME_EXCLUDED"
  | "UNKNOWN_DEADLINE";
export type Code =
  | Reason
  | "CONTRIBUTION_ANTICIPATED"
  | "CONTRIBUTION_RESCHEDULED"
  | "IMPOSSIBLE_COVERAGE";
export interface Explanation {
  type: Code;
  reason: Reason;
  obligationId?: string;
  occurrenceId?: string;
  incomeId?: string;
  deadline?: Day | null;
  originalAmount: number;
  adjustedAmount: number;
  difference: number;
  affectedIncomeDates: Day[];
}
export interface Preview extends Contribution {
  protectionImpact: number;
  requiresAuthorization: boolean;
  received: boolean;
  canConfirm: boolean;
}
