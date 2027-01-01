<script setup lang="ts">
import { ref, onMounted, onScopeDispose, computed, nextTick } from "vue";
import { X, CircleAlert, Wallet, LockKeyhole } from "lucide-vue-next";
import type { Entry } from "@/types";
import { label, day } from "@/utils/finance";
import { useFinance } from "@/stores/finance";
import { useFeedback, useMotion } from "@/composables/useFeedback";
import {
  usePayment,
  type Register,
  type Balances,
} from "@/composables/usePayment";
import EntryIcon from "./EntryIcon.vue";
import SlideToConfirm from "@/components/interactions/SlideToConfirm.vue";
import SuccessCelebration from "@/components/interactions/SuccessCelebration.vue";
import AnimatedCurrency from "@/components/interactions/AnimatedCurrency.vue";
import Button from "@/components/ui/button/Button.vue";
const props = defineProps<{
  entry: Entry;
  before: Balances;
  register: Register;
}>();
const emit = defineEmits<{ close: [] }>();
const s = useFinance(),
  motion = useMotion();
const { play, vibrate, stop } = useFeedback();
const { confirm, cancel, stage, result } = usePayment(props.register);
const before = props.before;
const control = ref<HTMLElement>();
const dialog = ref<HTMLDialogElement>(),
  focusTarget = ref<HTMLElement>();
const revealed = ref(false),
  finished = ref(false);
const celebrating = computed(
  () => motion.value && s.data.experience.celebrations,
);
const busy = computed(
  () =>
    stage.value === "pending" || (stage.value === "success" && !revealed.value),
);
let disposed = false;
let timer: number | undefined;
onMounted(() => dialog.value?.showModal());
onScopeDispose(() => {
  disposed = true;
  window.clearTimeout(timer);
});
function close() {
  if (cancel()) emit("close");
}
function skip() {
  window.clearTimeout(timer);
  finished.value = true;
  stop();
}
async function run() {
  if (stage.value !== "ready" && stage.value !== "error") return;
  if (control.value) {
    // Align the center of the collapsed track with the success seal.
    const offset = control.value.offsetTop + 31 - 116;
    control.value.style.setProperty("--lift", -offset + "px");
  }
  void play("slide");
  const start = window.performance.now();
  const ok = await confirm();
  if (disposed) return;
  if (!ok) {
    await nextTick();
    focusTarget.value?.focus();
    return;
  }
  const reveal = async () => {
    revealed.value = true;
    void play("success");
    vibrate([16, 38, 24]);
    if (celebrating.value) {
      timer = window.setTimeout(() => {
        void play("finish");
        finished.value = true;
      }, 1580);
    } else finished.value = true;
    await nextTick();
    focusTarget.value?.focus({ preventScroll: true });
  };
  timer = window.setTimeout(
    reveal,
    motion.value ? Math.max(0, 320 - (window.performance.now() - start)) : 0,
  );
}
</script>
<template>
  <dialog
    ref="dialog"
    class="payment"
    :class="{ busy, still: !motion }"
    aria-label="Registro de pago"
    @cancel.prevent="close"
    @click.self="close"
  >
    <section class="panel">
      <button
        v-if="stage !== 'pending'"
        class="close"
        aria-label="Cerrar"
        @click="close"
      >
        <X />
      </button>
      <div
        v-if="revealed && result"
        class="result"
        :class="{ enter: motion && !finished }"
      >
        <SuccessCelebration
          :motion="motion && !finished"
          :particles="celebrating"
        />
        <div class="receipt">
          <h2 ref="focusTarget" tabindex="-1" role="status">
            ¡Pago registrado!
          </h2>
          <p>Una preocupación menos.</p>
          <div class="summary">
            <div>
              <strong>{{ entry.name }}</strong><strong>{{
                s.show(entry.amount)
              }}</strong>
            </div>
            <div>
              <span>Saldo actual</span
              ><AnimatedCurrency
                :from="before.balance"
                :value="result.balance"
                :animate="motion && !finished"
              />
            </div>
            <div>
              <span>Disponible</span
              ><AnimatedCurrency
                :from="before.available"
                :value="result.available"
                :animate="motion && !finished"
              />
            </div>
          </div>
        </div>
        <Button class="w-full" @click="close">Continuar</Button>
        <button v-if="!finished" class="skip" @click="skip">
          Omitir celebración
        </button>
      </div>
      <div v-else-if="stage === 'error'" class="failure">
        <CircleAlert class="mx-auto text-red-400" />
        <h2 ref="focusTarget" role="alert" tabindex="-1">
          No se pudo registrar el pago
        </h2>
        <p>
          El saldo sigue igual. Revisa el almacenamiento de tu navegador o
          vuelve a intentarlo.
        </p>
        <Button @click="run">Reintentar</Button
        ><Button variant="secondary" @click="close">Cancelar</Button>
      </div>
      <div v-else>
        <div class="details">
          <h2>Registrar pago</h2>
          <EntryIcon :entry="entry" />
          <h3>{{ entry.name }}</h3>
          <p>
            {{ entry.date < day() ? "Venció" : "Vence" }} el
            {{ label(entry.date, "d 'de' MMMM 'de' yyyy") }}
          </p>
          <div class="price">{{ s.show(entry.amount) }} <small>MXN</small></div>
          <div class="summary">
            <div>
              <span><LockKeyhole />Dinero apartado</span
              ><strong>{{ s.show(entry.saved) }}</strong>
            </div>
            <div>
              <span><Wallet />Saldo después del pago</span
              ><strong>{{ s.show(before.balance - entry.amount) }}</strong>
            </div>
          </div>
          <p class="notice">
            Solo se registra en Margen. No se transfiere dinero.
          </p>
        </div>
        <div ref="control" class="control">
          <SlideToConfirm :motion="motion" :busy="busy" @confirm="run" />
          <div v-if="busy" class="spinner" role="status">
            <span class="sr-only">Registrando pago</span>
          </div>
        </div>
      </div>
    </section>
  </dialog>
</template>
<style scoped>
.payment {
  max-width: 450px;
  text-align: center;
}
.payment .panel {
  position: relative;
  overflow: hidden;
  background:
    radial-gradient(
      ellipse at 50% 22%,
      color-mix(in srgb, var(--accent) 7%, transparent),
      transparent 52%
    ),
    var(--panel);
  padding-bottom: calc(12px + env(safe-area-inset-bottom));
}
.close {
  z-index: 2;
  color: var(--muted);
}
h2 {
  padding: 0;
  font-size: 17px;
  font-weight: 620;
  outline: 0;
}
h3 {
  justify-content: center;
  font-size: 19px;
  margin: 12px 0 2px;
}
p {
  font-size: 13px;
}
.details :deep(.tile) {
  width: 58px;
  height: 58px;
  border-radius: 19px;
  margin: 25px auto 0;
}
.details :deep(.tile svg) {
  width: 27px;
  height: 27px;
}
.price {
  font-size: clamp(32px, 10vw, 44px);
  font-weight: 660;
  letter-spacing: -0.05em;
  margin: 14px 0 20px;
}
.price small {
  font-size: 13px;
  font-weight: 550;
  letter-spacing: 0;
}
.summary {
  border: 1px solid var(--line);
  border-radius: 16px;
  text-align: left;
  padding: 2px 15px;
  background: color-mix(in srgb, var(--bg) 46%, transparent);
}
.summary > div,
.summary span {
  display: flex;
  align-items: center;
  gap: 7px;
}
.summary > div {
  justify-content: space-between;
  min-height: 48px;
  font-size: 13px;
  flex-wrap: wrap;
  padding: 9px 0;
}
.summary > div + div {
  border-top: 1px solid var(--line);
}
.summary span:first-child {
  color: var(--muted);
}
.summary svg.lucide {
  width: 16px;
  height: 16px;
}
.summary strong:last-child {
  margin-left: auto;
}
.details .summary div:last-child strong {
  color: var(--accent);
}
.notice {
  margin: 17px auto;
  font-size: 12px;
}
.control {
  position: relative;
}
.busy::backdrop {
  background: #01050bd9;
}
.busy .details {
  opacity: 0.06;
  transition: opacity 0.22s;
}
.busy .control {
  animation: lift 0.32s cubic-bezier(0.45, 0, 0.2, 1) both;
}
.busy .control :deep(.track) {
  animation: collapse 0.15s 0.1s ease-in-out both;
}
.spinner {
  position: absolute;
  top: 0;
  left: calc(50% - 31px);
  width: 62px;
  height: 62px;
  border: 3px solid #49e4b033;
  border-top-color: var(--accent);
  border-radius: 50%;
  animation:
    spin 0.58s linear infinite,
    show 0.1s 0.2s both;
}
.result {
  padding: 52px 0 44px;
  position: relative;
}
.result h2 {
  font-size: 26px;
  letter-spacing: -0.04em;
  margin: 30px 0 3px;
}
.result .summary {
  margin: 28px 0 24px;
}
.result .summary div:first-child {
  font-size: 16px;
  min-height: 56px;
}
.result .summary strong:first-child {
  max-width: 55%;
}
.result .summary strong:last-child {
  color: var(--accent);
}
.enter .receipt {
  animation: rise 0.46s 0.32s both;
}
.skip {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 42px;
  font-size: 12px;
  color: var(--muted);
}
.failure {
  display: grid;
  gap: 16px;
  padding: 36px 0 12px;
}
.failure svg.lucide {
  width: 44px;
  height: 44px;
}
.payment.still,
.still *,
.still :deep(*) {
  animation: none !important;
  transition: none !important;
}
.still.busy .control :deep(.track) {
  visibility: hidden;
}
@keyframes lift {
  0%,
  35% {
    transform: translateY(0);
  }
  100% {
    transform: translateY(var(--lift));
  }
}
@keyframes collapse {
  from {
    clip-path: inset(0 round 40px);
  }
  to {
    clip-path: inset(0 calc(50% - 31px) round 40px);
  }
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes show {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(9px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
</style>
