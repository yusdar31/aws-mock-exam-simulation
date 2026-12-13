import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

test("manual highlights preserve heading text and stay within an attempt", async (t) => {
  const server = await createServer({ configFile: false, server: { port: 0 }, plugins: [{
    name: "highlight-fixture",
    resolveId(id) { if (id === "/fixture.js") return id; },
    load(id) { if (id === "/fixture.js") return `export {createElement} from 'react'; export {createRoot} from 'react-dom/client';`; },
  }] });
  t.after(() => server.close());
  await server.listen();
  const browser = await chromium.launch().catch(() => chromium.launch({ channel: "msedge" }));
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 360, height: 700 } });
  await page.route("**/fixture", (route) => route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' }));
  await page.goto(server.resolvedUrls.local[0] + "fixture");
  await page.evaluate(async () => {
    const { createElement: h, createRoot } = await import("/fixture.js");
    const { HighlightPrompt } = await import("/src/components/HighlightPrompt.tsx");
    const { LanguageContext } = await import("/src/i18n/context.ts");
    const root = createRoot(document.querySelector("#root"));
    window.show = (questionId) => root.render(h(LanguageContext.Provider, { value: { language: "en" } },
      h("h1", { key: questionId }, h(HighlightPrompt, { text: "one two one", questionId }))));
    window.show("a:1");
  });
  await page.getByText("Select text").click();
  await page.locator("textarea").press("Home");
  await page.keyboard.press("Shift+End");
  await page.getByText("Highlight", { exact: true }).click();
  assert.equal(await page.locator("mark").textContent(), "one two one");
  await page.locator("mark").evaluate((mark) => window.getSelection().setBaseAndExtent(mark.firstChild, 4, mark.firstChild, 7));
  await page.getByText("Remove").click();
  assert.deepEqual(await page.locator("mark").allTextContents(), ["one ", " one"]);
  for (const id of ["a:2", "a:1", "b:1"]) {
    await page.evaluate((id) => window.show(id), id);
    await page.locator("textarea").waitFor({ state: "detached" });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await page.locator("h1").textContent(), "one two one");
    assert.equal(await page.locator("mark").count(), id === "a:1" ? 2 : 0);
  }
});
