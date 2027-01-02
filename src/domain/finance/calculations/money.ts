export function cents(value: number) {
  if (!Number.isSafeInteger(value) || value < 0)
    throw new RangeError("Expected non-negative safe integer cents");
  return value;
}
export function sum(values: readonly number[]) {
  return values.reduce((a, b) => {
    if (!Number.isSafeInteger(b) || !Number.isSafeInteger(a + b))
      throw new RangeError("Unsafe integer total");
    return a + b;
  }, 0);
}
export function distribute(amount: number, count: number) {
  cents(amount);
  if (!Number.isSafeInteger(count) || count < 1 || count > 1_000_000)
    throw new RangeError("Invalid installment count");
  const residual = amount % count;
  const base = (amount - residual) / count;
  return Array.from({ length: count }, (_, i) => base + Number(i < residual));
}
export function coverage(target: number, paid: number, reserved: number) {
  const covered = sum([cents(paid), cents(reserved)]);
  return {
    pending: Math.max(0, cents(target) - covered),
    excess: Math.max(0, covered - target),
  };
}
export function unique<T>(items: readonly T[], key: (item: T) => string) {
  const seen = new Set<string>();
  for (const item of items) {
    const id = key(item);
    if (!id || seen.has(id))
      throw new RangeError("Missing or duplicate ID: " + id);
    seen.add(id);
  }
}
