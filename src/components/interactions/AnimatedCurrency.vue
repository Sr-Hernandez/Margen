<script setup lang="ts">
import { ref, watch } from "vue";
import { useFinance } from "@/stores/finance";
const props = defineProps<{ value: number; from?: number; animate: boolean }>();
const s = useFinance();
const display = ref(props.from ?? props.value);
watch(
  () => [props.value, props.animate] as const,
  ([target, animate], _, cleanup) => {
    const initial = display.value;
    if (!animate || initial === target) {
      display.value = target;
      return;
    }
    const start = window.performance.now();
    let frame: number;
    function step(time: number) {
      const t = Math.min(1, Math.max(0, (time - start) / 640));
      display.value = Math.round(target + (initial - target) * (1 - t) ** 3);
      if (t < 1) frame = window.requestAnimationFrame(step);
    }
    frame = window.requestAnimationFrame(step);
    cleanup(() => window.cancelAnimationFrame(frame));
  },
  { immediate: true },
);
</script>
<template>
  <span class="tabular-nums">{{ s.show(display) }}</span>
</template>
