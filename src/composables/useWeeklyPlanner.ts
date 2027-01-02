import {
  nextTick,
  computed,
  ref,
  watch,
  shallowRef,
  onScopeDispose,
} from "vue";
import {
  canAllocate,
  previewContributions,
  weekPlan,
  resetContributions,
  setContribution,
  type ProjectionInput,
  type Contribution,
  type Protection,
  type ContributionPreview,
  type Receipt,
} from "@/domain/finance";
import { review, shift, type Review } from "@/adapters/financeAdapter";
import { usePlanner } from "@/stores/planner";

export interface Simulation {
  input: ProjectionInput;
  protection: Protection;
  edits: Contribution[];
}
export function useWeeklyPlanner(lab: () => Simulation | undefined) {
  const store = usePlanner();
  store.refresh();
  const source = computed(() => {
    const demo = lab();
    if (!demo) return store.source;
    const { input, protection } = demo;
    return {
      input,
      protection,
      groups: {},
      preview: previewContributions(input, protection),
    };
  });
  const error = ref("");
  const offset = ref(0),
    chosen = ref(lab()?.edits[0]?.incomeId ?? "");
  const changes = shallowRef<Contribution[]>(lab()?.edits ?? []);
  const calculated = shallowRef<ContributionPreview>();
  const reviewSheet = shallowRef<Review>();
  const base = computed(() => source.value?.preview);
  const preview = computed(() => calculated.value ?? base.value);
  const current = computed(() => source.value?.input.from ?? store.today);
  const week = computed(
    () =>
      preview.value &&
      weekPlan(preview.value, shift(current.value, offset.value * 7)),
  );
  const receipt = computed(() => {
    const choices = week.value?.receipts ?? [];
    return (
      choices.find((r) => r.id === chosen.value) ??
      choices.find((r) => r.status === "expected" && r.date <= current.value) ??
      choices.find((r) => r.status === "received" && !r.extraordinary) ??
      choices.find((r) => r.status === "received") ??
      choices.find((r) => r.status === "expected")
    );
  });
  const row = computed(() =>
    week.value?.rows.find((r) => r.income.id === receipt.value?.id),
  );
  const original = computed(() =>
    base.value?.distributions.find((r) => r.income.id === receipt.value?.id),
  );
  const editable = computed(
    () => offset.value === 0 && row.value?.income.status === "received",
  );
  const cards = computed(() => {
    const r = row.value,
      input = source.value?.input,
      report = base.value?.report;
    if (!r || !input || !report || !editable.value) return [];
    const w = week.value?.protection;
    const cash = Math.min(
      r.cash,
      base.value!.summary.actual.free,
      r.income.extraordinary || !w ? r.cash : w.income - w.locked,
    );
    return report.original.plans
      .filter((p) => p.pending && canAllocate(p, r, input))
      .map((plan) => {
        const find = (items: readonly Contribution[] | undefined) =>
          items?.find((c) => c.occurrenceId === plan.id);
        const edit = find(r.selected);
        const suggested = find(original.value?.proposed)?.amount ?? 0;
        const impact = preview.value!.distributions.find(
          (future) =>
            future.income.date > r.income.date &&
            future.differences.some(
              (d) => d.occurrenceId === plan.id && d.delta > 0,
            ),
        );
        const nextAmount = find(impact?.proposed)?.amount;
        return {
          plan,
          nextChange:
            impact && nextAmount
              ? { date: impact.income.date, amount: nextAmount }
              : undefined,
          suggested,
          modified: !!edit,
          value: edit?.amount ?? find(r.proposed)?.amount ?? 0,
          max: Math.max(
            0,
            Math.min(plan.pending, cash - r.manual + (edit?.amount ?? 0)),
          ),
          missing: preview.value!.report.plans.find((p) => p.id === plan.id)!
            .missing,
        };
      });
  });
  let frame = 0;
  function flush() {
    cancelAnimationFrame(frame);
    frame = 0;
    const live = source.value;
    if (!live) return;
    try {
      const start = import.meta.env.DEV ? performance.now() : 0;
      calculated.value = changes.value.length
        ? previewContributions(live.input, live.protection, changes.value)
        : undefined;
      if (import.meta.env.DEV && changes.value.length) {
        const end = performance.now();
        void nextTick(() => {
          performance.clearMeasures("planner:engine");
          performance.clearMeasures("planner:vue");
          performance.measure("planner:engine", { start, end });
          performance.measure("planner:vue", { start: end });
        });
      }
      error.value = "";
    } catch {
      changes.value = calculated.value?.edits ?? [];
      error.value =
        "El importe supera los fondos disponibles. Revisa la distribución.";
    }
  }
  function reset() {
    changes.value = resetContributions(changes.value);
    flush();
  }
  watch(source, reset, { flush: "sync" });
  if (changes.value.length) flush();
  function adjust(occurrenceId: string, amount?: number) {
    const pair = { incomeId: row.value!.income.id, occurrenceId };
    changes.value =
      amount === undefined
        ? resetContributions(changes.value, pair)
        : setContribution(changes.value, { ...pair, amount });
    if (!frame) frame = requestAnimationFrame(flush);
  }
  function select(id: string, n = 0) {
    reset();
    chosen.value = id;
    offset.value += n;
  }
  function open() {
    if (frame) flush();
    const live = source.value;
    if (!live || !row.value || !preview.value || error.value || !editable.value)
      return;
    try {
      reviewSheet.value = review(
        live.input,
        live.protection,
        preview.value,
        row.value.income.id,
        crypto.getRandomValues(new Uint32Array(4)).join("-"),
        live.groups,
      );
    } catch {
      error.value =
        "No se puede confirmar esta distribución. Revisa los importes y el efectivo disponible.";
    }
  }
  function receive(r: Receipt, amount: number, mode: string) {
    try {
      const demo = lab();
      if (!demo) store.record(r, amount, mode);
      else
        demo.input = {
          ...demo.input,
          changes: [
            ...(demo.input.changes ?? []),
            {
              incomeId: r.incomeId,
              date: r.date,
              status: mode === "skip" ? "skipped" : "received",
              amount,
            },
          ],
        };
      chosen.value = mode === "skip" ? "" : r.id;
      error.value = "";
    } catch {
      error.value =
        "No se guardó el ingreso. Revisa si ya está registrado, el saldo y el almacenamiento.";
    }
  }
  onScopeDispose(() => cancelAnimationFrame(frame));
  return {
    source,
    base,
    preview,
    current,
    week,
    receipt,
    row,
    original,
    editable,
    cards,
    error,
    offset,
    changes,
    reviewSheet,
    select,
    adjust,
    reset,
    open,
    receive,
  };
}
