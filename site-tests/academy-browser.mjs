/** AC1A Academy browser acceptance suite (optional; requires Playwright + Chromium).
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
const results = { checks: [], external: [], firebase: [], errors: [], overflow: [], axe: {} };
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
  // 1. Every route at four widths: loads, shared shell present, no horizontal overflow.
  for (const width of [1366, 768, 375, 320]) {
    const context = await contextFor({ width, height: 900 });
    const page = await context.newPage(); watch(page);
    for (const r of ROUTES) {
      await page.goto(`${base}${r.path}`, { waitUntil: 'networkidle' });
      await page.waitForSelector('#siteHeader nav', { state: 'attached' });
      const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      if (sw > cw) results.overflow.push(`${r.path} @${width}: ${sw} > ${cw}`);
      if (width === 1366 || width === 375) await page.screenshot({ path: `${output}/${slug(r.path)}-${width}.png`, fullPage: true });
      if (width === 1366 && AxeBuilder) {
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).include('main').analyze();
        results.axe[r.path] = axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }));
      }
    }
    await context.close();
  }
  results.checks.push('all routes at 1366/768/375/320 with shared header');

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
    await page.locator('.ac-btn-primary').focus();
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
    assert.equal(await page.locator('li.ac-episode').count(), 12);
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
assert.deepEqual(results.errors, [], 'console errors or failed requests');
for (const [route, violations] of Object.entries(results.axe)) {
  const serious = violations.filter((v) => ['serious', 'critical'].includes(v.impact));
  assert.deepEqual(serious, [], `axe serious/critical on ${route}`);
}
console.log(`PASS academy browser suite: ${results.checks.length} checks; axe pages: ${Object.keys(results.axe).length}; evidence in ${output}`);
