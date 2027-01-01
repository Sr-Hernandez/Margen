<script setup lang="ts">
import EntryIcon from "./EntryIcon.vue";
import { ChevronRight } from "lucide-vue-next";
import type { Entry } from "@/types";
import { label, remaining } from "@/utils/finance";
import { useFinance } from "@/stores/finance";
import { useSheet } from "@/stores/sheet";
defineProps<{
  entry: Entry;
  compact?: boolean;
  reserve?: boolean;
  completing?: boolean;
}>();
const s = useFinance(),
  sheet = useSheet();
function when(date: string) {
  const n = remaining(date);
  return n === 0 ? "Hoy" : n === -1 ? "Ayer" : n === 1 ? "Mañana" : label(date);
}
</script>
<template>
  <button
    class="row"
    :class="{ settling: completing }"
    :disabled="completing"
    @click="sheet.open(entry, reserve && !entry.paid ? 'reserve' : 'detail')"
  >
    <EntryIcon :entry="entry" />
    <span class="grow min-w-0"
      ><strong class="block truncate">{{ entry.name }}</strong>
      <small v-if="completing" class="accent">Pagado</small
      ><small v-else-if="entry.kind === 'bill' && !entry.paid"
        >{{ remaining(entry.date) < 0 ? "Venció" : "Vence" }} el
        {{ label(entry.date)
        }}{{ compact ? "" : " · " + entry.frequency }}</small
      >
      <small v-else-if="entry.kind === 'salary'"
        >{{ entry.frequency }} · {{ label(entry.date, "EEEE d MMM") }}</small
      >
      <small v-else
        >{{ entry.paid ? "Pagado" : entry.category }} ·
        {{ when(entry.date) }}</small
      ></span
    >
    <strong :class="{ accent: entry.kind === 'income' }"
      >{{
        entry.kind === "income"
          ? "+"
          : entry.kind === "expense" || entry.paid
            ? "−"
            : ""
      }}{{ s.show(entry.amount) }}</strong
    ><ChevronRight v-if="!compact" class="muted" />
  </button>
  <template v-if="!compact && entry.kind === 'bill' && !entry.paid">
    <progress
      :class="{ settling: completing }"
      :value="completing ? entry.amount : entry.saved"
      :max="entry.amount"
    />
    <div class="flex justify-between gap-2 flex-wrap">
      <small>Apartado {{ s.show(entry.saved) }}</small
      ><small>Pendiente {{ s.show(entry.amount - entry.saved) }}</small>
    </div>
  </template>
</template>
