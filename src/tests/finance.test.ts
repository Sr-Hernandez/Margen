import { describe, it, expect } from "vitest";
import {
  money,
  cents,
  totals,
  transfer,
  label,
  day,
  remaining,
} from "@/utils/finance";
import { demo } from "@/mocks/demo";
describe("MXN", () => {
  it("formats cents", () => expect(money(123456)).toBe("$1,234.56"));
  it("stores integers", () => expect(cents(19.99)).toBe(1999));
});
describe("calendar", () => {
  it("uses local days", () => expect(remaining(day(3))).toBe(3));
  it("uses Spanish months", () =>
    expect(label("2026-02-15", "MMMM")).toBe("febrero"));
});
describe("demo", () => {
  it("deducts paid obligations once", () =>
    expect(totals(demo().entries)).toEqual({
      balance: 1343050,
      reserved: 385000,
      available: 958050,
    }));
  it("keeps balance when reserving and releasing", () => {
    const { entries } = demo(),
      bill = entries.find((e) => e.name === "Renta")!;
    const before = totals(entries);
    expect(transfer(bill, 200, before.available)).toBe(true);
    expect(totals(entries).available).toBe(before.available - 200);
    expect(totals(entries).balance).toBe(before.balance);
    expect(transfer(bill, -200, 0)).toBe(true);
    expect(totals(entries)).toEqual(before);
  });
  it("rejects invalid transfers", () => {
    const bill = demo().entries.find((e) => e.name === "Renta")!;
    for (const value of [-400000, 200000, 0.5, NaN])
      expect(transfer(bill, value, 500000)).toBe(false);
    expect(transfer(bill, 10, 5)).toBe(false);
  });
});
