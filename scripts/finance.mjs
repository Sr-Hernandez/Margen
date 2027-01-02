import { runnerImport } from "vite";
const load = async (path) =>
  (
    await runnerImport("./src/domain/finance/" + path + ".ts", {
      configFile: false,
    })
  ).module;
const { project } = await load("index");
const { scenario } = await load("scenarios/chihuahua");
const report = project(scenario);
const money = (c) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(
    c / 100,
  );
const labels = {
  "unknown-date": "Fecha desconocida",
  "depends-on-forecast": "Depende de ingresos previstos",
  "income-shortfall": "Ingreso insuficiente",
  "window-income": "Revisar ingresos dentro de la ventana",
  partial: "Cobertura parcial",
  "no-income": "Sin ingresos elegibles",
  overdue: "Vencida",
  excess: "Excedente",
  "horizon-shortfall": "Déficit del horizonte",
  "unassigned-expense": "Gasto sin ingreso asociado",
  "deadline-shortfall": "Faltan recursos al vencimiento",
};
const names = new Map(report.plans.map((p) => [p.id, p.name]));
console.log("Margen · Chihuahua · MXN · " + report.from + " a " + report.to);
console.table(
  report.rows.map((r) => ({
    Fecha: r.income.date,
    Ingreso: money(r.income.amount),
    ...Object.fromEntries(
      r.proposed.map((c) => [names.get(c.occurrenceId), money(c.amount)]),
    ),
    Gasolina: money(r.expense),
    Comprometido: money(r.required),
    Libre: money(r.free),
    Acumulado: money(r.accumulated),
    Aviso: r.shortfall
      ? "Faltan " + money(r.shortfall)
      : r.income.status === "expected"
        ? "Previsto"
        : "Recibido",
  })),
);
console.table(
  report.plans.map((p) => ({
    Obligación: p.name,
    Objetivo: p.target ?? "Sin fecha",
    Límite: p.deadline ?? "Sin fecha",
    Pendiente: money(p.pending),
    Avisos: p.warnings.map((w) => labels[w]).join(", ") || "—",
  })),
);
console.table(
  report.byObligation.map((g) => ({
    Concepto: g.name,
    Compromiso: money(g.total),
  })),
);
console.log(
  "Ingresos",
  money(report.totals.income),
  "· Gastos previstos",
  money(report.totals.expenses),
  "· Comprometido",
  money(report.totals.committed),
  "· Libre proyectado",
  money(report.totals.free),
);
console.log("Avisos:", report.warnings.map((w) => labels[w]).join(", "));
