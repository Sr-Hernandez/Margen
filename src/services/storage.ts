import { planningDefaults } from "@/types";
import { demo, defaults } from "@/mocks/demo";
import type { Data } from "@/types";
const key = "margen.demo.v1";
export function load(): Data {
  const raw = localStorage.getItem(key);
  if (!raw) return demo();
  const data: Data = JSON.parse(raw);
  data.planning ??= planningDefaults();
  if (data.planning.version !== 2)
    throw new Error("Versión local incompatible");
  data.experience = { ...defaults, ...data.experience };
  return data;
}
export function save(data: Data) {
  const raw = JSON.stringify(data);
  if (localStorage.getItem(key) !== raw) localStorage.setItem(key, raw);
}

// Compare against the last read before publishing a planner operation.
export const stored = () => localStorage.getItem(key);
