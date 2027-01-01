import { computed, onScopeDispose, ref } from "vue";
import { useFinance } from "@/stores/finance";
export function useMotion() {
  const store = useFinance();
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = ref(media.matches);
  const update = () => (reduced.value = media.matches);
  media.addEventListener("change", update);
  onScopeDispose(() => media.removeEventListener("change", update));
  return computed(() => !reduced.value && store.data.experience.animations);
}
const tones = {
  slide: [[420, 0, 0.11]],
  success: [
    [554.37, 0, 0.32],
    [830.61, 0.075, 0.36],
    [1108.73, 0.155, 0.41],
  ],
  finish: [
    [1661.22, 0, 0.24],
    [2217.46, 0.035, 0.27],
  ],
};
export function useFeedback() {
  const store = useFinance();
  let context: AudioContext | undefined;
  let disposed = false;
  let voice: GainNode | undefined;
  function vibrate(pattern: number | number[], preview = false) {
    try {
      return (
        (preview || store.data.experience.vibration) &&
        !!navigator.vibrate?.(pattern)
      );
    } catch {
      return false;
    }
  }
  function stop() {
    if (context && voice) {
      voice.gain.setTargetAtTime(0, context.currentTime, 0.008);
      voice = undefined;
    }
  }
  async function play(name: keyof typeof tones, preview = false) {
    if (disposed || (!preview && !store.data.experience.sound)) return false;
    try {
      const ctx = (context ??= new AudioContext());
      if (ctx.state !== "running") await ctx.resume();
      if (disposed || ctx.state !== "running") return false;
      stop();
      const gain = (voice = ctx.createGain());
      gain.connect(ctx.destination);
      gain.gain.value = name === "success" ? 0.055 : 0.025;
      const start = ctx.currentTime;
      let active = 0;
      for (const [hz, offset, duration] of tones[name]) {
        const osc = ctx.createOscillator(),
          envelope = ctx.createGain();
        osc.frequency.value = hz;
        const t = start + offset;
        envelope.gain.setValueAtTime(0, t);
        envelope.gain.linearRampToValueAtTime(1, t + 0.009);
        envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration);
        osc.connect(envelope).connect(gain);
        active++;
        osc.onended = () => {
          osc.disconnect();
          envelope.disconnect();
          if (!--active) gain.disconnect();
        };
        osc.start(t);
        osc.stop(t + duration);
      }
      return true;
    } catch {
      return false;
    }
  }
  onScopeDispose(() => {
    disposed = true;
    void context?.close().catch(() => {});
  });
  return { play, vibrate, stop };
}
