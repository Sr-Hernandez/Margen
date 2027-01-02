<script setup lang="ts">
import FeedbackPreview from "@/components/interactions/FeedbackPreview.vue";
const settings = {
  animations: "Animaciones",
  sound: "Efectos de sonido",
  vibration: "Vibración",
  celebrations: "Celebraciones",
};
import { useFinance } from "@/stores/finance";
import PlannerSettings from "@/components/planner/PlannerSettings.vue";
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
    <PlannerSettings />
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
