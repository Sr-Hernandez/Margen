import { defineStore } from "pinia";
import { ref } from "vue";
import type { Entry, Kind } from "@/types";
import { day } from "@/utils/finance";
export const useSheet = defineStore("sheet", () => {
  const mode = ref<
    "edit" | "detail" | "reserve" | "alerts" | "payment" | "delete" | null
  >(null);
  const item = ref<Entry>();
  const initial = ref(0);
  function open(
    entry: Entry,
    action: "edit" | "detail" | "reserve" = "detail",
    value = 0,
  ) {
    item.value = entry;
    initial.value = value;
    mode.value = action;
  }
  function add(kind: Kind = "expense") {
    open(
      {
        kind,
        id: crypto.getRandomValues(new Uint32Array(4)).join("-"),
        date: day(),
        amount: 0,
        name: "",
        category:
          kind === "expense"
            ? "Alimentos"
            : kind === "salary" || kind === "income"
              ? "Salario"
              : "Servicios",
        saved: 0,
        paid: false,
        frequency:
          kind === "salary" ? "Semanal" : kind === "bill" ? "Mensual" : "Única",
      },
      "edit",
    );
  }
  return { mode, item, open, add, initial };
});
