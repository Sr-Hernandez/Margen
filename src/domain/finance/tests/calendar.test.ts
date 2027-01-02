import { it, expect } from "vitest";
import {
  dates,
  distribute,
  coverage,
  incomesBetween,
  obligationsThrough,
} from "..";
it("assigns residual cents first", () => {
  expect(distribute(100000, 3)).toEqual([33334, 33333, 33333]);
  expect(distribute(1, 3)).toEqual([1, 0, 0]);
});
it("conserves cents and minimizes pairwise differences", () => {
  for (const amount of [0, 1, 47, 9999, 100000, Number.MAX_SAFE_INTEGER]) {
    for (let n = 1; n <= 40; n++) {
      const parts = distribute(amount, n);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(amount);
      expect(parts.every((v) => Number.isSafeInteger(v) && v >= 0)).toBe(true);
      expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1);
    }
  }
});
it.each([-1, NaN, Infinity, 0.2, Number.MAX_SAFE_INTEGER + 1])(
  "rejects invalid cents %s",
  (v) => {
    expect(() => distribute(v, 1)).toThrow();
    expect(() => coverage(0, v, 0)).toThrow();
  },
);
it.each([0, -1, 1.5, Infinity, Number.MAX_SAFE_INTEGER])(
  "rejects invalid divisors %s",
  (n) => expect(() => distribute(10, n)).toThrow(),
);
it("rejects overflow in aggregates", () =>
  expect(() => coverage(0, Number.MAX_SAFE_INTEGER, 1)).toThrow());
it.each([29, 30, 31])("retains anchor %i across short months", (d) => {
  expect(
    dates(
      { anchor: "2027-01-" + d, unit: "month" },
      "2027-01-01",
      "2027-04-30",
    ),
  ).toEqual([
    "2027-01-" + d,
    "2027-02-28",
    "2027-03-" + d,
    "2027-04-" + Math.min(30, d),
  ]);
});
it("preserves leap day across years", () => {
  expect(
    dates({ unit: "year", anchor: "2024-02-29" }, "2027-01-01", "2028-12-31"),
  ).toEqual(["2027-02-28", "2028-02-29"]);
});
it("clamps a bimonthly due date across New Year", () => {
  const plans = obligationsThrough(
    [
      {
        id: "x",
        name: "X",
        amount: 100,
        schedule: {
          unit: "month",
          anchor: "2027-12-31",
          every: 2,
          end: "2028-04-30",
        },
      },
    ],
    "2028-04-30",
  );
  expect(plans.map((p) => p.target)).toEqual([
    "2027-12-31",
    "2028-02-29",
    "2028-04-30",
  ]);
});
it("respects optional inclusive bounds without changing cadence", () => {
  expect(
    dates(
      {
        unit: "week",
        every: 2,
        anchor: "2026-12-25",
        start: "2027-01-01",
        end: "2027-01-22",
      },
      "2026-12-01",
      "2027-03-01",
    ),
  ).toEqual(["2027-01-08", "2027-01-22"]);
});
it("supports monthly receipts and an inactive definition", () => {
  const source = {
    id: "a",
    name: "A",
    amount: 42,
    schedule: { unit: "month" as const, anchor: "2027-01-31" },
  };
  expect(
    incomesBetween(
      [source, { ...source, id: "b", active: false }],
      [],
      "2027-02-01",
      "2027-03-31",
    ).map((i) => i.date),
  ).toEqual(["2027-02-28", "2027-03-31"]);
});
it("rejects invalid civil dates and nonpositive recurrence intervals", () => {
  expect(() =>
    dates({ unit: "once", anchor: "2027-02-29" }, "2027-01-01", "2027-03-31"),
  ).toThrow();
  expect(() =>
    dates(
      { unit: "week", every: 0, anchor: "2027-01-01" },
      "2027-01-01",
      "2027-01-31",
    ),
  ).toThrow();
});
