<script setup lang="ts">
import { computed, ref } from "vue";
import {
  addMonths,
  format,
  parseISO,
  startOfMonth,
  getDaysInMonth,
  getISODay,
  addDays,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-vue-next";
import { day, label } from "@/utils/finance";
import { useFinance } from "@/stores/finance";
import { useSheet } from "@/stores/sheet";
const s = useFinance(),
  sheet = useSheet(),
  selected = ref(day());
const start = computed(() => startOfMonth(parseISO(selected.value)));
const days = computed(() =>
  Array.from({ length: getDaysInMonth(start.value) }, (_, i) =>
    format(addDays(start.value, i), "yyyy-MM-dd"),
  ),
);
function move(n: number) {
  selected.value = format(addMonths(start.value, n), "yyyy-MM-dd");
}
const types = [
  "Ingreso",
  "Vencimiento",
  "Pago realizado",
  "Apartado sugerido (simulado)",
];
const events = computed(() => {
  const items = s.data.entries
    .filter((e) => e.kind !== "expense")
    .map((e) => ({
      e,
      date: e.date,
      type: e.paid ? 2 : e.kind === "bill" ? 1 : 0,
      value: e.amount,
    }));
  if (s.suggestion?.value)
    items.push({
      e: s.suggestion.bill,
      date: day(),
      type: 3,
      value: s.suggestion.value,
    });
  return items;
});
function on(date: string) {
  return events.value.filter((event) => event.date === date);
}
</script>
<template>
  <section class="panel">
    <h2 class="capitalize">
      <button aria-label="Mes anterior" @click="move(-1)">
        <ChevronLeft /></button
      >{{ label(selected, "MMMM yyyy")
      }}<button aria-label="Mes siguiente" @click="move(1)">
        <ChevronRight />
      </button>
    </h2>
    <div class="calendar">
      <small v-for="w in 'LMXJVSD'" :key="w">{{ w }}</small>
      <button
        v-for="(date, i) in days"
        :key="date"
        :style="{ gridColumn: i === 0 ? getISODay(start) : undefined }"
        :aria-pressed="selected === date"
        @click="selected = date"
      >
        {{ i + 1
        }}<span class="flex gap-1 justify-center"
          ><i
            v-for="t in new Set(on(date).map((event) => event.type))"
            :key="t"
            :class="'event' + t"
        /></span>
      </button>
    </div>
    <div class="flex flex-wrap gap-3 my-5">
      <small v-for="(type, t) in types" :key="type"
        ><i :class="'event' + t" /> {{ type }}</small
      >
    </div>
    <h4>{{ label(selected, "EEEE d 'de' MMMM") }}</h4>
    <button
      v-for="event in on(selected)"
      :key="event.type + event.e.id"
      class="row"
      @click="
        sheet.open(
          event.e,
          event.type === 3 ? 'reserve' : 'detail',
          event.value,
        )
      "
    >
      <i :class="'event' + event.type" /><span class="grow"
        >{{ event.e.name
        }}<small class="block">{{ types[event.type] }}</small></span
      >{{ s.show(event.value) }}
    </button>
    <p v-if="!on(selected).length">Sin eventos para este día.</p>
  </section>
</template>
