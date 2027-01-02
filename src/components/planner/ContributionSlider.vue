<script setup lang="ts">
import { computed, ref } from "vue";
import { House, Wifi, Zap, Flame, Wallet, RotateCcw } from "lucide-vue-next";
import { label, money, cents } from "@/utils/finance";
import { useFeedback } from "@/composables/useFeedback";
import type { Plan } from "@/domain/finance";
const props = defineProps<{
  plan: Plan;
  value: number;
  max: number;
  suggested: number;
  modified: boolean;
  missing: number;
  nextChange?: { date: string; amount: number };
}>();
const emit = defineEmits<{ change: [amount?: number] }>();
const icon = computed(() =>
  /renta/i.test(props.plan.name)
    ? House
    : /internet/i.test(props.plan.name)
      ? Wifi
      : /electric/i.test(props.plan.name)
        ? Zap
        : /gas/i.test(props.plan.name)
          ? Flame
          : Wallet,
);
const { vibrate } = useFeedback();
const warning = ref("");
function precise(e: Event) {
  const node = e.target as HTMLInputElement;
  const value = cents(node.valueAsNumber);
  warning.value = "";
  if (
    !node.validity.valid ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > props.max
  ) {
    warning.value =
      "Ingresa entre $0 y " +
      money(props.max) +
      " con hasta dos decimales. Se conservó el importe anterior.";
    node.value = (props.value / 100).toFixed(2);
    return;
  }
  node.value = (value / 100).toFixed(2);
  emit("change", value);
}
function focus(event: Event) {
  const field = event.target as HTMLInputElement;
  field.select();
  field.scrollIntoView({ block: "center" });
}
function move(e: Event) {
  warning.value = "";
  emit("change", Number((e.target as HTMLInputElement).value));
}
</script>
<template>
  <article class="panel contribution" :class="{ edited: modified }">
    <div class="flex items-center gap-3">
      <span class="tile"><component :is="icon" /></span>
      <div class="grow">
        <strong>{{ plan.name }}</strong>
        <p>
          {{
            plan.deadline
              ? "Vence el " + label(plan.deadline)
              : "Sin fecha definida"
          }}
        </p>
      </div>
      <button
        v-if="modified"
        class="link"
        :aria-label="'Restablecer ' + plan.name"
        @click="
          warning = '';
          emit('change');
        "
      >
        <RotateCcw /> Ajustado
      </button>
    </div>
    <div class="flex justify-between gap-2 text-xs muted flex-wrap mt-4">
      <span
        >{{ money(plan.reserved) }} de {{ money(plan.amount) }} apartados</span
      ><span>Faltan {{ money(plan.pending) }}</span>
    </div>
    <progress
      class="w-full"
      :max="plan.amount"
      :value="plan.reserved"
      :aria-label="'Progreso de ' + plan.name"
    />
    <div class="flex items-center justify-between gap-2 mt-3">
      <button
        class="text-left"
        :disabled="suggested > max"
        @click="emit('change')"
      >
        <span class="muted text-xs block">Sugerencia original</span
        ><strong class="accent">{{ money(suggested) }}</strong>
      </button>
      <label class="amount-input"
        >$
        <input
          type="number"
          inputmode="decimal"
          min="0"
          step=".01"
          :max="max / 100"
          :aria-label="'Aportación para ' + plan.name"
          :value="(value / 100).toFixed(2)"
          @change="precise"
          @keydown.enter="($event.target as HTMLInputElement).blur()"
          @focus="focus"
      /></label>
    </div>
    <div class="rail">
      <input
        type="range"
        :aria-label="'Ajustar ' + plan.name"
        :aria-valuetext="money(value)"
        :disabled="!max"
        :max="max"
        min="0"
        step="1"
        :value="value"
        :style="{ '--fill': (100 * value) / (max || 1) + '%' }"
        @input="move"
        @change="vibrate(8)"
      /><i
        v-if="suggested <= max"
        :style="{
          left: 'calc(12px + (100% - 24px) * ' + suggested / (max || 1) + ')',
        }"
      />
    </div>
    <p v-if="warning" role="alert" class="danger">{{ warning }}</p>
    <p v-if="missing && (plan.deadline || plan.weeklyAmount)" class="warn">
      ⚠ Quedarían {{ money(missing) }} pendientes para {{ plan.name }}.
    </p>
    <p v-else-if="value > suggested" class="info">
      Adelantas {{ money(value - suggested) }} para {{ plan.name }}.
    </p>
    <p v-else-if="modified && value < suggested" class="info">
      <template v-if="nextChange"
        >El {{ label(nextChange.date, "EEEE d 'de' MMMM") }} apartarías
        {{ money(nextChange.amount) }} para {{ plan.name }}.</template
      >
      <template v-else
        >Reduces esta aportación en {{ money(suggested - value) }}. Consulta las
        próximas semanas.</template
      >
    </p>
  </article>
</template>
<style scoped>
.contribution {
  padding: 17px 18px 10px;
}
.edited {
  border-color: color-mix(in srgb, var(--accent) 48%, var(--line));
}
.contribution p {
  font-size: 12px;
}
.contribution .link {
  font-size: 12px;
  min-height: 44px;
}
progress {
  height: 4px;
  display: block;
  margin-top: 8px;
  border-radius: 4px;
  overflow: hidden;
  background: var(--raised);
}
progress::-webkit-progress-bar {
  background: var(--raised);
}
progress::-webkit-progress-value {
  background: var(--accent);
}
.amount-input {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--muted);
  max-width: 49%;
}
.amount-input input {
  margin: 0;
  text-align: right;
  font-weight: 650;
  color: var(--ink);
  width: 125px;
  scroll-margin-block: 135px 200px;
}
.rail {
  position: relative;
}
.rail input[type="range"] {
  appearance: none;
  margin: 0;
  display: block;
  touch-action: pan-y;
  padding: 0;
  border: 0;
  background: linear-gradient(
      to right,
      var(--accent) var(--fill),
      var(--raised) var(--fill)
    )
    center / 100% 6px no-repeat;
  cursor: pointer;
  scroll-margin-block: 120px 180px;
}
.rail input::-webkit-slider-thumb {
  appearance: none;
  width: 24px;
  height: 24px;
  border: 4px solid var(--panel);
  border-radius: 50%;
  box-shadow: 0 0 0 1px var(--accent);
  background: var(--mint);
}
.rail i {
  position: absolute;
  top: calc(50% - 6px);
  height: 12px;
  border-radius: 0;
  border-left: 2px solid var(--ink);
  pointer-events: none;
}
</style>
