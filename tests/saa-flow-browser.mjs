import { chromium, expect } from "@playwright/test";
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { setTimeout as wait } from "node:timers/promises";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const port = 4198;
const base = `http://127.0.0.1:${port}`;
mkdirSync("artifacts/browser", { recursive: true });
const run = mkdtempSync(`artifacts/browser/saa-${Date.now()}-`);
console.log(`SAA evidence: ${run}`);
const preview = spawn(process.execPath, [
  "node_modules/vite/bin/vite.js",
  ...(process.env.EXAM_TEST_DEV ? [] : ["preview"]),
  "--host", "127.0.0.1", "--port", String(port), "--strictPort",
], { windowsHide: true, stdio: "inherit" });
const failures = [];
const revision = spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).stdout?.trim();
let browser, summary;

// Read only the session metadata, never use the answer key to select options.
function state(page) {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open("aws-exam-v2");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(["sessions", "attempts"]);
      const saved = tx.objectStore("sessions").get("guest");
      const history = tx.objectStore("attempts").getAll();
      db.close();
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => {
        const s = saved.result;
        resolve({
          session: s && {
            id: s.id, config: s.config, deadline: s.deadline,
            ids: s.questions.map(q => q.id),
            allSaa: s.questions.every(q => q.examType === "saa"),
            flags: s.flags, answers: s.answers,
          },
          attempts: history.result.map(({ examType, mode, totalQuestions }) =>
            ({ examType, mode, totalQuestions })),
        });
      };
    };
  }));
}

async function flow(viewport, mobile) {
  const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
  await context.route("**/*", route => new URL(route.request().url()).origin === base
    ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const prefix = `${run}/${mobile ? "mobile" : "desktop"}`;
  const button = (name, root = page) => root.getByRole("button", { name, exact: true });
  const guest = button(/tamu|tanpa akun/i);
  const dialog = page.getByRole("dialog");
  const evidence = { revision, viewport, browser: browser.version(), language: "id", steps: [], axe: {} };
  page.on("pageerror", error => failures.push(error));
  async function capture(step) {
    evidence.steps.push(step);
    await page.screenshot({ path: `${prefix}-${step}.png` });
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ path: axePath });
    const violations = await page.evaluate(async () => {
      const result = await window.axe.run(document, { resultTypes: ["violations"] });
      return result.violations.map(({ id, impact, nodes }) => ({
        id, impact, targets: nodes.map(n => n.target),
      }));
    });
    evidence.axe[step] = violations;
    for (const v of violations) {
      if (["serious", "critical"].includes(v.impact))
        failures.push(new Error(`${prefix}-${step}: axe ${v.impact} ${v.id}`));
    }
  }
  try {
    await page.goto(base);
    await guest.click();
    const saa = button(/SAA-C03/i);
    await expect(saa).toBeVisible();
    await capture("entry");
    await expect(saa.getByText(/SAA-C03/i)).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: /CLF-C02|Cloud Practitioner/i, pressed: true })).toHaveCount(0);
    await expect(button(/^Mulai (latihan|simulasi)$/i).and(page.locator(":enabled"))).toHaveCount(0);
    const empty = { session: undefined, attempts: [] };
    expect(await state(page)).toEqual(empty);
    await saa.click();
    await button("Simulasi penuh").click();
    const start = button("Tinjau simulasi").first();
    const confirm = button("Mulai simulasi", dialog);
    for (const cancel of ["Escape", "Batal"]) {
      await start.click();
      await expect(confirm).toBeVisible();
      await expect(dialog.locator(":focus")).toHaveCount(1);
      if (cancel === "Escape") {
        await capture("confirmation");
        const text = (await dialog.innerText()).replace(/\s+/g, " ");
        for (const value of ["SAA-C03", "65", "130"]) expect(text).toContain(value);
        summary ??= text;
        expect(text).toBe(summary);
        await page.keyboard.press("Escape");
      } else await button("Batal", dialog).click();
      await expect(dialog).toBeHidden();
      await expect(start).toBeFocused();
      expect(await state(page)).toEqual(empty);
    }
    await start.click();
    await confirm.dblclick();
    const inputs = page.locator(".choice input");
    await expect(inputs.first()).toBeVisible();
    await expect.poll(async () => (await state(page)).session?.ids.length).toBe(65);
    const { session } = await state(page);
    evidence.questionIds = session.ids;
    expect(new Set(session.ids).size).toBe(65);
    expect(session.allSaa).toBe(true);
    expect(session.config).toMatchObject({ examType: "saa", mode: "simulation", lang: "id" });
    expect(session.deadline).toBeGreaterThan(Date.now());
    const count = Number((await page.locator(".question-panel legend").innerText()).match(/\d+/)?.[0] ?? 1);
    for (let i = 0; i < count; i++) await inputs.nth(i).check();
    await button("Tandai untuk review").click();
    async function preserved() {
      await expect(page.locator(".question-meta button")).toHaveAttribute("aria-pressed", "true");
      for (let i = 0; i < count; i++) await expect(inputs.nth(i)).toBeChecked();
      await expect(page.locator(".practice-feedback, .choice.correct, .choice.incorrect")).toHaveCount(0);
    }
    await preserved();
    await capture("answered");
    await button("Berikutnya").click();
    await button("Sebelumnya").click();
    await preserved();
    const grid = page.locator(".navigator-grid button");
    async function navigator() {
      if (!(await grid.first().isVisible())) await button(/Navigator/).click();
      await expect(grid).toHaveCount(65);
    }
    await button("Berikutnya").click();
    await navigator();
    await expect(grid.nth(1)).toHaveAttribute("aria-current", "step");
    await expect(grid.nth(1)).toHaveAccessibleName(/belum lengkap|kosong|belum dijawab/i);
    await expect(grid.first()).toHaveAccessibleName(/jawaban lengkap.*ditandai|terjawab.*ditandai/i);
    await capture("navigator");
    await grid.first().click();
    await preserved();
    await expect.poll(async () => (await state(page)).session?.flags).toEqual([session.ids[0]]);
    await page.reload();
    await guest.click();
    await button(/Lanjutkan sesi/).click();
    await preserved();
    const resumed = (await state(page)).session;
    expect(resumed.id).toBe(session.id);
    expect(resumed.deadline).toBe(session.deadline);
    expect(resumed.ids).toEqual(session.ids);
    await capture("resumed");
    async function review() {
      await navigator();
      await button("Review semua soal").click();
      await expect(page.locator(".review-list button")).toHaveCount(65);
    }
    await review();
    await capture("review");
    const totals = await page.locator(".exam-content").evaluate(el => {
      const copy = el.cloneNode(true);
      copy.querySelector(".review-list").remove();
      return copy.textContent.replace(/\s+/g, " ");
    });
    expect(totals).toMatch(/\b64 (soal )?(kosong|belum)|(?:kosong|belum dijawab)\D{0,6}64\b/i);
    expect(totals).toMatch(/\b1 (soal )?(terjawab|dijawab|lengkap)|terjawab\D{0,6}1\b/i);
    expect(totals).toMatch(/\b1 (soal )?ditandai|ditandai\D{0,6}1\b/i);
    await page.locator(".review-list button").first().click();
    await preserved();
    await review();
    let warning;
    page.once("dialog", async d => {
      warning = d.message();
      await d.accept();
    });
    await button("Submit ujian").click();
    if (!warning) {
      await expect(dialog).toBeVisible();
      warning = await dialog.innerText();
      await capture("submit");
      await button(/submit|kirim|akhiri/i, dialog).click();
    }
    expect(warning).toMatch(/\b64\b/);
    expect(warning).toMatch(/kosong|belum dijawab|belum lengkap/i);
    await expect(page.getByRole("heading", { name: "Evaluasi percobaan Anda" })).toBeVisible();
    await capture("results");
    expect(await state(page)).toEqual({ session: undefined, attempts: [
      { examType: "saa", mode: "simulation", totalQuestions: 65 },
    ] });
  } catch (error) {
    evidence.error = error.stack;
    failures.push(error);
    await page.screenshot({ path: `${prefix}-failure.png` }).catch(() => {});
  } finally {
    writeFileSync(`${prefix}.json`, JSON.stringify(evidence, null, 2));
    await context.close();
  }
}

try {
  await expect.poll(async () => {
    if (preview.exitCode !== null) throw new Error("Vite exited before startup");
    return fetch(base).then(r => r.ok, () => false);
  }, { timeout: 15000 }).toBe(true);
  browser = await chromium.launch({ channel: "chrome", headless: true });
  await flow({ width: 1366, height: 768 }, false);
  await flow({ width: 375, height: 667 }, true);
  if (failures.length) throw new AggregateError(failures, "SAA browser flow failed");
  console.log("SAA desktop and mobile passed");
} finally {
  preview.kill();
  await browser?.close();
}
