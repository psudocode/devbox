import { expect, test } from "@playwright/test";
import { preview } from "vite";

const OFFLINE_PORT = 4174;

test("opens a tool from the home grid", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.goto("/#/json-formatter");
  await expect(page.getByRole("heading", { level: 1, name: "JSON Formatter" })).toBeVisible();

  await page.getByLabel("Input", { exact: true }).fill('{"b":1,"a":[1,2]}');
  await expect(page.getByLabel("Output", { exact: true })).toHaveValue(/"a": \[/);
});

test("Ctrl+K palette finds a tool and navigates to it", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Control+k");

  const dialog = page.getByRole("dialog", { name: "Search tools" });
  await expect(dialog).toBeVisible();

  await dialog.getByRole("combobox").fill("base64");
  await expect(dialog.getByRole("option").first()).toBeVisible();
  await page.keyboard.press("Enter");

  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/#\/base64/);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();

  await page.keyboard.press("Control+k");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("pipeline: sends JSON Formatter output into JSON ↔ YAML", async ({ page }) => {
  await page.goto("/#/json-formatter");
  await page.getByLabel("Input", { exact: true }).fill('{"name":"devbox"}');
  await expect(page.getByLabel("Output", { exact: true })).not.toHaveValue("");

  await page.getByLabel("Send output to another tool").selectOption("json-yaml");

  await expect(page).toHaveURL(/#\/json-yaml/);
  await expect(page.getByLabel("JSON", { exact: true })).toHaveValue(/"name": "devbox"/);
  await expect(page.getByLabel("YAML", { exact: true })).toHaveValue(/name: devbox/);
});

test("works offline after the service worker has cached the app", async ({ page }) => {
  // Own server so the test can really shut it down: Playwright's setOffline() also breaks
  // responses served by the service worker, so it does not model a real offline visit.
  const server = await preview({ configFile: false, root: process.cwd(), preview: { port: OFFLINE_PORT, strictPort: true } });
  const origin = `http://localhost:${OFFLINE_PORT}`;
  try {
    await page.goto(`${origin}/`);
    await page.evaluate(() => navigator.serviceWorker.ready);
    // The worker does not claim open tabs (by design), so reload once to be controlled by it.
    await page.reload();
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  } finally {
    await server.close();
  }

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();

  // A lazy-loaded tool chunk must also come from the cache.
  await page.goto(`${origin}/#/base64`);
  await expect(page.getByRole("heading", { level: 1, name: "Base64" })).toBeVisible();
  await page.getByLabel("Text", { exact: true }).fill("hello");
  await expect(page.getByLabel("Base64", { exact: true })).toHaveValue("aGVsbG8=");
});
