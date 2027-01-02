import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--disable-gpu"],
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  page.on("pageerror", console.error);
  const base = process.argv[2] || "http://127.0.0.1:5173";
  const click = async (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const goto = async (path) => {
    await page.goto(base + path);
    await page.waitForSelector("h1");
  };
  for (const width of [1440, 375, 390, 430, 768]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [
      "/",
      "/movimientos",
      "/obligaciones",
      "/apartados",
      "/ingresos",
      "/calendario",
      "/mas",
      "/configuracion",
      "/planificador",
    ]) {
      await goto(path);
      if (path === "/") {
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: "/tmp/home" + width + ".png" });
      }
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        width + path,
      );
    }
    console.log(width, "OK");
  }
  await goto("/");
  const original = await page.locator(".amount").innerText();
  await click("Nuevo movimiento");
  await page.getByLabel("Cantidad (MXN)").fill("100");
  await page.getByLabel("Descripción (opcional)").fill("Prueba");
  await click("Guardar");
  await page.reload();
  assert.notEqual(await page.locator(".amount").innerText(), original);
  await page.getByText("Prueba", { exact: true }).click();
  await click("Editar");
  await page.getByLabel("Cantidad (MXN)").fill("200");
  await click("Guardar");
  await page.getByText("Prueba", { exact: true }).click();
  await click("Eliminar");
  await click("Confirmar eliminación");
  assert.equal(await page.locator(".amount").innerText(), original);
  await goto("/apartados");
  await page.getByText("Renta", { exact: true }).click();
  await page.getByLabel("Cantidad (MXN)").fill("500");
  await click("Apartar");
  await goto("/");
  assert.notEqual(await page.locator(".amount").innerText(), original);
  await goto("/apartados");
  await page.getByText("Renta", { exact: true }).click();
  await click("Retirar");
  await page.getByLabel("Cantidad (MXN)").fill("500");
  await page.locator("button[type=submit]").click();
  await goto("/");
  assert.equal(await page.locator(".amount").innerText(), original);
  await page.setViewportSize({ width: 375, height: 812 });
  await click("Ocultar cantidades");
  assert(!(await page.locator("main").innerText()).includes("$"));
  await click("Mostrar cantidades");
  await page.getByText("Más", { exact: true }).click();
  await page.getByRole("link", { name: "Obligaciones", exact: true }).click();
  await click("Nueva obligación");
  await page.getByLabel("Cantidad (MXN)").fill("230");
  await page.getByLabel("Nombre").fill("Prueba pago");
  await click("Guardar");
  await page.getByText("Prueba pago", { exact: true }).click();
  await click("Marcar como pagado");
  await click("Confirmar sin deslizar");
  await click("Continuar");
  await goto("/calendario");
  await page.getByText("Prueba pago").waitFor();
  await goto("/ingresos");
  await click("Nuevo ingreso recurrente");
  await page.getByLabel("Cantidad (MXN)").fill("4500");
  await page.getByLabel("Nombre").fill("Honorarios");
  await click("Guardar");
  await page.getByText("Honorarios").waitFor();
  await goto("/configuracion");
  await page.getByLabel("Tema claro").check();
  await click("Cerrar sesión");
  await click("Entrar a la demo");
  await goto("/configuracion");
  page.once("dialog", (d) => d.accept());
  await click("Restablecer datos de demostración");
  await goto("/");
  assert.equal(await page.locator(".amount").innerText(), original);
  console.log("flows OK");
  if (process.argv[2]) {
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await page.context().setOffline(true);
    await goto("/calendario");
    console.log("offline OK");
  }
} finally {
  await browser.close();
}
