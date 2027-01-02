export type * from "./models";
export { distribute, coverage } from "./calculations/money";
export { dates } from "./recurrence/calendar";
export {
  incomesBetween,
  obligationsThrough,
  occurrenceId,
} from "./recurrence/generate";
export { project, type Projection } from "./projections/project";
export type * from "./protection/types";
export { protectedAmount } from "./protection/capacity";
export { planWithProtection, confirmContribution } from "./protection/report";

export type { ProtectedProjection, FundingPlan } from "./protection/report";
export { setContribution, resetContributions } from "./planning/edits";
export {
  previewContributions,
  weekPlan,
  incomeDistribution,
  financialSummary,
  type ContributionPreview,
  type WeekStatus,
} from "./planning/preview";
export {
  prepareBatch,
  authorizeException,
  confirmContributions,
  type ContributionBatch,
} from "./planning/batch";
export { eligible as canAllocate } from "./protection/allocate";
