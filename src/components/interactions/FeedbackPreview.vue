<script setup lang="ts">
import { ref, onScopeDispose } from "vue";
import { Volume2, Sparkles, Vibrate } from "lucide-vue-next";
import { useFeedback, useMotion } from "@/composables/useFeedback";
import Button from "@/components/ui/button/Button.vue";
import SuccessCelebration from "./SuccessCelebration.vue";
defineProps<{ lab?: boolean }>();
const motion = useMotion();
const { play, vibrate, stop } = useFeedback();
const message = ref(""),
  preview = ref(0);
let timer: number | undefined;
function reset() {
  window.clearTimeout(timer);
  preview.value = 0;
  message.value = "";
  stop();
}
function celebrate() {
  message.value = "";
  window.clearTimeout(timer);
  preview.value++;
  timer = window.setTimeout(() => (preview.value = 0), 1900);
}
async function sound() {
  message.value = (await play("success", true))
    ? ""
    : "Audio no disponible en este navegador.";
}
onScopeDispose(reset);
defineExpose({ reset });
</script>
<template>
  <div class="flex flex-wrap gap-2">
    <Button variant="secondary" class="grow" @click="celebrate"
      ><Sparkles />Probar celebración</Button
    >
    <Button variant="secondary" class="grow" @click="sound"
      ><Volume2 />Probar sonido</Button
    >
    <Button
      v-if="lab"
      variant="secondary"
      class="grow"
      @click="
        message = vibrate([16, 38, 24], true)
          ? 'Vibración solicitada.'
          : 'Vibración no disponible.'
      "
      ><Vibrate />Probar vibración</Button
    >
  </div>
  <p v-if="message" role="status">{{ message }}</p>
  <div v-if="preview" class="relative overflow-hidden py-16">
    <SuccessCelebration :key="preview" :motion="motion" particles />
  </div>
</template>
