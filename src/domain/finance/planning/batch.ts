import type { ProjectionInput, Contribution } from "../models";
import type { Protection } from "../protection/types";
import {
  previewContributions,
  snapshot,
  type ContributionPreview,
} from "./preview";
import { normalizeEdits } from "./edits";

export interface ContributionBatch {
  id: string;
  expectedVersion: string;
  edits: readonly Contribution[];
  authorization?: string;
}
export function prepareBatch(
  preview: ContributionPreview,
  id: string,
): ContributionBatch {
  return {
    id,
    expectedVersion: preview.version,
    edits: normalizeEdits(preview.edits),
  };
}
function scope(batch: ContributionBatch) {
  return snapshot([
    batch.id,
    batch.expectedVersion,
    normalizeEdits(batch.edits),
  ]);
}
export function authorizeException(
  batch: ContributionBatch,
): ContributionBatch {
  return { ...batch, authorization: scope(batch) };
}

export function confirmContributions(
  input: ProjectionInput,
  policy: Protection,
  batch: ContributionBatch,
) {
  const edits = normalizeEdits(batch.edits);
  if (!batch.id.trim() || !edits.length)
    throw new RangeError("Empty operation");
  const existing = input.confirmed ?? [];
  const previous = existing.filter((c) => c.operationId === batch.id);
  if (previous.length) {
    if (snapshot(normalizeEdits(previous)) !== snapshot(edits))
      throw new RangeError("Operation ID conflict");
    return {
      state: { ...input },
      preview: previewContributions(input, policy),
      replayed: true,
    };
  }
  if (snapshot([input, policy]) !== batch.expectedVersion)
    throw new RangeError("Stale contribution batch");
  const trial = previewContributions(input, policy, edits);
  if (trial.report.previews.some((p) => !p.received))
    throw new RangeError("Income not received");
  if (trial.requiresAuthorization && batch.authorization !== scope(batch))
    throw new RangeError("Protection exception required");
  const state: ProjectionInput = {
    ...input,
    confirmed: [
      ...existing,
      ...edits.map((c) => ({ ...c, operationId: batch.id })),
    ],
  };
  const preview = previewContributions(state, policy);
  return { state, preview, replayed: false };
}
