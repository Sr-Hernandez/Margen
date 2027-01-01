<script setup lang="ts">
import { onMounted, ref, onScopeDispose } from "vue";
const props = defineProps<{ motion: boolean; particles: boolean }>();
const burst = ref<HTMLElement>();
const colors = ["#4ee4b2", "#a6ffdb", "#fff", "#e7c781"];
onMounted(() => {
  if (!props.motion || !props.particles || !burst.value || !burst.value.animate)
    return;
  for (const [i, node] of Array.from(burst.value.children).entries()) {
    const angle = i * 2.4;
    const radius = 70 + ((i * 23) % 62);
    const frames = Array.from({ length: 24 }, (_, j) => {
      const t = j / 23,
        distance = 30 + radius * (1 - (1 - t) ** 3);
      const x = Math.cos(angle) * distance,
        y = Math.sin(angle) * distance * 0.72 + 92 * t * t - 38 * t;
      return {
        transform:
          "translate(" +
          x +
          "px," +
          y +
          "px) rotate(" +
          (angle + t * 5) +
          "rad)",
        opacity: Math.max(0, Math.min(t * 9, 1, (1 - t) * 2, (68 - y) / 20)),
      };
    });
    node.animate(frames, {
      duration: 920 + (i % 5) * 84,
      delay: 270 + (i % 4) * 38,
    });
  }
});
onScopeDispose(() =>
  burst.value?.getAnimations?.({ subtree: true }).forEach((a) => a.cancel()),
);
</script>
<template>
  <div class="seal" :class="{ motion, particles }" aria-hidden="true">
    <div v-if="particles && motion" ref="burst" class="burst">
      <span v-for="i in 26" :key="i" :style="{ background: colors[i % 4] }" />
    </div>
    <svg viewBox="0 0 80 80">
      <path
        d="M21 41L34 54L60 27"
        fill="none"
        stroke="#073e31"
        stroke-width="6"
        stroke-linecap="round"
        stroke-linejoin="round"
        pathLength="1"
      />
    </svg>
  </div>
</template>
<style scoped>
.seal {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: linear-gradient(145deg, #a5ffdb, #3ce2a9 68%);
  box-shadow:
    0 0 0 9px #49e4b015,
    0 0 48px #49e4b036;
  position: relative;
  margin: auto;
}
.burst,
.seal:before {
  position: absolute;
  inset: 0;
  border-radius: inherit;
}
.burst span {
  width: 5px;
  height: 8px;
  opacity: 0;
  position: absolute;
  top: 48%;
  left: 48%;
  border-radius: 2px;
}
.burst span:nth-child(odd) {
  height: 5px;
  border-radius: 50%;
}
.motion.particles:before {
  content: "";
  border: 1px solid var(--accent);
  animation: ripple 0.82s 0.27s both;
}
.motion {
  animation: pop 0.68s both;
}
.motion path {
  stroke-dasharray: 1;
  animation: draw 0.38s 0.09s ease-out both;
}
@keyframes draw {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
}
@keyframes ripple {
  from {
    transform: scale(1);
    opacity: 0.8;
  }
  to {
    transform: scale(2.35);
    opacity: 0;
  }
}
@keyframes pop {
  0% {
    transform: scale(0.76);
  }
  42% {
    transform: scale(1);
  }
  60% {
    transform: scale(1.1);
  }
  82% {
    transform: scale(0.97);
  }
  100% {
    transform: scale(1);
  }
}
</style>
