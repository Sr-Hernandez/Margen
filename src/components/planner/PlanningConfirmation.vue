<script setup lang="ts">
import { shallowRef, ref, onMounted, computed, nextTick } from "vue";
import { X, Landmark } from "lucide-vue-next";
import type { Review } from "@/adapters/financeAdapter";
import { weekPlan, type ContributionPreview } from "@/domain/finance";
import { useMotion, useFeedback } from "@/composables/useFeedback";
import { useFinance } from "@/stores/finance";
import { money } from "@/utils/finance";
import SlideToConfirm from "@/components/interactions/SlideToConfirm.vue";
import SuccessCelebration from "@/components/interactions/SuccessCelebration.vue";
import Button from "@/components/ui/button/Button.vue";
import PlanningImpact from "./PlanningImpact.vue";
import PlanningAlerts from "./PlanningAlerts.vue";
const props = defineProps<{
  review: Review;
  base: ContributionPreview;
  save: (consent: boolean) => ContributionPreview;
  demo: boolean;
}>();
const emit = defineEmits<{ close: []; home: [] }>();
const dialog = ref<HTMLDialogElement>(),
  consent = ref(false),
  failed = ref(false),
  attempt = ref(0),
  done = ref(false);
const motion = useMotion(),
  s = useFinance(),
  { play, vibrate } = useFeedback();
const { preview, row, week } = props.review;
const committed = shallowRef<ContributionPreview>();
const warning = computed(
  () =>
    committed.value?.report.plans.find((p) => p.missing && p.deadline) ??
    committed.value?.report.plans.find((p) => p.missing),
);
const organized = computed(
  () =>
    committed.value &&
    weekPlan(committed.value, row.income.date).state === "CONFIRMED",
);
onMounted(() => dialog.value?.showModal());
async function confirm() {
  if (done.value || (preview.requiresAuthorization && !consent.value)) return;
  try {
    committed.value = props.save(consent.value);
  } catch {
    failed.value = true;
    consent.value = false;
    attempt.value++;
    return;
  }
  done.value = true;
  void play("success");
  vibrate([16, 38, 24]);
  await nextTick();
  dialog.value?.scrollTo(0, 0);
  dialog.value?.querySelector("h2")?.focus();
}
</script>
<template>
  <dialog
    ref="dialog"
    aria-label="Revisión de apartados"
    @cancel.prevent="emit('close')"
    @click.self="emit('close')"
    :class="{ still: !motion }"
  >
    <section class="panel relative grid gap-4">
      <button class="close" aria-label="Cerrar" @click="emit('close')">
        <X />
      </button>
      <div v-if="done" class="text-center grid gap-4 pt-8">
        <SuccessCelebration
          :motion="motion && s.data.experience.celebrations"
          :particles="motion && s.data.experience.celebrations"
        />
        <h2 tabindex="-1" role="status" class="justify-center pr-0!">
          {{
            !organized ||
            warning ||
            week.protection?.shortfall ||
            preview.summary.uncoveredExpenses
              ? "Apartados registrados"
              : "¡Tu semana está organizada!"
          }}
        </h2>
        <strong class="text-2xl accent"
          >{{ money(row.manual) }} apartados</strong
        >
        <p>
          {{ money(row.free) }} libres de este ingreso después de gastos
          previstos.
        </p>
        <p v-if="warning" class="warn">
          Quedan {{ money(warning.missing) }} pendientes para {{ warning.name
          }}{{ warning.deadline ? "" : " sin fecha definida" }}.
        </p>
        <p v-if="week.protection?.shortfall" class="warn">
          Tu margen queda {{ money(week.protection.shortfall) }} por debajo del
          mínimo.
        </p>
        <Button @click="emit('home')">{{
          demo ? "Volver al simulador" : "Volver al inicio"
        }}</Button>
      </div>
      <template v-else>
        <div>
          <h2>Revisar apartados</h2>
          <strong class="text-3xl accent">{{ money(row.manual) }}</strong>
        </div>
        <h3><Landmark />Distribución en BBVA y efectivo</h3>
        <div v-for="g in review.groups" :key="g.name">
          <div class="pair">
            <strong>{{ g.name }}</strong><strong>{{ money(g.total) }}</strong>
          </div>
          <p
            v-for="(item, i) in g.items.filter(
              (item) => g.items.length > 1 || item.name !== g.name,
            )"
            :key="i"
            class="pair pl-3"
          >
            {{ item.name }}<span>{{ money(item.amount) }}</span>
          </p>
        </div>
        <p
          v-for="e in preview.edits.filter((e) => !e.amount)"
          :key="e.occurrenceId"
        >
          {{ preview.report.plans.find((p) => p.id === e.occurrenceId)?.name }}
          · sin aportación
        </p>
        <div class="pair">
          Libre del ingreso <strong>{{ money(row.free) }}</strong>
        </div>
        <PlanningAlerts :preview="preview" />
        <PlanningImpact :preview="preview" :base="base" :after="week.end" />
        <label
          v-if="preview.requiresAuthorization"
          class="flex items-start gap-3 warn"
          ><input class="shrink-0" type="checkbox" v-model="consent" />Acepto
          reducir mi protección en {{ money(preview.protectionImpact) }} solo
          para esta operación. El mínimo semanal es
          {{ money(week.protection!.requested) }} y quedarán
          {{ money(week.protection!.free) }}.</label
        >
        <p v-if="demo">Simulación aislada. No realices movimientos reales.</p>
        <p v-else>
          Realiza estos apartados en tu banco y confirma cuando hayas terminado.
          Margen solo registra tu decisión.
        </p>
        <p v-if="failed" role="alert" class="danger">
          No se confirmó. Revisa el almacenamiento o recarga si cambió el plan.
          No repitas los movimientos en tu banco.
        </p>
        <SlideToConfirm
          :key="attempt"
          :busy="preview.requiresAuthorization && !consent"
          :motion="motion"
          label="Desliza para confirmar apartados"
          @confirm="confirm"
        />
        <button @click="emit('close')" class="muted min-h-11">Cancelar</button>
      </template>
    </section>
  </dialog>
</template>
<style scoped>
.still {
  animation: none;
}
dialog .panel {
  font-size: 14px;
}
</style>
