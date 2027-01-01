<script setup lang="ts">
import FeedbackPreview from "@/components/interactions/FeedbackPreview.vue";
const settings = {
  animations: "Animaciones",
  sound: "Efectos de sonido",
  vibration: "Vibración",
  celebrations: "Celebraciones",
};
import { useFinance } from "@/stores/finance";
import { cents } from "@/utils/finance";
import Button from "@/components/ui/button/Button.vue";
import { useRouter } from "vue-router";
const s = useFinance(),
  router = useRouter();
function reset() {
  if (window.confirm("¿Restablecer la demo y descartar tus cambios?"))
    s.reset();
}
</script>
<template>
  <section class="panel form">
    <label
      >Nombre<input
        :value="s.data.profile"
        maxlength="40"
        @change="
          s.data.profile =
            ($event.target as HTMLInputElement).value.trim() || 'Usuario'
        "
    /></label>
    <label
      >Moneda<select v-model="s.data.currency">
        <option value="MXN">Peso mexicano (MXN)</option>
      </select></label
    >
    <label class="check"
      >Tema claro<input v-model="s.data.light" type="checkbox"
    /></label>
    <label class="check"
      >Notificaciones simuladas<input v-model="s.data.alerts" type="checkbox"
    /></label>
    <label
      >Porcentaje máximo para apartados · {{ s.data.limit }}%<input
        v-model.number="s.data.limit"
        type="range"
        min="0"
        max="100"
    /></label>
    <label
      >Disponible mínimo (MXN)<input
        type="number"
        min="0"
        step=".01"
        :value="s.data.minimum / 100"
        @change="
          s.data.minimum = Math.max(
            0,
            cents(Number(($event.target as HTMLInputElement).value)),
          )
        "
    /></label>
    <p>
      Las preferencias se guardan automáticamente. Los límites se aplicarán en
      una fase posterior.
    </p>
    <fieldset class="grid gap-4 border-t border-[var(--line)] pt-4">
      <legend class="text-lg font-semibold pr-3">Experiencia</legend>
      <label v-for="(name, key) in settings" :key="key" class="check"
        >{{ name }}<input type="checkbox" v-model="s.data.experience[key]"
      /></label>
      <FeedbackPreview />
    </fieldset>
    <Button variant="secondary" @click="reset"
      >Restablecer datos de demostración</Button
    >
    <Button
      variant="secondary"
      @click="
        s.data.logged = false;
        router.push('/');
      "
      >Cerrar sesión</Button
    >
  </section>
</template>
