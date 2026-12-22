import { chromium, expect } from "@playwright/test";
import { existsSync } from "node:fs";
import { createServer } from "vite";

const server = await createServer({ server: { host: "127.0.0.1", port: 4197 } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    executablePath: existsSync(chromium.executablePath())
      ? chromium.executablePath()
      : (await import("../../career-ops/node_modules/playwright/index.mjs")).chromium.executablePath(),
  });
  const page = await browser.newPage({ viewport: { width: 375, height: 740 } });
  page.setDefaultTimeout(7000);
  await page.route("**/api/questions/approved**", route => route.fulfill({
    json: { items: [], excludedIds: [], total: 0, source: "release" },
  }));
  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole("button", { name: "Coba 10 soal tanpa akun" }).click();
  await page.getByRole("button", { name: /Cloud Practitioner/ }).click();
  await expect(page.locator(".mobile-launch")).toBeVisible();
  const open = async () => {
    if (!(await page.locator(".mobile-launch").isVisible())) {
      await page.getByRole("button", { name: "Coba 10 soal tanpa akun" }).click();
      await expect(page.locator(".mobile-launch")).toBeVisible();
    }
    await page.locator(".reading-settings summary").click();
  };
  const label = (name) => page.getByLabel(name, { exact: true });
  const root = page.locator("html");
  await open();
  await label("Mode gelap").check();
  await label("Bacaan lebar").check();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(root).toHaveAttribute("data-reading", "wide");
  await label("Mode kertas").check();
  await label("Bacaan sempit").check();
  await label("Jarak baris").selectOption("relaxed");
  await label("Sembunyikan waktu").check();
  await label("Pintasan papan ketik").uncheck();
  await page.reload();
  await open();
  await expect(root).toHaveAttribute("data-theme", "paper");
  await expect(root).toHaveAttribute("data-reading", "narrow");
  await expect(root).toHaveAttribute("data-spacing", "relaxed");
  await expect(label("Sembunyikan waktu")).toBeChecked();
  await expect(label("Pintasan papan ketik")).not.toBeChecked();
  await page.getByText("Atur ulang bacaan").click();
  await expect(label("Pintasan papan ketik")).toBeChecked();
  await expect(label("Ukuran teks")).toHaveValue("auto");
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.startsWith("exam-learning-"));
    localStorage.setItem(key, JSON.stringify({ reading: { size: 20, dark: true, wide: true } }));
  });
  await page.reload();
  await open();
  await expect(label("Mode gelap")).toBeChecked();
  await expect(label("Bacaan lebar")).toBeChecked();
  await expect(label("Ukuran teks")).toHaveValue("20");
  await expect(label("Pintasan papan ketik")).toBeChecked();
  await page.getByText("Atur ulang bacaan").click();
  await page.locator(".reading-settings summary").click();
  await page.getByRole("button", { name: "Latihan", exact: true }).click();
  await page.getByRole("button", { name: "Mulai latihan", exact: true }).click();
  const check = page.getByRole("button", { name: /Periksa jawaban & pembahasan/ });
  await page.locator(".choice").first().click();
  for (let i = 1; await check.isDisabled(); i++) {
    await page.locator(".choice").nth(i).click();
  }
  await check.click();
  await expect(page.locator(".practice-feedback .rationale p").first()).toBeVisible();
  await page.locator(".exam-header").getByText("Menu", { exact: true }).click();
  for (const width of [375, 1366]) {
    await page.setViewportSize({ width, height: 768 });
    const menu = page.locator(".session-menu");
    expect(await menu.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    for (const size of ["auto", "16", "18", "20"]) {
      await label("Ukuran teks").selectOption(size);
      const prompt = size === "auto" ? (width === 375 ? 17 : 18) : Number(size);
      const answer = size === "auto" ? prompt - 1 : prompt;
      await expect(page.locator(".question-panel h1")).toHaveCSS("font-size", `${prompt}px`);
      for (const selector of [".choice span", ".practice-feedback .rationale p"]) {
        await expect(page.locator(selector).first()).toHaveCSS("font-size", `${answer}px`);
      }
    }
    if (width === 375) {
      await expect(page.locator(".exam-header .timer")).toHaveCSS("font-size", "14px");
      for (const button of await page.locator(".exam-footer button").all()) {
        expect(await button.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(14);
      }
    }
  }
  console.log("Reading controls, persistence, migration and responsive sizes passed.");
} finally {
  await browser?.close();
  await server.close();
}
