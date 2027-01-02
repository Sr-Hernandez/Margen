<script setup lang="ts">
import { computed } from "vue";
import { weekPlan, type ContributionPreview } from "@/domain/finance";
import { money, label } from "@/utils/finance";
import { monday } from "@/adapters/financeAdapter";
const props = defineProps<{
  base: ContributionPreview;
  preview: ContributionPreview;
  after: string;
}>();
const weeks = computed(() => {
  const dates = [
    ...new Set(
      props.preview.distributions
        .filter((r) => r.income.date > props.after)
        .map((r) => monday(r.income.date)),
    ),
  ];
  return dates.map((d) => {
    const week = weekPlan(props.preview, d);
    const total = (w: typeof week) =>
      w.rows.reduce((n, r) => n + r.required, 0);
    const original = total(weekPlan(props.base, d)),
      amount = total(week);
    return {
      date: week.rows[0].income.date,
      original,
      amount,
      delta: amount - original,
      week,
    };
  });
});
const name = (id: string) =>
  props.preview.report.plans.find((p) => p.id === id)?.name;
</script>
<template>
  <details v-if="weeks.length" class="impact">
    <summary>
      {{
        weeks.every((w) => label(w.date, "EEEE") === "viernes")
          ? "Cómo afecta a tus próximos viernes"
          : "Cómo afecta a tus próximas semanas"
      }}
    </summary>
    <div class="comparison muted">
      <span>Fecha</span><span>Original</span><span>Ajustado</span
      ><span>Cambio</span>
    </div>
    <details
      v-for="w in weeks"
      :key="w.date"
      class="border-t border-[var(--line)]"
    >
      <summary>
        <span class="comparison"
          ><b>{{ label(w.date, "d MMM") }}</b
          ><span>{{ money(w.original) }}</span
          ><b>{{ money(w.amount) }}</b
          ><span :class="w.delta > 0 ? 'warn' : 'accent'"
            >{{ w.delta > 0 ? "+" : "" }}{{ money(w.delta) }}</span
          ></span
        >
        <span class="muted text-xs"
          >Libre proyectado · {{ money(w.week.free) }} ▾</span
        >
      </summary>
      <div v-for="r in w.week.rows" :key="r.income.id" class="pb-3">
        <p
          v-for="c in [...r.proposed, ...r.fixed, ...r.selected]"
          :key="c.occurrenceId"
        >
          {{ name(c.occurrenceId) }} · {{ money(c.amount) }}
        </p>
        <p v-if="r.expense">Gastos previstos · {{ money(r.expense) }}</p>
      </div>
    </details>
  </details>
</template>
<style scoped>
.comparison {
  display: grid;
  grid-template-columns: 0.8fr 1.2fr 1.2fr 1fr;
  font-size: clamp(11px, 3vw, 13px);
  text-align: right;
  gap: 3px;
  margin: 8px 0;
}
.comparison > :first-child {
  text-align: left;
}
.impact details summary {
  list-style: none;
  font-weight: 450;
}
</style>
