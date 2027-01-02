import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--disable-gpu"],
});
try {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 375, height: 812 },
  });
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(e);
  });
  const base = process.argv[2] || "http://127.0.0.1:5186";
  const goto = async (path) => {
    await page.goto(base + path);
    await page.locator("h1").waitFor();
  };
  const click = async (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const body = () => page.locator("main").innerText();
  const storage = () =>
    page.evaluate(() => localStorage.getItem("margen.demo.v1"));
  await goto("/dev/planner");
  await page.locator(".contribution").first().waitFor();
  const original = await storage();
  const choose = async (key) =>
    page.locator("main select").first().selectOption(key);
  const shot = async (name) =>
    page.screenshot({ path: "/tmp/margen-" + name + ".png" });
  await shot("start");
  console.log((await body()).slice(0, 520));
  for (const key of [
    "normal",
    "vacation",
    "low",
    "extra-manual",
    "multi-edit",
    "override",
    "partial-week",
    "diagnostics",
    "pending",
  ]) {
    await choose(key);
    console.log(
      key,
      await page.locator(".plan-amount,form h2").first().innerText(),
    );
  }
  await click("Confirmar ingreso");
  await page.locator(".plan-amount").waitFor();
  const input = (name) =>
    page.getByLabel("Aportación para " + name, { exact: true });
  for (const [name, value] of Object.entries({
    Renta: "500",
    Internet: "400",
    Electricidad: "100",
    Gas: "150",
  })) {
    await input(name).fill(value);
    await input(name).press("Enter");
  }
  await page.getByText("Revisar apartados · $1,150.00").waitFor();
  assert.match(await body(), /3,850.00/);
  await shot("edited");
  await page.locator(".review-dock button").click();
  await page
    .locator("dialog")
    .evaluate((d) => Promise.all(d.getAnimations().map((a) => a.finished)));
  await shot("review");
  assert.match(await page.locator("dialog").innerText(), /650.00/);
  await click("Cancelar");
  await choose("override");
  await page.locator(".review-dock button").click();
  assert(await page.getByText("Confirmar sin deslizar").isDisabled());
  await page.locator("dialog input").check();
  await click("Confirmar sin deslizar");
  await page.getByRole("status").waitFor();
  await click("Volver al simulador");
  assert.equal(await storage(), original);
  await choose("multi-edit");
  for (const theme of ["dark", "light"]) {
    if (theme === "light") {
      await goto("/configuracion");
      await page.getByLabel("Tema claro").check();
      await goto("/dev/planner");
      await choose("multi-edit");
    }
    for (const width of [375, 390, 430, 768, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo(0, 0));
      await shot(theme + width);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        theme + width,
      );
      await page.locator(".review-dock button").click();
      assert(
        await page
          .locator("dialog")
          .evaluate((d) => d.scrollWidth <= d.clientWidth),
      );
      await click("Cancelar");
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const range = page.getByRole("slider", {
    name: "Ajustar Renta",
    exact: true,
  });
  await range.evaluate((n) => n.scrollIntoView({ block: "center" }));
  await range.press("ArrowRight");
  await page.waitForFunction(
    () =>
      document.querySelector('input[aria-label="Aportación para Renta"]')
        .value === "500.01",
  );
  const bounds = await range.boundingBox();
  await page.mouse.click(bounds.x + bounds.width * 0.7, bounds.y + 20);
  await page.waitForFunction(
    () =>
      Number(
        document.querySelector('input[aria-label="Aportación para Renta"]')
          .value,
      ) > 1500,
  );
  const session = await page.context().newCDPSession(page);
  async function drag(x, y, dx, dy) {
    for (let i = 0; i <= 10; i++) {
      await session.send("Input.dispatchTouchEvent", {
        type: i === 0 ? "touchStart" : "touchMove",
        touchPoints: [{ x: x + (dx * i) / 10, y: y + (dy * i) / 10 }],
      });
    }
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  }
  await drag(bounds.x + bounds.width * 0.7, bounds.y + 22, -100, 0);
  await page.waitForFunction(
    () =>
      Number(
        document.querySelector('input[aria-label="Aportación para Renta"]')
          .value,
      ) < 1500,
  );
  const scroll = await page.evaluate(() => scrollY);
  await drag(bounds.x + 70, bounds.y + 22, 0, -150);
  await page.waitForFunction((n) => scrollY > n, scroll);
  assert(await page.locator(".floating").isVisible());
  const samples = await range.evaluate(async (r) => {
    const result = [];
    for (let i = 0; i < 25; i++) {
      r.value = String(50000 + i);
      r.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      result.push(
        ["planner:engine", "planner:vue"].map(
          (k) => performance.getEntriesByName(k).at(-1).duration,
        ),
      );
    }
    return result.slice(5);
  });
  console.log(
    "engine, Vue DOM med/p95",
    [0, 1].map((i) => {
      const a = samples.map((r) => r[i]).sort((a, b) => a - b);
      return [(a[9] + a[10]) / 2, a[18]];
    }),
  );
  await click("Restablecer sugerencias");
  await page.getByText("Revisar apartados · $1,260.00").waitFor();
  // Seed an isolated profile with a payroll due today and no matching receipt.
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("margen.demo.v1"));
    const salary = data.entries.find((e) => e.kind === "salary");
    salary.date = data.entries.find((e) => e.kind === "expense").date;
    data.entries = data.entries.filter(
      (e) => e.kind !== "income" || e.name !== salary.name,
    );
    data.entries.find((e) => e.kind === "income").amount = 1200000;
    localStorage.setItem("margen.demo.v1", JSON.stringify(data));
  });
  await goto("/");
  await page.getByText("Confirmar ingreso", { exact: true }).click();
  await click("Confirmar ingreso");
  await page.locator(".review-dock button").click();
  await page.locator("dialog .thumb").scrollIntoViewIfNeeded();
  const thumb = await page.locator("dialog .thumb").boundingBox();
  await drag(thumb.x + 25, thumb.y + 25, 260, 0);
  await page.getByRole("status").waitFor();
  await shot("success");
  await click("Volver al inicio");
  await page.getByText("Tu semana está organizada").waitFor();
  const persisted = JSON.parse(await storage());
  assert(persisted.planning.confirmed.length > 0);
  await goto("/planificador");
  await page.getByText("Apartados confirmados").waitFor();
  await click("Semana anterior");
  assert.equal(await page.locator(".review-dock").count(), 0);
  await click("Semana siguiente");
  await click("Semana siguiente");
  assert.equal(await page.locator(".review-dock").count(), 0);
  assert.deepEqual(JSON.parse(await storage()), persisted);
  assert.deepEqual(errors, []);
  console.log("Planner OK");
} finally {
  await browser.close();
}
