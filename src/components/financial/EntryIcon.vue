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
} from "lucide-vue-next";
import type { Entry } from "@/types";
defineProps<{ entry: Entry }>();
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
</script>
<template>
  <span class="tile" :class="colors[entry.name] || colors[entry.category]"
    ><component :is="icons[entry.name] || icons[entry.category] || ReceiptText"
  /></span>
</template>
