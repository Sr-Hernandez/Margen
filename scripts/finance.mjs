import { runnerImport } from "vite";
const load = async (path) =>
  (
    await runnerImport("./src/domain/finance/" + path + ".ts", {
      configFile: false,
    })
  ).module;
const {
  project,
  planWithProtection,
  previewContributions,
  prepareBatch,
  authorizeException,
  confirmContributions,
  weekPlan,
} = await load("index");
const { scenario } = await load("scenarios/chihuahua");
const { scenarios } = await load("scenarios/protection");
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
function original() {
  const report = project(scenario);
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
}
const reasons = {
  PROTECTED_MINIMUM: "mínimo protegido",
  PROTECTION_SHORTFALL: "protección insuficiente",
  CONTRIBUTION_ANTICIPATED: "aportación anticipada",
  CONTRIBUTION_RESCHEDULED: "aportación reprogramada",
  DEADLINE_WINDOW_USED: "uso de la ventana de pago",
  ORIGINAL_DISTRIBUTION: "reparto original",
  INSUFFICIENT_INCOME: "ingresos insuficientes",
  IMPOSSIBLE_COVERAGE: "cobertura imposible",
  MANUAL_OVERRIDE: "ajuste manual",
  EXTRAORDINARY_INCOME_EXCLUDED: "extraordinario excluido",
  UNKNOWN_DEADLINE: "sin fecha conocida",
  DEADLINE_CONSTRAINT: "fecha límite",
  CONFIRMED_CONTRIBUTION: "aportación confirmada",
};
function simulate(name) {
  const { input, policy, edit } = scenarios[name];
  const p = planWithProtection(input, policy, edit);
  const d = p.diagnostics;
  console.log("\nMargen · " + name + " · " + policy.mode + " · MXN");
  console.table(
    p.rows.map((r) => {
      const w = p.weeks.find((w) => w.week === r.week);
      return {
        Fecha: r.income.date,
        Ingreso: money(r.income.amount),
        Protección: money(w?.requested ?? 0),
        Original: money(r.original),
        Ajustado: money(r.required),
        Libre: money(r.free),
        Cambio: money(r.difference),
        "Falta protección": money(w?.shortfall ?? 0),
        Avisos: r.income.extraordinary
          ? "Extraordinario"
          : r.manual
            ? "Manual"
            : r.income.status === "expected"
              ? "Previsto"
              : "Recibido",
      };
    }),
  );
  console.log(
    "Comprometido",
    money(p.totals.originalCommitted),
    "→",
    money(p.totals.committed),
    "· Libre",
    money(p.original.totals.free),
    "→",
    money(p.totals.free),
    "· Redistribuido",
    money(p.totals.redistributed),
  );
  console.log(
    "Faltante",
    money(d.shortfall),
    "· Sin protección",
    money(d.withoutProtection),
    "· ¿Bastaría reducir la protección?",
    d.canResolveByReducingProtection ? "Sí" : "No aplica o no basta",
  );
  console.log(
    "Falta para el mínimo",
    money(d.protectionShortfall),
    "· Gastos sin cubrir",
    money(d.expenseShortfall),
    "· Restricción por fechas",
    money(d.dateGap),
  );
  if (d.causes.length)
    console.log("Diagnóstico:", d.causes.map((c) => reasons[c]).join(", "));
  for (const e of p.events) {
    const bill = p.plans.find((b) => b.id === e.occurrenceId);
    console.log(
      [
        bill?.name,
        e.incomeId ?? e.deadline,
        reasons[e.type],
        e.type === e.reason ? undefined : reasons[e.reason],
        money(e.originalAmount) + " → " + money(e.adjustedAmount),
        "(" + money(e.difference) + ")",
        e.affectedIncomeDates.join(", "),
      ]
        .filter(Boolean)
        .join(" · "),
    );
  }
  for (const b of p.plans.filter((b) => b.deadline && b.missing))
    console.log("Faltan", money(b.missing), "para", b.name, "al", b.deadline);
}
const { planningScenarios, developmentPolicy } =
  await load("scenarios/planning");
function simulateBatch(name) {
  const { input, edits, confirm, authorize } = planningScenarios[name];
  const initial = previewContributions(input, developmentPolicy);
  const selected = previewContributions(input, developmentPolicy, edits);
  const command = prepareBatch(selected, name);
  const final = confirm
    ? confirmContributions(
        input,
        developmentPolicy,
        authorize ? authorizeException(command) : command,
      ).preview
    : selected;
  console.log("\nMargen · " + name + " · " + weekPlan(final, input.from).state);
  console.table(
    final.distributions.map((r, i) => ({
      Fecha: r.income.date,
      Fuente: r.income.name,
      Ingreso: money(r.income.amount),
      Original: money(initial.distributions[i].reserved),
      Elegido: money(selected.distributions[i].manual),
      Confirmado: money(r.confirmed),
      Sugerido: money(r.suggested),
      Gastos: money(r.expense),
      Compromiso: money(r.required),
      Libre: money(r.free),
      Cambio: money(r.required - initial.distributions[i].required),
    })),
  );
  console.table(
    selected.differences.map((c) => ({
      Ingreso: c.incomeId,
      Objetivo: c.occurrenceId,
      Original: money(c.originalAmount),
      Ajustado: money(c.amount),
      Cambio: money(c.delta),
    })),
  );
  const s = final.summary;
  console.log(
    "Saldo",
    money(s.actual.balance),
    "· Reserva real",
    money(s.actual.reserved),
    "· Libre confirmado",
    money(s.actual.free),
    "· Libre proyectado al corte",
    money(s.projectedFree),
  );
  console.log(
    "Faltante obligatorio",
    money(s.datedShortfall),
    "· Provisional",
    money(s.provisionalGap),
    "· Protección",
    money(s.protectionShortfall),
    "· Gasto sin cubrir",
    money(s.uncoveredExpenses),
    "· Deuda flexible",
    money(s.flexibleDebt),
  );
  console.log(
    "Impacto en protección",
    money(selected.protectionImpact),
    "· Excepción autorizada",
    authorize ? "sí" : "no",
    "· Avisos",
    s.risks.join(", "),
  );
}
const names = [...Object.keys(scenarios), ...Object.keys(planningScenarios)];
const option =
  process.argv
    .slice(2)
    .find((a) => a.startsWith("--scenario="))
    ?.split("=")[1] ?? "default";
if (option !== "all" && !names.includes(option))
  throw new Error(
    "Escenario desconocido. Opciones: " + names.join(", ") + ", all",
  );
for (const name of option === "all" ? names : [option]) {
  if (name === "default") original();
  if (Object.hasOwn(planningScenarios, name)) simulateBatch(name);
  else simulate(name);
}
