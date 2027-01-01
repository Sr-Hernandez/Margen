import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
const base = process.argv[2] || "http://127.0.0.1:5173";
try {
  for (const width of [375, 1440, 390, 430, 768]) {
    const mobile = width < 700;
    const page = await browser.newPage({
      viewport: { width, height: 850 },
      hasTouch: mobile,
    });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const state = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem("margen.demo.v1")));
    const shot = async (name) =>
      page
        .locator("dialog")
        .screenshot({ path: "/tmp/pay" + width + name + ".png" });
    await page.goto(base + "/configuracion");
    if (width === 430 || width === 768)
      await page.getByLabel("Tema claro").check();
    if (width === 390) await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(base + (mobile ? "/obligaciones" : "/"));
    await page.getByText("Renta", { exact: true }).first().click();
    await click("Marcar como pagado");
    const thumb = page.locator(".thumb");
    await thumb.waitFor();
    await page.waitForTimeout(280);
    await shot("ready");
    assert(
      await page
        .locator("dialog")
        .evaluate((d) => d.scrollWidth <= d.clientWidth),
    );
    const before = await state();
    const cdp = await page.context().newCDPSession(page);
    async function drag(fraction) {
      const box = await thumb.boundingBox();
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      const distance =
        ((await page.locator(".track").boundingBox()).width - 62) * fraction;
      if (mobile) {
        const touch = (type, dx = 0) =>
          cdp.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: type === "touchEnd" ? [] : [{ x: x + dx, y }],
          });
        await touch("touchStart");
        for (let i = 1; i <= 10; i++)
          await touch("touchMove", (distance * i) / 10);
        await touch("touchEnd");
      } else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + distance, y, { steps: 12 });
        await page.mouse.up();
      }
    }
    await drag(0.56);
    await page.waitForTimeout(550);
    await thumb.waitFor();
    assert.deepEqual(await state(), before);
    await drag(0.98);
    await page.getByText("¡Pago registrado!").waitFor();
    await page.waitForTimeout(670);
    await shot("success");
    if (width === 375) await click("Omitir celebración");
    await click("Continuar");
    await page.waitForTimeout(1200);
    const after = await state();
    assert.equal(
      after.entries.filter((e) => e.name === "Renta" && e.paid).length,
      1,
    );
    assert.equal(after.entries.filter((e) => e.paid).length, 2);
    await page.reload();
    assert.deepEqual(await state(), after);
    if (width === 375 || width === 1440) {
      await page.goto(base + "/dev/animations");
      await click("Simular error de pago");
      await click("Confirmar sin deslizar");
      await page.getByRole("alert").waitFor();
      await click("Cancelar");
      await page.getByText(/Simular pago de renta/).click();
      await page.getByText("Confirmar sin deslizar").press("Enter");
      await click("Continuar");
      assert.deepEqual(await state(), after);
    }
    assert.deepEqual(errors, []);
    console.log(width, "OK");
    await page.close();
  }
} finally {
  await browser.close();
}
