import { addDays, format, parseISO, differenceInCalendarDays } from "date-fns";
import { es } from "date-fns/locale";
import type { Entry } from "@/types";
export const day = (offset = 0) =>
  format(addDays(new Date(), offset), "yyyy-MM-dd");
export const label = (date: string, pattern = "d 'de' MMM") =>
  format(parseISO(date), pattern, { locale: es });
export const remaining = (date: string) =>
  differenceInCalendarDays(parseISO(date), new Date());
export const cents = (value: number) => Math.round(value * 100);
const formatter = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});
export const money = (value: number) => formatter.format(value / 100);
export function totals(items: Entry[]) {
  let balance = 0,
    reserved = 0;
  for (const item of items) {
    if (item.kind === "expense") balance -= item.amount;
    if (item.kind === "income") balance += item.amount;
    if (item.kind === "bill") {
      if (item.paid) balance -= item.amount;
      else reserved += item.saved;
    }
  }
  return { balance, reserved, available: balance - reserved };
}
export function transfer(item: Entry, value: number, available: number) {
  if (
    item.kind !== "bill" ||
    item.paid ||
    !Number.isSafeInteger(value) ||
    value > Math.max(0, available) ||
    item.saved + value < 0 ||
    item.saved + value > item.amount
  )
    return false;
  item.saved += value;
  return true;
}
