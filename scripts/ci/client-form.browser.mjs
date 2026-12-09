// Run only against a disposable, loopback-only Novelo and a synthetic client.
import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

assert.ok(process.env.NOV_PLAYWRIGHT, "Set NOV_PLAYWRIGHT to the local Playwright package directory");
const { chromium } = await import(pathToFileURL(join(process.env.NOV_PLAYWRIGHT, "index.mjs")).href);

const origin = new URL(process.env.NOV_BASE_URL);
assert.equal(origin.protocol, "http:");
assert.equal(origin.hostname, "127.0.0.1");
assert.match(process.env.NOV_CLIENT_PATH ?? "", /^\/clientes\/[a-f0-9-]{36}$/);
assert.ok(process.env.NOV_TEST_EMAIL && process.env.NOV_TEST_PASSWORD);

let stage = "login";
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(new URL("/login", origin).href);
    await page.getByLabel("E-mail").fill(process.env.NOV_TEST_EMAIL);
    await page.getByLabel("Senha", { exact: true }).fill(process.env.NOV_TEST_PASSWORD);
    const login = page.getByRole("button", { name: "Entrar", exact: true });
    await login.waitFor({ state: "visible" });
    await page.waitForFunction(() =>
      [...document.querySelectorAll("button")].some(
        (button) => button.textContent.trim() === "Entrar" && !button.disabled,
      ), null, { timeout: 60000 });
    await login.click();
    await page.waitForURL("**/dashboard");

    stage = "server-rendered form";
    const editUrl = new URL(process.env.NOV_CLIENT_PATH + "/editar", origin).href;
    const noJs = await browser.newContext({ javaScriptEnabled: false });
    await noJs.addCookies(await context.cookies());
    const before = await noJs.newPage();
    await before.goto(editUrl);
    const form = before.locator("form").filter({ has: before.locator("#name") });
    assert.equal(await form.getAttribute("method"), "post");
    assert.equal(await before.locator("#name").isDisabled(), true);
    assert.equal(await form.locator('button[type="submit"]').isDisabled(), true);
    assert.equal(await form.locator('[role="status"]').count(), 1);
    await form.locator('button[type="submit"]').evaluate((button) => button.click());
    await before.keyboard.press("Enter");
    assert.equal(before.url(), editUrl);
    await noJs.close();

    stage = "initializing form";
    // Hold the application scripts until the server-rendered form is inspected.
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    await page.route("**/_next/static/**/*.js*", async (route) => {
      await gate;
      await route.continue();
    });
    try {
      await page.goto(editUrl, { waitUntil: "commit" });
      await page.locator("#name").waitFor({ state: "visible" });
      assert.equal(await page.locator("#name").isDisabled(), true);
      const pendingForm = page.locator("form").filter({ has: page.locator("#name") });
      assert.equal(await pendingForm.locator('button[type="submit"]').isDisabled(), true);
      assert.equal(await pendingForm.locator('[role="status"]').count(), 1);
      assert.equal(await pendingForm.locator('[role="status"]').isVisible(), true);
      await pendingForm.locator('button[type="submit"]').evaluate((button) => button.click());
      await page.keyboard.press("Enter");
      assert.equal(page.url(), editUrl);
    } finally {
      release();
      await page.unrouteAll({ behavior: "wait" });
    }

    const name = page.locator("#name");
    stage = "hydrated form";
    await name.waitFor({ state: "visible" });
    await page.waitForFunction(() => {
      const input = document.querySelector("#name");
      return input && !input.matches(":disabled");
    }, null, { timeout: 60000 });
    await name.fill("");
    const expected = "Cliente Sintético Edição Rápida";
    await name.pressSequentially(expected);
    assert.equal(await name.inputValue(), expected);
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await page.waitForURL(/\/clientes\/[a-f0-9-]+\?status=updated/, { timeout: 30000 });
    assert.equal(new URL(page.url()).searchParams.has("name"), false);
    await page.goto(editUrl);
    await page.waitForFunction(() => {
      const input = document.querySelector("#name");
      return input && !input.matches(":disabled");
    }, null, { timeout: 60000 });
    assert.equal(await name.inputValue(), expected);

    await page.goto(new URL("/clientes/novo", origin).href);
    await page.waitForFunction(() => {
      const input = document.querySelector("#name");
      return input && !input.matches(":disabled");
    }, null, { timeout: 60000 });
    const newName = "Cliente Sintético Novo " + Date.now();
    await name.fill(newName);
    await page.getByRole("button", { name: "Criar cliente" }).click();
    await page.waitForURL(/\/clientes\/[a-f0-9-]+\?status=created/, { timeout: 30000 });
    assert.equal(new URL(page.url()).searchParams.has("name"), false);
    const clientPath = new URL(page.url()).pathname;
    await page.goto(new URL(clientPath + "/editar", origin).href);
    await page.waitForFunction(() => {
      const input = document.querySelector("#name");
      return input && !input.matches(":disabled");
    }, null, { timeout: 60000 });
    assert.equal(await name.inputValue(), newName);
    console.log("PASS: pre-hydration, initialization, rapid edit, creation, URL and persistence");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error.name + ": client form regression failed at " + stage + ": " + error.message.split("\n").slice(0, 5).join(" "));
  process.exitCode = 1;
});
