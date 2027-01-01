<script setup lang="ts">
import { ref } from "vue";
import { demo } from "@/mocks/demo";
import { totals } from "@/utils/finance";
import PaymentConfirmation from "@/components/financial/PaymentConfirmation.vue";
import FeedbackPreview from "@/components/interactions/FeedbackPreview.vue";
import Button from "@/components/ui/button/Button.vue";
const { entries } = demo();
const rent = entries.find((b) => b.name === "Renta")!;
const before = totals(entries);
const mode = ref<"success" | "error" | null>(null);
const preview = ref<InstanceType<typeof FeedbackPreview>>();
function simulate() {
  if (mode.value === "error") throw new Error("Error simulado");
  return totals(entries.map((e) => (e === rent ? { ...e, paid: true } : e)));
}
function reset() {
  mode.value = null;
  preview.value?.reset();
}
</script>
<template>
  <section class="panel form">
    <p>Simulación local. Tus movimientos y saldos no cambian.</p>
    <Button
      @click="
        reset();
        mode = 'success';
      "
      >Simular pago de renta · $5,000</Button
    >
    <FeedbackPreview ref="preview" lab />
    <Button
      variant="secondary"
      @click="
        reset();
        mode = 'error';
      "
      >Simular error de pago</Button
    >
    <Button variant="secondary" @click="reset">Reiniciar simulación</Button>
    <PaymentConfirmation
      v-if="mode"
      :entry="rent"
      :before="before"
      :register="simulate"
      @close="reset"
    />
  </section>
</template>
