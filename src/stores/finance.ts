import { defineStore } from "pinia";
import { computed, ref, watch } from "vue";
import { load, save } from "@/services/storage";
import { money, totals, day } from "@/utils/finance";
import { demo } from "@/mocks/demo";
import type { Entry } from "@/types";
export const useFinance = defineStore("finance", () => {
  const data = ref(load());
  watch(data, save, { deep: true });
  const sorted = computed(() =>
    [...data.value.entries].sort((a, b) => a.date.localeCompare(b.date)),
  );
  const bills = computed(() => sorted.value.filter((e) => e.kind === "bill"));
  const due = computed(() => bills.value.filter((e) => !e.paid));
  const salaries = computed(() =>
    sorted.value.filter((e) => e.kind === "salary"),
  );
  const transactions = computed(() =>
    data.value.entries
      .filter((e) => e.kind === "expense" || e.kind === "income" || e.paid)
      .sort((a, b) => b.date.localeCompare(a.date)),
  );
  const sum = computed(() => totals(data.value.entries));
  const suggestion = computed(() => {
    const bill = due.value.find((b) => b.saved < b.amount);
    return bill
      ? {
          bill,
          value: Math.min(
            50000,
            bill.amount - bill.saved,
            Math.max(0, sum.value.available),
          ),
        }
      : null;
  });
  function show(value: number) {
    return data.value.hidden ? "••••" : money(value);
  }
  function put(entry: Entry) {
    const items = data.value.entries;
    const index = items.findIndex((e) => e.id === entry.id);
    if (index < 0) items.unshift(entry);
    else items[index] = entry;
  }
  function pay(e: Entry) {
    const current = due.value.find((b) => b.id === e.id);
    if (!current || current.amount !== e.amount || current.saved !== e.saved)
      throw new Error("Obligación desactualizada");
    const paid = { ...current, saved: current.amount, paid: true, date: day() };
    // Persist before publishing success, even if the dialog is dismissed immediately.
    save({
      ...data.value,
      entries: data.value.entries.map((b) => (b.id === paid.id ? paid : b)),
    });
    put(paid);
    return sum.value;
  }
  function reset() {
    data.value = demo();
  }
  return {
    data,
    sum,
    bills,
    due,
    salaries,
    transactions,
    suggestion,
    show,
    put,
    pay,
    reset,
  };
});
