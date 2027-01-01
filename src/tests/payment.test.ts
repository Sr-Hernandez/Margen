import { it, expect, vi, afterEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { nextTick } from "vue";
import { usePayment } from "@/composables/usePayment";
import { useFinance } from "@/stores/finance";
import { demo } from "@/mocks/demo";
import { totals } from "@/utils/finance";
import { load } from "@/services/storage";
const initial = totals(demo().entries);
afterEach(() => {
  vi.unstubAllGlobals();
});
it("cancels before registration", async () => {
  const register = vi.fn(() => initial);
  const flow = usePayment(register);
  expect(flow.stage.value).toBe("ready");
  expect(flow.cancel()).toBe(true);
  expect(await flow.confirm()).toBe(false);
  expect(register).not.toHaveBeenCalled();
});
it("locks duplicate confirmations while pending and after success", async () => {
  const register = vi.fn(async () => initial);
  const flow = usePayment(register);
  const pending = flow.confirm();
  expect(flow.stage.value).toBe("pending");
  expect(flow.cancel()).toBe(false);
  expect(await flow.confirm()).toBe(false);
  expect(await pending).toBe(true);
  expect(flow.stage.value).toBe("success");
  expect(await flow.confirm()).toBe(false);
  expect(register).toHaveBeenCalledTimes(1);
});
it("never reports success on rejection and allows retry", async () => {
  const register = vi
    .fn(async () => initial)
    .mockRejectedValueOnce(new Error());
  const flow = usePayment(register);
  expect(await flow.confirm()).toBe(false);
  expect(flow.stage.value).toBe("error");
  expect(flow.result.value).toBeUndefined();
  expect(await flow.confirm()).toBe(true);
});
function setup() {
  let raw: string | null = null;
  const storage = {
    getItem: vi.fn(() => raw),
    setItem: vi.fn((_key: string, value: string) => {
      raw = value;
    }),
  };
  vi.stubGlobal("localStorage", storage);
  setActivePinia(createPinia());
  const store = useFinance();
  return { store, storage, bill: store.due[0] };
}
it("persists once in the ledger and only consumes the outstanding available amount", async () => {
  const { store, bill, storage } = setup();
  const after = store.pay(bill);
  expect(after.balance).toBe(initial.balance - bill.amount);
  expect(after.available).toBe(initial.available - (bill.amount - bill.saved));
  expect(() => store.pay(bill)).toThrow();
  expect(store.transactions.filter((e) => e.id === bill.id)).toHaveLength(1);
  await nextTick();
  expect(storage.setItem).toHaveBeenCalledTimes(1);
});
it("does not change available for a fully reserved bill", async () => {
  const { store, bill } = setup();
  bill.saved = bill.amount;
  const before = store.sum;
  expect(store.pay(bill).available).toBe(before.available);
  await nextTick();
});
it("retains the unpaid bill on failed persistence", async () => {
  const { store, bill, storage } = setup();
  storage.setItem.mockImplementation(() => {
    throw new Error();
  });
  const flow = usePayment(() => store.pay(bill));
  expect(await flow.confirm()).toBe(false);
  expect(store.sum).toEqual(initial);
  expect(store.due).toContain(bill);
});
it("loads previous demo data with feedback defaults", () => {
  const old = { ...demo(), experience: undefined, profile: "Test" };
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(old) });
  expect(load().experience).toEqual(demo().experience);
  expect(load().profile).toBe("Test");
});
