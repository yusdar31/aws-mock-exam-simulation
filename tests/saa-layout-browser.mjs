import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const dir = await mkdtemp(join(tmpdir(), "saa-layout-"));
console.log(dir);
const server = await createServer({ server: { host: "127.0.0.1", port: 4218 } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ hasTouch: true, reducedMotion: "reduce" });
  const cdp = await page.context().newCDPSession(page);
  page.setDefaultTimeout(8000);
  await page.route("**/api/questions/approved**", route => route.fulfill({
    json: { items: [], excludedIds: [], total: 0, source: "release" },
  }));
  await page.goto(server.resolvedUrls.local[0]);
  const button = name => page.getByRole("button", { name });
  await button(/Coba .*tanpa akun|Coba latihan sebagai tamu/).first().click();
  await button(/Solutions Architect|SAA-C03/).first().click();
  await button(/^Simulasi penuh$/).click();
  await page.evaluate(() => {
    let seed = 37;
    Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  });
  await button(/^(Mulai|Tinjau) simulasi$/).click();
  const confirm = page.getByRole("dialog").getByRole("button", { name: /Mulai simulasi/ });
  const choices = page.locator(".choice-list");
  await confirm.or(choices).first().waitFor();
  if (await confirm.isVisible()) await confirm.click();
  await choices.waitFor();
  const saved = (store = 'sessions') => page.evaluate(async store => {
    const request = req => new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const db = await request(indexedDB.open("aws-exam-v2"));
    const table = db.transaction(store).objectStore(store);
    const session = await request(store === 'sessions' ? table.get('guest') : table.getAll());
    db.close();
    return session;
  },store);
  await expect.poll(async () => (await saved())?.questions.length).toBe(65);
  const session = await saved();
  expect(session.config.examType).toBe('saa');
  const q = session.questions.filter(q => q.type === "multiple")
    .sort((a,b) => b.options.length-a.options.length || b.options.at(-1).text.length - a.options.at(-1).text.length)[0];
  const index = session.questions.indexOf(q);
  const openNav = async () => {
    if (!await page.locator(".navigator").isVisible()) await button(/^Navigator$/).click();
  };
  await openNav();
  await page.locator(".navigator-grid button").nth(index).click();
  const last = page.locator('.choice').last();
  await expect(last.locator("input")).toHaveAttribute("name", q.id);
  const rows = [];
  for (const [width,height] of [[360,640],[375,667],[390,844],[667,375],[768,1024],[1366,768]]) {
    await page.setViewportSize({ width,height });
    await page.evaluate(() => document.fonts.ready);
    const scroll = end => last.evaluate((el,end) => {
      for (let p = el.parentElement; p; p = p.parentElement)
        if (p.scrollHeight > p.clientHeight) p.scrollTop = end ? p.scrollHeight : 0;
    },end);
    await scroll(false);
    await page.screenshot({ path: join(dir,`${width}-top.png`) });
    await scroll(true);
    await page.screenshot({ path: join(dir,`${width}-end.png`) });
    const row = await last.evaluate(el => {
      const r = el.getBoundingClientRect();
      const footer = document.querySelector('.exam-footer').getBoundingClientRect().top;
      const x = Math.floor(r.left + r.width/2), y = Math.floor(r.bottom - 8);
      const scrolls = [];
      for (let p = el.parentElement; p; p = p.parentElement)
        if (p.scrollHeight > p.clientHeight) scrolls.push([p.className,p.scrollTop,p.scrollHeight-p.clientHeight,p.getBoundingClientRect().bottom]);
      return { x,y,footer,bottom:r.bottom,gap:footer-r.bottom,scrolls,
        hit:el.contains(document.elementFromPoint(x,y)) };
    });
    await page.touchscreen.tap(row.x,row.y);
    await expect(last.locator('input')).toBeChecked();
    await expect(last.locator('input')).toHaveAttribute('name',q.id);
    rows.push({width,height,...row,selected:true});
    console.log(width,q.id,row.gap,row.hit);
    if (width !== 1366) await last.locator('input').uncheck();
  }
  await writeFile(join(dir,'layout.json'),JSON.stringify({
    revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
    browser:await cdp.send('Browser.getVersion'),id:q.id,lang:q.lang,index,rows,
  },null,2));
  expect(rows.every(r => r.gap >= 16 && r.hit)).toBe(true);
  for (let i=0; i<q.correctAnswers.length-1; i++) await page.locator('.choice input').nth(i).check();
  await button(/^Tandai untuk review$/).click();
  await button(/^Pilih teks$/).tap();
  const field = page.locator('.highlight-tools textarea');
  await field.press('Home');
  await field.press('Shift+ArrowRight');
  await button(/^Sorot$/).press('Enter');
  await expect(page.locator('.highlight-prompt mark')).toBeVisible();
  await button(/^Hapus semua$/).tap();
  await expect(page.locator('.highlight-prompt mark')).toHaveCount(0);
  await button(/^Berikutnya$/).click();
  await button(/^Sebelumnya$/).click();
  await expect(last.locator('input')).toBeChecked();
  await expect.poll(async () => (await saved()).flags).toContain(q.id);
  await page.reload();
  const guest = button(/Coba .*tanpa akun|Coba latihan sebagai tamu/).first();
  const resume = button(/Lanjutkan sesi/);
  await guest.or(resume).or(choices).first().waitFor();
  if (await guest.isVisible()) await guest.click();
  await resume.or(choices).first().waitFor();
  if (await resume.isVisible()) await resume.click();
  await expect(last.locator('input')).toBeChecked();
  expect(await saved()).toMatchObject({id:session.id,deadline:session.deadline,flags:[q.id]});
  await openNav();
  const current = page.locator('.navigator-grid .current.answered.flagged');
  await expect(current.locator('.completion')).toHaveText('✓');
  await expect(page.locator('.correct,.incorrect,.practice-feedback')).toHaveCount(0);
  await page.screenshot({path:join(dir,'navigator.png')});
  await button(/^Review semua soal$/).click();
  await expect(page.locator('.review-counts')).toHaveText('1 terjawab · 64 kosong atau belum lengkap · 1 ditandai');
  await page.screenshot({path:join(dir,'review.png')});
  await page.locator('.review-list button').nth(index).click();
  await expect(last.locator('input')).toBeChecked();
  await openNav();
  await button(/^Review semua soal$/).click();
  await expect(page.locator('#submit-warning')).toContainText('dihitung salah');
  await button(/^Submit ujian$/).click();
  await expect(page.locator('.result-summary')).toContainText('Target latihan internal');
  await expect(page.locator('.result-summary')).toContainText('skor resmi AWS');
  const attempts = await saved('attempts');
  expect(attempts).toHaveLength(1);
  expect(await saved()).toBeUndefined();
  await expect(page.locator('.score')).toHaveText(`${attempts[0].scoreRate}%`);
  for (const d of attempts[0].domainPerformance)
    await expect(page.locator('#result-report')).toContainText(`${d.accuracy}% · ${d.correct}/${d.total}`);
  await page.screenshot({path:join(dir,'result.png')});
} finally {
  await browser?.close();
  await server.close();
}
