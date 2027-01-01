import { demo } from "@/mocks/demo";
import type { Data } from "@/types";
const key = "margen.demo.v1";
export function load(): Data {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : demo();
}
export function save(data: Data) {
  localStorage.setItem(key, JSON.stringify(data));
}
