<script setup lang="ts">
import { computed } from "vue";
import { CalendarCheck, ArrowRight } from "lucide-vue-next";
import { usePlanner } from "@/stores/planner";
import { useFinance } from "@/stores/finance";
import { label } from "@/utils/finance";
const planner = usePlanner(),
  s = useFinance();
planner.refresh();
const context = computed(() => {
  const live = planner.source;
  if (!live) return;
  const { week, preview } = live;
  const pending = week.receipts.find(
    (r) => r.status === "expected" && r.date <= planner.today,
  );
  const next = preview.report.original.projection.receipts.find(
    (r) => r.status === "expected" && r.date > planner.today,
  );
  const row =
    week.rows.find(
      (r) =>
        r.income.status === "received" &&
        r.state !== "CONFIRMED" &&
        !r.income.extraordinary,
    ) ?? week.rows.find((r) => r.income.status === "received");
  const name = s.data.profile.split(" ")[0];
  if (pending)
    return {
      title: "Es momento de organizar tu semana",
      detail:
        pending.name +
        " prevista " +
        (pending.date === planner.today
          ? "para hoy"
          : "el " + label(pending.date)),
      amount: s.show(pending.amount),
      action: "Confirmar ingreso",
    };
  if (row && week.state === "CONFIRMED")
    return {
      title:
        preview.summary.datedShortfall || preview.summary.uncoveredExpenses
          ? "Apartados registrados"
          : "Tu semana está organizada",
      detail:
        s.show(week.confirmed) +
        " apartados · " +
        s.show(week.plannedExpenses) +
        " en gastos previstos",
      amount:
        s.show(week.free) +
        " libres en el plan" +
        (preview.summary.hasWarnings ? " · Revisar avisos" : ""),
      action: "Ver planificación",
    };
  if (row)
    return {
      title:
        week.state === "PARTIALLY_CONFIRMED"
          ? "Continúa con tu semana"
          : (label(planner.today, "EEEE") === "viernes"
              ? "¡Es viernes, "
              : "Hola, ") +
            name +
            "!",
      detail: "Recibiste " + s.show(row.income.amount),
      amount:
        week.state === "PARTIALLY_CONFIRMED"
          ? s.show(row.suggested) + " por distribuir"
          : row.proposed.length + " aportaciones sugeridas esta semana",
      action:
        week.state === "PARTIALLY_CONFIRMED"
          ? "Continuar planificación"
          : "Organizar mi sueldo",
    };
  return {
    title: next ? "Próximo ingreso" : "Organiza tu semana",
    detail: next
      ? next.name + " · " + label(next.date, "EEEE d 'de' MMMM")
      : "Agrega un ingreso para empezar",
    amount: next ? s.show(next.amount) + " previstos" : "",
    action: "Ver planificación",
  };
});
</script>
<template>
  <RouterLink to="/planificador" class="panel tip grid content-center gap-4">
    <h3><CalendarCheck />Planificador semanal</h3>
    <template v-if="context"
      ><strong class="text-xl tracking-tight">{{ context.title }}</strong>
      <div>
        <p>{{ context.detail }}</p>
        <b>{{ context.amount }}</b>
      </div>
      <span class="link">{{ context.action }} <ArrowRight /></span
    ></template>
    <p v-else>Revisa tus saldos y movimientos antes de planificar.</p>
  </RouterLink>
</template>
