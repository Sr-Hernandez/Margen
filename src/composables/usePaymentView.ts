import { computed, shallowRef, watch, onScopeDispose, ref } from "vue";
import { useSheet } from "@/stores/sheet";
import { useFinance } from "@/stores/finance";
import { useMotion } from "./useFeedback";

// Hold the visible rows behind the dialog. The store always contains the committed totals.
export function usePaymentView() {
  const s = useFinance(),
    sheet = useSheet(),
    motion = useMotion();
  const live = computed(() => ({
    sum: s.sum,
    bills: s.bills,
    due: s.due,
    transactions: s.transactions,
  }));
  const snapshot = shallowRef<typeof live.value>();
  const completing = ref<string>();
  const animate = ref(false);
  let timer: number | undefined;
  function clear() {
    window.clearTimeout(timer);
    snapshot.value = undefined;
    completing.value = undefined;
    animate.value = false;
  }
  watch(
    () => sheet.mode,
    (mode, previous) => {
      if (mode === "payment" && motion.value) {
        clear();
        snapshot.value = live.value;
        return;
      }
      if (previous !== "payment" || !snapshot.value || !motion.value) {
        clear();
        return;
      }
      const id = sheet.item?.id;
      if (!s.bills.some((b) => b.id === id && b.paid)) {
        clear();
        return;
      }
      completing.value = id;
      animate.value = true;
      timer = window.setTimeout(() => {
        snapshot.value = undefined;
        completing.value = undefined;
        timer = window.setTimeout(clear, 750);
      }, 420);
    },
  );
  onScopeDispose(clear);
  return {
    view: computed(() => snapshot.value ?? live.value),
    animate,
    completing,
  };
}
