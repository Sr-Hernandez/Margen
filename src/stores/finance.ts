import { defineStore } from "pinia";
import { computed, ref, watch } from "vue";
import { load, save, stored } from "@/services/storage";
import { money, totals, day } from "@/utils/finance";
import { demo } from "@/mocks/demo";
import { ledger, billKey } from "@/adapters/financeAdapter";
import type { Entry, Data } from "@/types";
export const useFinance = defineStore("finance", () => {
  const data = ref(load());
  let revision = stored();
  const storageError = ref(false);
  function persist(next: Data) {
    if (stored() !== revision)
      throw new Error("Los datos cambiaron. Recarga la aplicación.");
    save(next);
    revision = JSON.stringify(next);
    storageError.value = false;
  }
  function commit(next: Data) {
    persist(next);
    data.value = next;
  }
  watch(
    data,
    (next) => {
      try {
        persist(next);
      } catch {
        storageError.value = true;
      }
    },
    { deep: true },
  );
  const entries = computed(() => ledger(data.value));
  function locked(e: Entry) {
    const p = data.value.planning;
    return (
      p.receipts.some((c) => c.incomeId === e.id || c.movement === e.id) ||
      p.confirmed.some(
        (c) =>
          c.occurrenceId === billKey(e) || c.incomeId.startsWith(e.id + "@"),
      )
    );
  }

  const sorted = computed(() =>
    [...entries.value].sort((a, b) => a.date.localeCompare(b.date)),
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
  const sum = computed(() => totals(entries.value));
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
    const paid = {
      ...data.value.entries.find((b) => b.id === current.id)!,
      dueOn: current.date,
      paid: true,
      date: day(),
    };
    // Persist before publishing success, even if the dialog is dismissed immediately.
    commit({
      ...data.value,
      entries: data.value.entries.map((b) => (b.id === paid.id ? paid : b)),
    });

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
    entries,
    commit,
    locked,
    storageError,
    show,
    put,
    pay,
    reset,
  };
});
