import { planningDefaults } from "@/types";
import type { Data, Entry, Kind } from "@/types";
import { day } from "@/utils/finance";
export const categories = [
  "Alimentos",
  "Transporte",
  "Supermercado",
  "Vivienda",
  "Servicios",
  "Entretenimiento",
  "Salario",
  "Otros",
];
export const defaults = {
  animations: true,
  sound: true,
  vibration: true,
  celebrations: true,
};
export function demo(): Data {
  const friday = (5 - new Date().getDay() + 7) % 7 || 7;
  const entries: Entry[] = [];
  function add(
    kind: Kind,
    name: string,
    amount: number,
    offset: number,
    category: string,
    saved = 0,
    paid = false,
  ) {
    entries.push({
      id: String(entries.length),
      kind,
      name,
      amount,
      date: day(offset),
      category,
      saved,
      paid,
      frequency:
        kind === "bill" ? "Mensual" : kind === "salary" ? "Semanal" : "Única",
    });
  }
  add("expense", "Café de la mañana", 8500, 0, "Alimentos");
  add("expense", "Uber", 12450, 0, "Transporte");
  add("expense", "Supermercado", 74000, -1, "Supermercado");
  add("salary", "Nómina", 400000, friday, "Salario");
  for (let i = 1; i <= 3; i++)
    add("income", "Nómina", 400000, friday - i * 7, "Salario");
  add("income", "Saldo inicial", 270000, -24, "Otros");
  add("bill", "Renta", 500000, 3, "Vivienda", 320000);
  add("bill", "Internet", 60000, 6, "Servicios", 40000);
  add("bill", "Electricidad", 85000, 9, "Servicios", 25000);
  add("bill", "Agua", 32000, -3, "Servicios", 32000, true);
  add("bill", "Netflix", 21900, 14, "Entretenimiento");
  return {
    entries,
    planning: planningDefaults(),
    experience: { ...defaults },
    profile: "Daniel García",
    light: false,
    hidden: false,
    alerts: true,
    limit: 60,
    minimum: 100000,
    logged: true,
    currency: "MXN",
  };
}
