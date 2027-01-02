<script setup lang="ts">
import { ref } from "vue";
import { ArrowRight, ChevronsRight } from "lucide-vue-next";
import { useFeedback } from "@/composables/useFeedback";
const props = defineProps<{ label?: string; motion: boolean; busy: boolean }>();
const emit = defineEmits<{ confirm: [] }>();
const { vibrate } = useFeedback();
const track = ref<HTMLElement>(),
  thumb = ref<HTMLElement>();
const dragging = ref(false),
  progress = ref(0);
let pointer: number | undefined,
  start = 0,
  range = 0,
  buzzed = false,
  locked = false;
function down(e: PointerEvent) {
  if (
    !e.isPrimary ||
    e.button !== 0 ||
    locked ||
    props.busy ||
    pointer !== undefined
  )
    return;
  const node = thumb.value!;
  range = track.value!.clientWidth - node.offsetWidth - 12;
  start = e.clientX;
  progress.value = 0;
  pointer = e.pointerId;
  node.setPointerCapture(pointer);
  dragging.value = true;
  buzzed = false;
}
function move(e: PointerEvent) {
  if (e.pointerId !== pointer) return;
  const raw = Math.max(0, Math.min(1, (e.clientX - start) / range));
  progress.value = raw <= 0.9 ? raw : 0.9 + 0.1 * (1 - ((1 - raw) * 10) ** 1.4);
  if (raw >= 0.9 && !buzzed) {
    buzzed = true;
    vibrate(9);
  }
}
function finish(e: PointerEvent, release = false) {
  if (e.pointerId !== pointer) return;
  if (release) move(e);
  pointer = undefined;
  dragging.value = false;
  if (release && progress.value >= 0.9) confirm();
  else progress.value = 0;
}
function confirm() {
  if (locked || props.busy || dragging.value) return;
  locked = true;
  progress.value = 1;
  emit("confirm");
}
</script>
<template>
  <div
    class="slider"
    :class="{ still: !motion, busy, dragging }"
    :style="{ '--p': progress }"
  >
    <div ref="track" class="track" aria-hidden="true">
      <div class="fill"></div>
      <span>{{ label ?? "Desliza para registrar el pago" }}</span><ChevronsRight
        class="hint"
      />
      <div
        ref="thumb"
        class="thumb"
        @pointerdown="down"
        @pointermove="move"
        @pointerup="finish($event, true)"
        @pointercancel="finish($event)"
        @lostpointercapture="finish($event)"
        @dragstart.prevent
      >
        <ArrowRight />
      </div>
    </div>
    <button type="button" :disabled="busy" @click="confirm">
      Confirmar sin deslizar
    </button>
  </div>
</template>
<style scoped>
.slider {
  --spring: 460ms cubic-bezier(0.2, 1.32, 0.36, 1);
  user-select: none;
  text-align: center;
}
.track {
  height: 62px;
  border-radius: 40px;
  background: color-mix(in srgb, var(--accent) 8%, var(--bg));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 24%, transparent);
  display: flex;
  align-items: center;
  position: relative;
  overflow: hidden;
}
.track span {
  font-size: clamp(12px, 3.25vw, 14px);
  font-weight: 560;
  margin: 0 30px 0 60px;
  flex: 1;
  opacity: calc(1 - var(--p) * 2.2);
  transition: opacity 0.24s;
}
.hint {
  position: absolute;
  right: 12px;
  color: var(--accent);
  opacity: calc(0.8 - var(--p));
}
.thumb {
  position: absolute;
  inset: 6px;
  touch-action: none;
  cursor: grab;
  width: 50px;
  height: 50px;
  background: var(--mint);
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: #073528;
  box-shadow: 0 0 18px #44efac38;
  transition: transform var(--spring);
  transform: translate3d(calc(var(--p) * (100cqw - 62px)), 0, 0);
}
.slider {
  container-type: inline-size;
}
.thumb svg {
  transition: transform 0.18s;
}
.thumb:active {
  cursor: grabbing;
  box-shadow:
    inset 0 0 0 3px #0c6c4b35,
    0 0 20px #44efac55;
}
.thumb:active svg {
  transform: scale(0.92) translateX(2px);
}
.fill {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, #14bc8733, #42edac99);
  transform: scaleX(var(--p));
  transform-origin: left;
  opacity: calc(0.4 + var(--p) * 0.6);
  transition:
    transform var(--spring),
    opacity 0.2s;
}
.dragging *,
.still * {
  transition: none;
}
.busy .thumb,
.busy .fill {
  transition: transform 0.11s ease-out;
}
.busy button {
  opacity: 0;
}
button {
  height: 44px;
  color: var(--muted);
  font-size: 13px;
  text-decoration: underline;
  text-underline-offset: 4px;
}
@container (max-width:300px) {
  .track span {
    margin-right: 24px;
    font-size: 12px;
  }
  .hint {
    right: 6px;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .slider:not(.still, .dragging, .busy) .thumb svg {
    animation: nudge 2.8s ease-in-out infinite;
  }
}
@keyframes nudge {
  0%,
  55%,
  100% {
    transform: translateX(0);
  }
  65%,
  80% {
    transform: translateX(3px);
  }
}
</style>
