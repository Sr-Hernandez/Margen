import { defineStore } from "pinia";
import { computed, ref } from "vue";
import {
  authorizeException,
  confirmContributions,
  previewContributions,
  weekPlan,
  type Receipt,
} from "@/domain/finance";
import {
  policy,
  projection,
  receive,
  type Review,
  bankGroups,
} from "@/adapters/financeAdapter";
import { day } from "@/utils/finance";
import { useFinance } from "./finance";

export const usePlanner = defineStore("planner", () => {
  const finance = useFinance();
  const today = ref(day());
  function refresh() {
    today.value = day();
  }
  const source = computed(() => {
    try {
      const input = projection(finance.data, today.value);
      const protection = policy(finance.data.planning);
      const preview = previewContributions(input, protection);
      return {
        input,
        protection,
        preview,
        week: weekPlan(preview, today.value),
        groups: finance.data.planning.groups,
      };
    } catch {
      return undefined;
    }
  });
  function record(r: Receipt, amount: number, mode: string) {
    refresh();
    if (
      !source.value?.week.receipts.some(
        (c) => c.id === r.id && c.status === "expected",
      )
    )
      throw new Error("Revisa el ingreso");
    finance.commit(receive(finance.data, r, today.value, amount, mode));
  }
  function confirm(review: Review, consent: boolean) {
    refresh();
    const live = source.value;
    if (
      !live ||
      JSON.stringify(review.groups) !==
        JSON.stringify(bankGroups(review.preview, live.groups))
    )
      throw new Error("Revisa el plan");
    const { batch } = review;
    const result = confirmContributions(
      live.input,
      live.protection,
      consent ? authorizeException(batch) : batch,
    );
    if (!result.replayed) {
      const p = finance.data.planning;
      finance.commit({
        ...finance.data,
        planning: {
          ...p,
          confirmed: [
            ...p.confirmed,
            ...batch.edits.map((c) => ({ ...c, operationId: batch.id })),
          ],
        },
      });
    }
    return result;
  }
  return { source, record, confirm, refresh, today };
});
