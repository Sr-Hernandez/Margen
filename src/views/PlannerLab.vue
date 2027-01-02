<script setup lang="ts">
import { ref } from "vue";
import { scenario } from "@/domain/finance/scenarios/chihuahua";
import { scenarios, combined } from "@/domain/finance/scenarios/protection";
import { planningScenarios } from "@/domain/finance/scenarios/planning";
import { horizon } from "@/adapters/financeAdapter";
import type { Simulation } from "@/composables/useWeeklyPlanner";
import WeeklyPlanner from "./WeeklyPlanner.vue";
const options: Record<string, string> = {
  normal: "Chihuahua · $5,500",
  pending: "Nómina pendiente",
  vacation: "Vacaciones · $3,500",
  low: "Insuficiente · $1,500",
  "extra-manual": "Extraordinario · $19,500",
  "multi-edit": "Múltiples ajustes",
  override: "Excepción de protección",
  "partial-week": "Semana parcial",
  diagnostics: "Sin fecha definida",
};
const selected = ref("normal"),
  session = ref(0);
function build(): Simulation {
  const key = selected.value;
  const data = planningScenarios[key];
  const input =
    key === "pending"
      ? { ...scenario, changes: [] }
      : (data?.input ?? scenarios[key]?.input ?? scenario);
  return window.structuredClone({
    input: { ...input, to: horizon(input.from) },
    protection: combined,
    edits: data?.edits ?? [],
  });
}
const demo = ref(build());
function reset() {
  demo.value = build();
  session.value++;
}
</script>
<template>
  <div class="panel grid gap-3 mb-4">
    <label
      >DEV · Datos aislados<select v-model="selected" @change="reset">
        <option v-for="(name, key) in options" :value="key" :key="key">
          {{ name }}
        </option>
      </select></label
    >
    <button class="link" @click="reset">Reiniciar escenario</button>
  </div>
  <WeeklyPlanner :key="session" :simulation="demo" />
</template>
