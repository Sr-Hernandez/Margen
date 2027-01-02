import { runnerImport } from "vite";
import { performance } from "node:perf_hooks";
import { addMonths, format, parseISO, subDays } from "date-fns";
const engine = (
  await runnerImport("./src/domain/finance/index.ts", { configFile: false })
).module;
const policy = { mode: "COMBINED", basisPoints: 4000, fixedMinimum: 200000 };
function fixture(months, count) {
  const from = "2027-01-08";
  const input = {
    from,
    to: format(subDays(addMonths(parseISO(from), months), 1), "yyyy-MM-dd"),
    openingBalance: 0,
    incomes: [
      {
        id: "salary",
        name: "Salary",
        amount: 550000,
        schedule: { unit: "week", anchor: from },
      },
    ],
    changes: [{ incomeId: "salary", date: from, status: "received" }],
    obligations: Array.from({ length: count }, (_, i) => ({
      id: "b" + i,
      name: "Bill " + i,
      amount: 15000 + i * 370,
      schedule: { unit: "month", anchor: "2027-01-" + (17 + (i % 14)) },
    })),
    expenses: [
      {
        id: "fuel",
        name: "Fuel",
        amount: 50000,
        schedule: { unit: "week", anchor: from },
      },
    ],
  };
  const edits = input.obligations
    .slice(0, 5)
    .map((b) => ({
      occurrenceId: b.id + "@" + b.schedule.anchor,
      incomeId: "salary@" + from,
      amount: 5000,
    }));
  return { input, edits };
}
const samples = 20;
const rows = [];
const cases = [1, 3, 6, 12].flatMap((months) =>
  [5, 15, 30].map((count) => ({ months, count, stress: false })),
);
cases.push({ months: 12, count: 30, stress: true });
for (const { months, count, stress } of cases) {
  const { input, edits } = fixture(months, count);
  if (stress) input.changes[0].amount = 260000;
  const row = {
    Meses: months,
    Obligaciones: count,
    Sueldo: stress ? "Reducido" : "Normal",
  };
  for (const n of [0, 1, 5]) {
    const selected = edits.slice(0, n);
    const run = () => engine.previewContributions(input, policy, selected);
    for (let i = 0; i < 4; i++) run();
    const times = Array.from({ length: samples }, () => {
      const start = performance.now();
      run();
      return performance.now() - start;
    }).sort((a, b) => a - b);
    row[n + " mediana"] = Number(((times[9] + times[10]) / 2).toFixed(2));
    row[n + " p95"] = Number(times[Math.ceil(0.95 * samples) - 1].toFixed(2));
  }
  rows.push(row);
}
console.log(
  "Milisegundos · 4 calentamientos + 20 muestras por caso · 0, 1 y 5 ajustes · Node " +
    process.version,
);
console.table(rows);
