<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { parseISO, differenceInCalendarWeeks } from "date-fns";
import { useRouter } from "vue-router";
import {
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  ShieldAlert,
  Settings2,
  CheckCircle2,
  CalendarDays,
} from "lucide-vue-next";
import {
  useWeeklyPlanner,
  type Simulation,
} from "@/composables/useWeeklyPlanner";
import { useFinance } from "@/stores/finance";
import { usePlanner } from "@/stores/planner";
import { availableAfter, candidates, shift } from "@/adapters/financeAdapter";
import {
  authorizeException,
  confirmContributions,
  incomesBetween,
} from "@/domain/finance";
import { money, label } from "@/utils/finance";
import ContributionSlider from "@/components/planner/ContributionSlider.vue";
import PlanningConfirmation from "@/components/planner/PlanningConfirmation.vue";
import IncomeConfirmation from "@/components/planner/IncomeConfirmation.vue";
import PlanningImpact from "@/components/planner/PlanningImpact.vue";
import PlanningAlerts from "@/components/planner/PlanningAlerts.vue";
import AnimatedCurrency from "@/components/interactions/AnimatedCurrency.vue";
import Button from "@/components/ui/button/Button.vue";
const props = defineProps<{ simulation?: Simulation }>();
const s = useFinance(),
  store = usePlanner(),
  router = useRouter();
const {
  source,
  base,
  preview,
  current,
  week,
  receipt,
  row,
  original,
  editable,
  cards,
  error,
  offset,
  changes,
  reviewSheet,
  select,
  adjust,
  reset,
  open,
  receive,
} = useWeeklyPlanner(() => props.simulation);
const hero = ref<HTMLElement>();
const compact = ref(false);
watch(hero, (node, _, cleanup) => {
  compact.value = false;
  if (!node) return;
  const observer = new window.IntersectionObserver(([entry]) => {
    compact.value = entry.boundingClientRect.top < 0 && !entry.isIntersecting;
  });
  observer.observe(node);
  cleanup(() => observer.disconnect());
});
const states = {
  UPCOMING: "Proyección",
  INCOME_PENDING: "Ingreso pendiente",
  READY_TO_PLAN: "Listo para organizar",
  PARTIALLY_CONFIRMED: "Plan parcial",
  CONFIRMED: "Confirmada",
  CLOSED: "Historial",
};
const next = computed(() =>
  preview.value?.report.original.projection.receipts.find(
    (r) =>
      r.status === "expected" &&
      r.date > (receipt.value?.date ?? current.value) &&
      (!receipt.value || r.incomeId === receipt.value.incomeId),
  ),
);
const history = computed(() => {
  const input = source.value!.input,
    w = week.value!;
  return incomesBetween(
    input.incomes,
    input.changes ?? [],
    w.start,
    w.end,
  ).filter((r) => r.status !== "expected");
});
const due = computed(
  () =>
    receipt.value?.status === "expected" &&
    receipt.value.date <= current.value &&
    !offset.value,
);
function save(consent: boolean) {
  const demo = props.simulation,
    review = reviewSheet.value!;
  if (!demo) return store.confirm(review, consent).preview;
  const result = confirmContributions(
    demo.input,
    demo.protection,
    consent ? authorizeException(review.batch) : review.batch,
  );
  demo.input = result.state;
  return result.preview;
}
function home() {
  reviewSheet.value = undefined;
  if (!props.simulation) router.push("/");
}
</script>
<template>
  <div class="planner">
    <div v-if="!source || !week || !preview || !base" class="panel">
      Revisa tus movimientos. El saldo debe cubrir las reservas y los cobros ya
      incluidos.
      <RouterLink class="link" to="/movimientos">Ver movimientos</RouterLink>
    </div>
    <template v-else>
      <div class="pair">
        <h2 class="text-2xl tracking-tight">Organiza tu semana</h2>
        <RouterLink
          v-if="!simulation"
          aria-label="Configurar protección"
          to="/configuracion#proteccion"
          class="tile"
          ><Settings2
        /></RouterLink>
      </div>
      <div class="pair period">
        <button aria-label="Semana anterior" @click="select('', -1)">
          <ChevronLeft />
        </button>
        <button @click="select('', -offset)">
          <strong
            >{{ label(week.start, "d MMM") }} –
            {{ label(week.end, "d MMM yyyy") }}</strong
          ><span class="block muted text-xs"
            >Lunes a domingo · {{ states[week.state] }}</span
          >
        </button>
        <button
          aria-label="Semana siguiente"
          :disabled="shift(week.end, 7) > source.input.to"
          @click="select('', 1)"
        >
          <ChevronRight />
        </button>
      </div>
      <p v-if="error" role="alert" class="danger">{{ error }}</p>
      <Button v-if="s.data.hidden && !simulation" @click="s.data.hidden = false"
        >Mostrar importes para planificar</Button
      >
      <div v-else-if="offset < 0" class="panel grid gap-3">
        <h3>Historial de ingresos y apartados</h3>
        <p v-if="!history.length">Sin ingresos registrados en este periodo.</p>
        <div v-for="r in history" :key="r.id">
          <strong
            >{{ label(r.date) }} · {{ r.name }} ·
            {{ r.status === "skipped" ? "Omitido" : money(r.amount) }}</strong
          >
          <p
            v-for="c in source.input.confirmed?.filter(
              (c) => c.incomeId === r.id,
            )"
            :key="c.occurrenceId"
          >
            {{
              preview.report.plans.find((p) => p.id === c.occurrenceId)?.name
            }}
            · {{ money(c.amount) }}
          </p>
        </div>
      </div>

      <template v-else>
        <div v-if="week.receipts.length > 1" class="flex flex-wrap gap-2">
          <button
            v-for="r in week.receipts"
            :key="r.id"
            class="pill min-h-11"
            :class="{ active: r.id === receipt?.id }"
            @click="select(r.id)"
          >
            {{ r.name }} · {{ label(r.date) }}
            {{ r.status === "skipped" ? "· Omitido" : "" }}
          </button>
        </div>
        <IncomeConfirmation
          v-if="due && receipt"
          :key="receipt.id"
          :receipt="receipt"
          :demo="!!simulation"
          :matches="simulation ? [] : candidates(s.data, receipt, current)"
          @record="receive"
        />
        <template v-else-if="row && original">
          <div v-show="compact" class="floating pair" aria-live="polite">
            <span>{{
              editable ? "Te quedarían libres" : "Libre proyectado"
            }}</span><b>{{ money(row.free) }}</b>
          </div>
          <div class="planner-columns">
            <div class="summary-column">
              <section class="panel plan-summary">
                <div class="pair">
                  <span>{{
                    editable ? "Te quedarían libres" : "Libre proyectado"
                  }}</span><CalendarDays />
                </div>
                <div ref="hero" class="plan-amount">
                  <AnimatedCurrency :value="row.free" :animate="false" />
                  <small>MXN</small>
                </div>
                <p v-if="row.free !== original.free" class="info">
                  {{ row.free > original.free ? "+" : ""
                  }}{{ money(row.free - original.free) }} frente a la sugerencia
                  original
                </p>
                <p>
                  {{ row.income.name }} ·
                  {{ label(row.income.date, "EEEE d MMM")
                  }}<template v-if="next">
                    – {{ label(shift(next.date, -1)) }} · periodo de
                    sueldo</template
                  >
                </p>
                <div class="facts">
                  <div class="pair">
                    {{ editable ? "Ingreso recibido" : "Ingreso previsto"
                    }}<b>{{ money(row.income.amount) }}</b>
                  </div>
                  <div class="pair">
                    Por apartar<b>{{ money(row.toReserve) }}</b>
                  </div>
                  <div class="pair" v-if="row.fixed.length">
                    Ya apartado<b>{{ money(row.confirmed) }}</b>
                  </div>
                  <div class="pair">
                    Gastos previstos<b>{{ money(row.expense) }}</b>
                  </div>
                  <div v-if="row.executed" class="pair">
                    Pagos realizados<b>{{ money(row.executed) }}</b>
                  </div>
                  <div class="pair" v-if="week.protection">
                    Mínimo semanal<b>{{ money(week.protection.requested) }}</b>
                  </div>
                </div>
                <div
                  class="flex items-center gap-2 text-sm"
                  :class="week.protection?.shortfall ? 'warn' : 'accent'"
                >
                  <ShieldAlert v-if="week.protection?.shortfall" /><ShieldCheck
                    v-else
                  />
                  <span v-if="row.income.extraordinary"
                    >Extraordinario · distribución voluntaria</span
                  >
                  <span v-else-if="source.protection.mode === 'DISABLED'"
                    >Protección desactivada</span
                  >
                  <span v-else-if="week.protection?.shortfall"
                    >Estás {{ money(week.protection.shortfall) }} por debajo de
                    tu mínimo semanal.</span
                  >
                  <span v-else>Tu margen de seguridad está protegido</span>
                </div>
                <details class="mt-3">
                  <summary>Saldo y disponible de hoy</summary>
                  <p class="pair">
                    Saldo registrado
                    <b>{{ money(preview.summary.actual.balance) }}</b>
                  </p>
                  <p class="pair">
                    Disponible confirmado
                    <b>{{ money(preview.summary.actual.free) }}</b>
                  </p>
                  <p class="pair">
                    Libre de semanas anteriores
                    <b>{{ money(preview.report.original.previousFree) }}</b>
                  </p>
                  <p v-if="editable" class="pair">
                    Disponible tras este plan
                    <b>{{ money(availableAfter(preview, row)) }}</b>
                  </p>
                </details>
              </section>
              <div class="panel" v-if="preview.summary.hasWarnings">
                <PlanningAlerts :preview="preview" />
              </div>
            </div>
            <div class="grid gap-3 min-w-0 content-start">
              <div v-if="row.fixed.length" class="panel grid gap-2">
                <h3><CheckCircle2 class="accent" />Apartados confirmados</h3>
                <p class="pair" v-for="c in row.fixed" :key="c.occurrenceId">
                  {{
                    preview.report.plans.find((p) => p.id === c.occurrenceId)
                      ?.name
                  }}<b>{{ money(c.amount) }}</b>
                </p>
              </div>
              <template v-if="cards.length">
                <div class="pair">
                  <h3>Aportaciones</h3>
                  <button
                    class="link text-xs min-h-11"
                    :disabled="!changes.length"
                    @click="reset"
                  >
                    Restablecer sugerencias
                  </button>
                </div>
                <ContributionSlider
                  v-for="card in cards"
                  :key="row.income.id + card.plan.id"
                  v-bind="card"
                  @change="adjust(card.plan.id, $event)"
                />
              </template>
              <div v-else-if="!editable" class="panel grid gap-3">
                <h3>Distribución prevista</h3>
                <p class="pair" v-for="c in row.proposed" :key="c.occurrenceId">
                  {{
                    preview.report.plans.find((p) => p.id === c.occurrenceId)
                      ?.name
                  }}<b>{{ money(c.amount) }}</b>
                </p>
                <p>Podrás ajustar al recibir el ingreso.</p>
              </div>
              <p v-else-if="!row.fixed.length">
                No hay aportaciones disponibles para este ingreso.
                <RouterLink v-if="!simulation" class="link" to="/obligaciones"
                  >Revisar obligaciones</RouterLink
                >
              </p>
              <div
                v-if="
                  preview.distributions.some((r) => r.income.date > week!.end)
                "
                class="panel"
              >
                <PlanningImpact
                  :base="base"
                  :preview="preview"
                  :after="week.end"
                />
              </div>
            </div>
          </div>
          <div v-if="editable && cards.length" class="review-dock">
            <Button
              :disabled="
                (!row.proposed.length && !changes.length) || row.free < 0
              "
              @click="open"
              >Revisar apartados · {{ money(row.toReserve) }}</Button
            >
          </div>
        </template>
        <section v-else class="panel grid gap-3">
          <h3>
            {{
              week.skipped.length
                ? "Ingreso omitido"
                : "Sin ingreso disponible esta semana"
            }}
          </h3>
          <button
            v-if="next && next.date <= source.input.to"
            class="link"
            @click="
              select(
                next.id,
                differenceInCalendarWeeks(
                  parseISO(next.date),
                  parseISO(week.start),
                  { weekStartsOn: 1 },
                ),
              )
            "
          >
            Próximo ingreso · {{ label(next.date) }} · {{ money(next.amount) }}
          </button>
          <RouterLink v-if="!simulation" class="link" to="/ingresos"
            >Configurar ingresos</RouterLink
          >
        </section>
      </template>
    </template>
    <PlanningConfirmation
      v-if="reviewSheet && base"
      :review="reviewSheet"
      :base="base"
      :demo="!!simulation"
      :save="save"
      @close="reviewSheet = undefined"
      @home="home"
    />
  </div>
</template>
<style>
.planner {
  display: grid;
  gap: 14px;
  padding-bottom: 98px;
  grid-template-columns: minmax(0, 1fr);
  font-variant-numeric: tabular-nums;
  --warning: #ffca76;
  --danger: #ff9696;
  --info: #90c2ff;
}
.light .planner {
  --warning: #935300;
  --danger: #ae2232;
  --info: #1e5baf;
}
.planner .warn {
  color: var(--warning);
}
.planner .info {
  color: var(--info);
}
.planner .danger {
  color: var(--danger);
}
.planner .pair {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.planner .pair h2 {
  padding: 0;
  margin: 0;
}
.planner .period {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 6px;
}
.period button {
  min-height: 44px;
  min-width: 44px;
  display: grid;
  place-items: center;
  font-size: 14px;
}
.planner button:disabled {
  opacity: 0.48;
  cursor: default;
}
.planner summary {
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  padding: 9px 0;
}
.planner .pill.active {
  background: var(--mint);
  color: #05261e;
}
.planner-columns,
.summary-column {
  display: grid;
  gap: 14px;
  align-content: start;
  grid-template-columns: minmax(0, 1fr);
}
.plan-summary {
  background:
    radial-gradient(
      ellipse at top right,
      color-mix(in srgb, var(--mint) 14%, transparent),
      transparent 70%
    ),
    var(--panel);
}
.plan-summary p,
.planner details p {
  font-size: 13px;
  margin: 4px 0;
}
.plan-amount {
  font-weight: 680;
  letter-spacing: -0.055em;
  font-size: clamp(31px, 9vw, 43px);
  color: var(--accent);
}
.plan-amount small {
  margin-left: 6px;
  font-size: 12px;
  letter-spacing: 0;
}
.facts {
  border-block: 1px solid var(--line);
  margin: 16px 0;
  padding: 14px 0;
  display: grid;
  gap: 9px;
  font-size: 13px;
  color: var(--muted);
}
.facts b {
  color: var(--ink);
}
.review-dock {
  position: fixed;
  z-index: 2;
  left: 0;
  right: 0;
  bottom: calc(72px + env(safe-area-inset-bottom));
  padding: 10px 16px;
  background: var(--bg);
  border-top: 1px solid var(--line);
  text-align: center;
}
.review-dock button {
  width: min(100%, 500px);
  min-height: 50px;
}
.planner .floating {
  position: fixed;
  left: 16px;
  right: 16px;
  top: 0;
  z-index: 2;
  background: var(--rail);
  border: 1px solid var(--line);
  padding: calc(10px + env(safe-area-inset-top)) 16px 10px;
  border-radius: 14px;
  font-size: 12px;
}
.floating b {
  font-size: 17px;
  color: var(--accent);
}
@media (min-width: 1000px) {
  .planner-columns {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
    align-items: start;
    gap: 24px;
  }
  .summary-column {
    position: sticky;
    top: 15px;
    max-height: calc(100dvh - 100px);
    overflow-y: auto;
  }
  .planner .floating {
    display: none;
  }
  .review-dock {
    left: 240px;
    bottom: 0;
  }
}
</style>
