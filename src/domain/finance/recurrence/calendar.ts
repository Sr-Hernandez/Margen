import {
  addDays,
  startOfWeek,
  addMonths,
  format,
  parseISO,
  getDaysInMonth,
  setDate,
  differenceInCalendarWeeks,
} from "date-fns";
import type { Day, Schedule } from "../models";

export function civil(day: Day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith("0000"))
    throw new RangeError("Invalid civil date");
  const d = parseISO(day + "T12:00:00");
  if (Number.isNaN(d.getTime()) || format(d, "yyyy-MM-dd") !== day)
    throw new RangeError("Invalid calendar day: " + day);
  return d;
}
function asDay(d: Date) {
  if (!Number.isFinite(d.getTime()) || d.getFullYear() > 9999)
    throw new RangeError("Date out of range");
  return format(d, "yyyy-MM-dd");
}
export function daysAfter(day: Day, n: number) {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError("Invalid days");
  return asDay(addDays(civil(day), n));
}
export function weekIndex(from: Day, to: Day) {
  return differenceInCalendarWeeks(civil(to), civil(from), { weekStartsOn: 1 });
}
export function monthDay(date: Day, day: number) {
  if (!Number.isInteger(day) || day < 1 || day > 31)
    throw new RangeError("Invalid day of month");
  const d = civil(date);
  return asDay(setDate(d, Math.min(day, getDaysInMonth(d))));
}
export function dates(
  rule: Schedule,
  from: Day,
  to: Day,
  includeNext = false,
): Day[] {
  civil(from);
  civil(to);
  const anchor = civil(rule.anchor);
  if (rule.start) civil(rule.start);
  if (rule.end) civil(rule.end);
  if (from > to || (rule.end && rule.end < (rule.start ?? rule.anchor)))
    throw new RangeError("Invalid range");
  if (rule.unit === "explicit") {
    const list = [rule.anchor, ...rule.events];
    let previous = "";
    const selected: Day[] = [];
    for (const day of list) {
      civil(day);
      if (day <= previous) throw new RangeError("Unordered event dates");
      previous = day;
      if (
        day < from ||
        (rule.start && day < rule.start) ||
        (rule.end && day > rule.end)
      )
        continue;
      if (day <= to || includeNext) selected.push(day);
      if (day > to) break;
    }
    return selected;
  }
  const n = rule.unit === "once" ? 1 : (rule.every ?? 1);
  if (!Number.isSafeInteger(n) || n < 1)
    throw new RangeError("Invalid recurrence");
  const result: Day[] = [];
  const lower = rule.start && rule.start > from ? rule.start : from;
  for (let i = 0; ; i++) {
    // Always advance from the original anchor, never from a clamped February.
    const date =
      rule.unit === "once"
        ? rule.anchor
        : asDay(
            rule.unit === "week"
              ? addDays(anchor, 7 * i * n)
              : addMonths(anchor, i * n * (rule.unit === "year" ? 12 : 1)),
          );
    if (rule.end && date > rule.end) break;
    if (date >= lower && (date <= to || includeNext)) result.push(date);
    if (
      rule.unit === "once" ||
      (date > to && (!includeNext || date >= lower)) ||
      date === rule.end ||
      (date === to && !includeNext)
    )
      break;
  }
  return result;
}

export function monday(date: Day) {
  return asDay(startOfWeek(civil(date), { weekStartsOn: 1 }));
}
