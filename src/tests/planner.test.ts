import { afterEach, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { effectScope, nextTick } from "vue";
import { usePlanner } from "@/stores/planner";
import { useFinance } from "@/stores/finance";
import { useWeeklyPlanner } from "@/composables/useWeeklyPlanner";
import { demo } from "@/mocks/demo";
import { load } from "@/services/storage";
import { previewContributions } from "@/domain/finance";
import { bankGroups, review } from "@/adapters/financeAdapter";
import { scenario } from "@/domain/finance/scenarios/chihuahua";
import {
  choices,
  developmentPolicy,
} from "@/domain/finance/scenarios/planning";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
function setup() {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2027, 0, 8, 12));
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn(() => 1),
  );
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  const data = demo();
  const salary = data.entries.find((e) => e.kind === "salary")!;
  salary.date = "2027-01-08";
  salary.amount = 550000;
  data.entries = data.entries.filter(
    (e) =>
      (e.kind === "bill" && !e.paid) ||
      e.kind === "salary" ||
      e.name === "Saldo inicial",
  );
  data.entries.find((e) => e.name === "Saldo inicial")!.amount = 950000;
  let raw = JSON.stringify({ ...data, planning: undefined });
  const storage = {
    getItem: () => raw,
    setItem: vi.fn((_: string, v: string) => {
      raw = v;
    }),
  };
  vi.stubGlobal("localStorage", storage);
  setActivePinia(createPinia());
  const finance = useFinance(),
    planner = usePlanner();
  const receipt = planner.source!.week.receipts[0];
  const record = () => planner.record(receipt, 550000, "new");
  function prepare(amount = 50000) {
    const live = planner.source!;
    const edits = [
      {
        incomeId: receipt.id,
        occurrenceId: live.preview.report.plans[0].id,
        amount,
      },
    ];
    return review(
      live.input,
      live.protection,
      previewContributions(live.input, live.protection, edits),
      receipt.id,
      "unique",
      live.groups,
    );
  }
  return { finance, planner, record, prepare, storage, receipt };
}
it("migrates v1 without discarding movements or resetting preferences", () => {
  const { finance, storage } = setup();
  expect(finance.data.entries).toEqual(JSON.parse(storage.getItem()).entries);
  expect(finance.data.planning.version).toBe(2);
  expect(storage.setItem).not.toHaveBeenCalled();
});
it("records a changed salary once and keeps future amounts", () => {
  const { finance, planner, receipt, record } = setup();
  planner.record(receipt, 350000, "new");
  expect(finance.sum.balance).toBe(1300000);
  expect(planner.source!.preview.distributions[1].income.amount).toBe(550000);
  expect(record).toThrow();
});
it("links a matching movement without duplicating the balance", () => {
  const { finance, planner, receipt, record } = setup();
  finance.put({ ...finance.salaries[0], kind: "income", id: "prior" });
  expect(record).toThrow();
  planner.record(receipt, 550000, "prior");
  expect(planner.source!.preview.summary.actual.balance).toBe(1500000);
  expect(finance.sum.balance).toBe(1500000);
});
it.each(["included", "skip"])("preserves ledger when using %s", (source) => {
  const { finance, planner, receipt } = setup();
  const before = finance.sum;
  planner.record(receipt, 550000, source);
  expect(finance.sum).toEqual(before);
  expect(planner.source!.week.receipts[0].status).toBe(
    source === "skip" ? "skipped" : "received",
  );
});
it("groups only the exact transfers and excludes direct costs", () => {
  const preview = previewContributions(scenario, developmentPolicy, choices);
  const groups = bankGroups(preview, {});
  expect(groups.map((g) => g.total).sort()).toEqual([50000, 65000]);
  expect(groups.find((g) => g.name === "Extras")!.items).toHaveLength(3);
  expect(preview.distributions[0].free).toBe(385000);
});
it("coalesces simultaneous changes and flushes cents before review, then resets and cancels", () => {
  const { finance, record } = setup();
  record();
  const before = finance.sum;
  const scope = effectScope();
  const ui = scope.run(() => useWeeklyPlanner(() => undefined))!;
  const [a, b] = ui.cards.value;
  ui.adjust(a.plan.id, 10001);
  ui.adjust(b.plan.id, 0);
  expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
  ui.open();
  expect(ui.reviewSheet.value!.batch.edits.map((e) => e.amount)).toContain(
    10001,
  );
  expect(ui.changes.value).toHaveLength(2);
  ui.reviewSheet.value = undefined;
  ui.adjust(a.plan.id);
  expect(ui.changes.value[0].amount).toBe(0);
  ui.reset();
  expect(ui.changes.value).toEqual([]);
  expect(finance.sum).toEqual(before);
  expect(load().planning.confirmed).toHaveLength(0);
  scope.stop();
});
it("persists a joint confirmation once and agrees with dashboard after reload and payment", async () => {
  const { finance, planner, record, prepare } = setup();
  record();
  const exact = prepare();
  const before = finance.sum;
  planner.confirm(exact, false);
  expect(planner.confirm(exact, false).replayed).toBe(true);
  expect(finance.sum.balance).toBe(before.balance);
  expect(finance.sum.reserved).toBe(before.reserved + exact.row.manual);
  await nextTick();
  setActivePinia(createPinia());
  const fresh = useFinance(),
    reloaded = usePlanner();
  expect(fresh.sum).toEqual(finance.sum);
  expect(reloaded.source!.preview.summary.actual.free).toBe(
    fresh.sum.available,
  );
  expect(fresh.data.planning.confirmed).toHaveLength(exact.batch.edits.length);
  fresh.pay(fresh.due[0]);
  expect(reloaded.source!.preview.summary.actual.free).toBe(
    fresh.sum.available,
  );
});
it("requires explicit exception for one operation only", () => {
  const { finance, planner, record, prepare } = setup();
  finance.data.planning.fixedMinimum = 540000;
  record();
  const exact = prepare();
  expect(() => planner.confirm(exact, false)).toThrow();
  planner.confirm(exact, true);
  expect(load().planning.fixedMinimum).toBe(540000);
  expect(JSON.stringify(load())).not.toContain("authorization");
});
it("rejects stale plans and bank group changes", () => {
  const { finance, planner, record, prepare } = setup();
  record();
  const exact = prepare();
  finance.data.planning.groups[finance.due[0].id] = "Efectivo";
  expect(() => planner.confirm(exact, false)).toThrow();
  const revised = prepare();
  finance.data.planning.mode = "DISABLED";
  expect(() => planner.confirm(revised, false)).toThrow();
});
it("does not publish income or batch on storage failure and permits retry", () => {
  const { finance, planner, storage, record, prepare } = setup();
  const fail = () => {
    throw new Error("quota");
  };
  storage.setItem.mockImplementationOnce(fail);
  expect(record).toThrow();
  expect(finance.sum.balance).toBe(950000);
  record();
  const exact = prepare();
  storage.setItem.mockImplementationOnce(fail);
  expect(() => planner.confirm(exact, false)).toThrow();
  expect(finance.data.planning.confirmed).toHaveLength(0);
  planner.confirm(exact, false);
  expect(load().planning.confirmed.length).toBeGreaterThan(0);
});
it("keeps simulator state outside the local store", () => {
  const { storage } = setup();
  const scope = effectScope();
  const ui = scope.run(() =>
    useWeeklyPlanner(() => ({
      input: scenario,
      protection: developmentPolicy,
      edits: choices,
    })),
  )!;
  expect(ui.row.value!.free).toBe(385000);
  ui.open();
  expect(ui.reviewSheet.value!.row.manual).toBe(115000);
  expect(storage.setItem).not.toHaveBeenCalled();
  scope.stop();
});
