import { ref, shallowRef } from "vue";
import type { totals } from "@/utils/finance";
export type Balances = ReturnType<typeof totals>;
export type Register = () => Balances | Promise<Balances>;
export function usePayment(register: Register) {
  const stage = ref<"ready" | "pending" | "success" | "error" | "cancelled">(
    "ready",
  );
  const result = shallowRef<Balances>();
  function cancel() {
    if (stage.value === "pending") return false;
    if (stage.value === "ready" || stage.value === "error")
      stage.value = "cancelled";
    return true;
  }
  async function confirm() {
    if (stage.value !== "ready" && stage.value !== "error") return false;
    stage.value = "pending";
    try {
      result.value = await register();
      stage.value = "success";
      return true;
    } catch {
      stage.value = "error";
      return false;
    }
  }
  return { stage, confirm, cancel, result };
}
