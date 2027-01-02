<script setup lang="ts">
import { computed } from "vue";
import type { ContributionPreview } from "@/domain/finance";
import { money } from "@/utils/finance";
const props = defineProps<{ preview: ContributionPreview }>();
const summary = computed(() => props.preview.summary);
</script>
<template>
  <div v-if="summary.hasWarnings" class="grid gap-1 text-sm">
    <p v-if="summary.datedShortfall" class="danger">
      Faltan {{ money(summary.datedShortfall) }} para vencimientos del plan.
    </p>
    <p v-if="summary.uncoveredExpenses" class="danger">
      Gastos sin cubrir · {{ money(summary.uncoveredExpenses) }}
    </p>
    <p v-if="summary.provisionalGap" class="warn">
      Objetivos provisionales pendientes · {{ money(summary.provisionalGap) }}
    </p>
    <details>
      <summary>Consideraciones del periodo</summary>
      <p v-if="summary.futureDependent.length">
        {{ summary.futureDependent.length }} objetivos dependen de ingresos
        futuros.
      </p>
      <p v-if="summary.unknownDeadlines.length">
        {{ summary.unknownDeadlines.length }} objetivos sin fecha confirmada.
      </p>
      <p v-if="summary.flexibleDebt">
        Deuda flexible · {{ money(summary.flexibleDebt) }}
      </p>
      <p v-if="summary.protectionShortfall">
        Faltante de protección acumulado ·
        {{ money(summary.protectionShortfall) }}
      </p>
      <p v-if="summary.excesses.length">Hay excedentes reservados.</p>
      <p v-if="summary.risks.includes('DEADLINE_WINDOW_USED')">
        Se usará la ventana de pago.
      </p>
      <p v-for="p in preview.report.plans.filter((p) => p.missing)" :key="p.id">
        {{ p.name }} · {{ money(p.missing) }} pendientes
      </p>
    </details>
  </div>
</template>
