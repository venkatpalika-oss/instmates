/** AC1A / AC1A-R1 Academy browser acceptance suite (optional; requires Playwright + Chromium).
 * Starts a loopback-only static server by default and blocks every request to
 * another origin, recording it as a failure. Folder routes are served as
 * <path>/index.html; Firebase cleanUrls/trailingSlash redirects are verified on
 * the preview channel, not here.
 * Environment: ACADEMY_BASE_URL (loopback only), ACADEMY_EVIDENCE_DIR,
 * ACADEMY_CHROMIUM_PATH, ACADEMY_AXE_MODULE (optional @axe-core/playwright path).
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { ROUTES } from '../public/academy/catalog.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
let server;
if (!process.env.ACADEMY_BASE_URL) {
  server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      const file = new URL(`../public${path}${path.endsWith('/') ? 'index.html' : ''}`, import.meta.url);
      if (!file.pathname.startsWith(new URL('../public/', import.meta.url).pathname)) { res.writeHead(403).end(); return; }
      const data = await readFile(file);
      const ext = file.pathname.split('.').pop();
      res.setHeader('Content-Type', ({ html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', ico: 'image/x-icon', svg: 'image/svg+xml' })[ext] || 'application/octet-stream');
      res.end(data);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
}
const base = process.env.ACADEMY_BASE_URL || `http://127.0.0.1:${server.address().port}`;
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname), 'Local server required');
const output = process.env.ACADEMY_EVIDENCE_DIR || '/tmp/instmates-academy-evidence';
await mkdir(output, { recursive: true });
const options = { headless: true };
if (process.env.ACADEMY_CHROMIUM_PATH) options.executablePath = process.env.ACADEMY_CHROMIUM_PATH;
const AxeBuilder = process.env.ACADEMY_AXE_MODULE ? (await import(process.env.ACADEMY_AXE_MODULE)).default : null;

const browser = await chromium.launch(options);
const results = { checks: [], external: [], firebase: [], errors: [], overflow: [], targets: [], smallText: [], hiddenByNav: [], footerGap: [], axe: {}, axeFullPage: {}, minFontPx: Infinity };
const slug = (p) => p.replace(/^\/|\/$/g, '').replace(/\//g, '_') || 'root';

async function contextFor(viewport, javaScriptEnabled = true) {
  const context = await browser.newContext({ viewport, javaScriptEnabled });
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (/firebase|gstatic\.com\/firebasejs|googleapis/i.test(url)) results.firebase.push(url);
    if (new URL(url).origin !== new URL(base).origin) { results.external.push(url); return route.abort(); }
    return route.continue();
  });
  return context;
}
const watch = (page) => {
  page.on('pageerror', (e) => results.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') results.errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) results.errors.push(`${r.status()} ${r.url()}`); });
};

try {
  // 1. Every route at five widths: loads, shared shell present, no horizontal overflow,
  //    44 px targets, readable text, nothing stranded behind the fixed bottom nav, no large gap before the footer.
  for (const width of [1366, 768, 390, 375, 320]) {
    const context = await contextFor({ width, height: width > 800 ? 900 : 800 });
    const page = await context.newPage(); watch(page);
    for (const r of ROUTES) {
      await page.goto(`${base}${r.path}`, { waitUntil: 'networkidle' });
      await page.waitForSelector('#siteHeader nav', { state: 'attached' });
      const m = await page.evaluate(() => {
        const main = document.querySelector('main');
        const inline = (a) => [...a.parentElement.childNodes].some((n) => n !== a && n.nodeType === 3 && n.textContent.trim());
        const small = [...main.querySelectorAll('a, button, summary')].filter((a) => a.offsetParent && !inline(a))
          .map((a) => ({ t: a.textContent.trim().slice(0, 40), h: Math.round(a.getBoundingClientRect().height) })).filter((x) => x.h < 44);
        let minFont = Infinity; const tiny = [];
        const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const el = walker.currentNode.parentElement; if (!walker.currentNode.textContent.trim() || !el.offsetParent) continue;
          if (el.closest('[aria-hidden="true"], .sr-only')) continue;
          const px = parseFloat(getComputedStyle(el).fontSize); minFont = Math.min(minFont, px);
          if (px < 12.5) tiny.push(`${walker.currentNode.textContent.trim().slice(0, 30)} ${px}px`);
        }
        const last = [...main.children].pop().getBoundingClientRect().bottom + scrollY;
        const footer = document.querySelector('#siteFooter footer, #siteFooter > *, footer');
        const gap = footer ? Math.round(footer.getBoundingClientRect().top + scrollY - last) : null;
        return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, small, minFont, tiny, gap };
      });
      if (m.sw > m.cw) results.overflow.push(`${r.path} @${width}: ${m.sw} > ${m.cw}`);
      for (const x of m.small) results.targets.push(`${r.path} @${width}: "${x.t}" ${x.h}px`);
      for (const x of m.tiny) results.smallText.push(`${r.path} @${width}: ${x}`);
      results.minFontPx = Math.min(results.minFontPx, m.minFont);
      if (m.gap === null || m.gap > 72) results.footerGap.push(`${r.path} @${width}: ${m.gap}px`);
      if (width <= 768) {
        // Real viewport: tab through every focusable element in main; each must be visible above the fixed bottom nav.
        const covered = await page.evaluate(async () => {
          const nav = document.querySelector('.mobile-bottom-nav');
          const head = document.querySelector('#siteHeader > header');
          const out = [];
          for (const el of document.querySelectorAll('main a, main button')) {
            if (!el.offsetParent) continue;
            el.focus(); await new Promise((r) => requestAnimationFrame(() => r()));
            const b = el.getBoundingClientRect(); const navTop = nav ? nav.getBoundingClientRect().top : innerHeight;
            const headBottom = head ? head.getBoundingClientRect().bottom : 0;
            if (b.bottom > navTop + 1 || b.top < headBottom - 1) out.push(`${el.textContent.trim().slice(0, 30)} (${Math.round(b.bottom)} > ${Math.round(navTop)})`);
          }
          window.scrollTo(0, document.documentElement.scrollHeight);
          await new Promise((r) => requestAnimationFrame(() => r()));
          const f = document.querySelector('#siteFooter'); const fb = f ? [...f.querySelectorAll('a')].pop() : null;
          if (fb && nav && fb.getBoundingClientRect().bottom > nav.getBoundingClientRect().top + 1) out.push('last footer link under nav at page end');
          return out;
        });
        for (const c of covered) results.hiddenByNav.push(`${r.path} @${width}: ${c}`);
      }
      if ([1366, 390, 375].includes(width)) {
        await page.screenshot({ path: `${output}/${slug(r.path)}-${width}.png`, fullPage: true });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: `${output}/${slug(r.path)}-${width}-viewport.png` });
      }
      if ((width === 1366 || width === 375) && AxeBuilder) {
        const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
        const full = await new AxeBuilder({ page }).withTags(tags).analyze();
        results.axeFullPage[`${r.path} @${width}`] = full.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(' ')) }));
        if (width === 1366) {
          const axe = await new AxeBuilder({ page }).withTags(tags).include('main').analyze();
          results.axe[r.path] = axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }));
        }
      }
    }
    await context.close();
  }
  results.checks.push('all routes at 1366/768/390/375/320: overflow, 44px targets, text size, bottom-nav cover, footer gap');

  // 1b. Accessibility tree of the two main pages, for basic screen-reader verification.
  {
    const context = await contextFor({ width: 1366, height: 900 });
    const page = await context.newPage();
    for (const p of ['/academy/', '/academy/courses/beyond-the-sensor/']) {
      await page.goto(`${base}${p}`, { waitUntil: 'networkidle' });
      await writeFile(`${output}/${slug(p)}-aria.yml`, await page.locator('main').ariaSnapshot());
    }
    results.checks.push('accessibility tree snapshots written');
    await context.close();
  }

  // 2. Desktop navigation: Academy follows Simulations and reaches /academy/.
  {
    const context = await contextFor({ width: 1366, height: 900 });
    const page = await context.newPage(); watch(page);
    await page.goto(`${base}/simulations/`, { waitUntil: 'networkidle' });
    const primary = await page.locator('nav.main-nav > a').allInnerTexts();
    assert.equal(primary[primary.indexOf('Simulations') + 1], 'Academy');
    await page.locator('nav.main-nav > a', { hasText: 'Academy' }).click();
    await page.waitForURL(`${base}/academy/`);
    results.checks.push('desktop primary nav: Simulations -> Academy -> /academy/');

    // 3. Keyboard: skip link first, then main receives focus; CTA focus ring visible.
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.className), 'ac-skip');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'main');
    await page.locator('.ac-hero .ac-btn-primary').focus();
    const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return `${s.outlineStyle} ${s.outlineWidth}`; });
    assert.match(ring, /solid 3px/);
    let reached = false;
    for (let i = 0; i < 40 && !reached; i++) {
      await page.keyboard.press('Tab');
      reached = await page.evaluate(() => document.activeElement.getAttribute('href') === '/academy/about/');
    }
    assert.ok(reached, 'about link reachable by keyboard');
    await page.keyboard.press('Enter');
    await page.waitForURL(`${base}/academy/about/`);
    results.checks.push('keyboard: skip link, focus ring, tab to and activate links');
    await context.close();
  }

  // 4. Mobile navigation: native menu lists Academy after Simulations and navigates.
  {
    const context = await contextFor({ width: 375, height: 800 });
    const page = await context.newPage(); watch(page);
    await page.goto(`${base}/academy/courses/`, { waitUntil: 'networkidle' });
    await page.locator('details.mobile-menu > summary').click();
    const items = await page.locator('details.mobile-menu nav a').allInnerTexts();
    assert.equal(items[items.indexOf('Simulations') + 1], 'Academy');
    await page.locator('details.mobile-menu nav a', { hasText: 'Academy' }).click();
    await page.waitForURL(`${base}/academy/`);
    results.checks.push('mobile menu: Simulations -> Academy -> /academy/');
    await context.close();
  }

  // 5. JavaScript disabled: core content and course links are present without scripts.
  {
    const context = await contextFor({ width: 1366, height: 900 }, false);
    const page = await context.newPage();
    for (const r of ROUTES) {
      await page.goto(`${base}${r.path}`);
      assert.ok((await page.locator('main h1').innerText()).length > 5, `${r.path} h1 without JS`);
    }
    await page.goto(`${base}/academy/courses/beyond-the-sensor/`);
    assert.equal(await page.locator('li.ac-episode, li.ac-episode-planned').count(), 12);
    assert.equal(await page.locator('li.ac-episode a[target="_blank"]').count(), 4);
    await page.goto(`${base}/academy/`);
    assert.ok(await page.locator('a[href="/academy/courses/beyond-the-sensor/"]').count() > 0);
    await page.screenshot({ path: `${output}/academy-no-js-1366.png`, fullPage: true });
    results.checks.push('content and links readable with JavaScript disabled');
    await context.close();
  }
} finally {
  await writeFile(`${output}/academy-results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  server?.close();
}

assert.deepEqual(results.firebase, [], 'Firebase SDK requests');
assert.deepEqual(results.external, [], 'third-party requests before user interaction');
assert.deepEqual(results.overflow, [], 'horizontal overflow');
assert.deepEqual(results.targets, [], 'interactive targets under 44 px');
assert.deepEqual(results.smallText, [], 'secondary text under 12.5 px');
assert.deepEqual(results.hiddenByNav, [], 'focusable content hidden behind the fixed bottom nav');
assert.deepEqual(results.footerGap, [], 'excess space before the footer');
assert.deepEqual(results.errors, [], 'console errors or failed requests');
for (const [route, violations] of Object.entries(results.axe)) {
  const serious = violations.filter((v) => ['serious', 'critical'].includes(v.impact));
  assert.deepEqual(serious, [], `axe serious/critical on ${route}`);
}
console.log(`PASS academy browser suite: ${results.checks.length} checks; axe pages: ${Object.keys(results.axe).length}; evidence in ${output}`);
