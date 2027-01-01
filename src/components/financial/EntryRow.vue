<script setup lang="ts">
import {
  Coffee,
  House,
  Wifi,
  Zap,
  CarFront,
  ShoppingCart,
  Wallet,
  ReceiptText,
  Droplet,
  ChevronRight,
} from "lucide-vue-next";
import type { Entry } from "@/types";
import { label, remaining } from "@/utils/finance";
import { useFinance } from "@/stores/finance";
import { useSheet } from "@/stores/sheet";
defineProps<{ entry: Entry; compact?: boolean; reserve?: boolean }>();
const s = useFinance(),
  sheet = useSheet();
const icons: Record<string, typeof House> = {
  Alimentos: Coffee,
  Vivienda: House,
  Transporte: CarFront,
  Supermercado: ShoppingCart,
  Salario: Wallet,
  Internet: Wifi,
  Electricidad: Zap,
  Agua: Droplet,
};
const colors: Record<string, string> = {
  Alimentos: "orange",
  Vivienda: "purple",
  Transporte: "blue",
  Supermercado: "green",
  Salario: "green",
  Internet: "blue",
  Electricidad: "yellow",
};
function when(date: string) {
  const n = remaining(date);
  return n === 0 ? "Hoy" : n === -1 ? "Ayer" : n === 1 ? "Mañana" : label(date);
}
</script>
<template>
  <button
    class="row"
    @click="sheet.open(entry, reserve && !entry.paid ? 'reserve' : 'detail')"
  >
    <span class="tile" :class="colors[entry.name] || colors[entry.category]"
      ><component
        :is="icons[entry.name] || icons[entry.category] || ReceiptText"
    /></span>
    <span class="grow min-w-0"
      ><strong class="block truncate">{{ entry.name }}</strong>
      <small v-if="entry.kind === 'bill' && !entry.paid"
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
    <progress :value="entry.saved" :max="entry.amount" />
    <div class="flex justify-between gap-2 flex-wrap">
      <small>Apartado {{ s.show(entry.saved) }}</small
      ><small>Pendiente {{ s.show(entry.amount - entry.saved) }}</small>
    </div>
  </template>
</template>
