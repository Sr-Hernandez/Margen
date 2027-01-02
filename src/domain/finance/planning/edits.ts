import type { Contribution } from "../models";
import { cents, unique } from "../calculations/money";

export type Pair = Pick<Contribution, "incomeId" | "occurrenceId">;
export function pairKey(c: Pair) {
  return JSON.stringify([c.incomeId, c.occurrenceId]);
}
export function normalizeEdits(edits: readonly Contribution[]) {
  unique(edits, pairKey);
  return edits
    .map(({ incomeId, occurrenceId, amount }) => ({
      incomeId,
      occurrenceId,
      amount: cents(amount),
    }))
    .sort((a, b) => (pairKey(a) < pairKey(b) ? -1 : 1));
}
export function setContribution(
  edits: readonly Contribution[],
  edit: Contribution,
) {
  return normalizeEdits([
    ...edits.filter((c) => pairKey(c) !== pairKey(edit)),
    edit,
  ]);
}
export function resetContributions(
  edits: readonly Contribution[],
  pair?: Pair,
) {
  return pair
    ? normalizeEdits(edits.filter((c) => pairKey(c) !== pairKey(pair)))
    : [];
}
