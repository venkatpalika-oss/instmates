/** Interactive platform: local browser acceptance (desktop + mobile). No production requests.
 * node site-tests/interactive-browser.mjs
 * INTERACTIVE_CHROMIUM_PATH: optional Chromium executable.
 * HOME_AXE_MODULE: @axe-core/playwright path if not installed locally.
 * INTERACTIVE_EVIDENCE_DIR: screenshots and report (default /tmp/instmates-interactive-evidence).
 * Firebase SDKs are stubbed signed-out/empty; analytics is never contacted. */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, mkdir, writeFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { default: AxeBuilder } = require(process.env.HOME_AXE_MODULE || "@axe-core/playwright");
const { default: DATA } = await import("../public/assets/js/interactive/data/signals-4-20ma.js");
const { allPaths } = await import("../public/assets/js/interactive/components/fault-finder.js");

const root = fileURLToPath(new URL("../public/", import.meta.url));
const output = process.env.INTERACTIVE_EVIDENCE_DIR || "/tmp/instmates-interactive-evidence";
await mkdir(output, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".ico": "image/x-icon", ".json": "application/json" };
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    let file = path.resolve(root, "." + pathname);
    if (!file.startsWith(root.replace(/\/$/, ""))) { res.writeHead(403).end(); return; }
    try { if ((await stat(file)).isDirectory()) file = path.join(file, "index.html"); } catch { file = file.replace(/\/$/, "") + ".html"; }
    const data = await readFile(file);
    res.setHeader("Content-Type", TYPES[path.extname(file)] || "application/octet-stream");
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ headless: true, ...(process.env.INTERACTIVE_CHROMIUM_PATH ? { executablePath: process.env.INTERACTIVE_CHROMIUM_PATH } : {}) });
const errors = [], networkErrors = [], checks = [], a11y = [];
const auth = `export const getAuth=()=>({currentUser:null}),browserLocalPersistence={},browserSessionPersistence={};
export const onAuthStateChanged=(a,cb)=>{queueMicrotask(()=>cb(null));return ()=>{}};
export const signOut=()=>{throw Error('Forbidden')},setPersistence=signOut,signInWithEmailAndPassword=signOut,createUserWithEmailAndPassword=signOut;`;
const fsStub = `export const getFirestore=()=>({}),collection=(d,n)=>({n}),query=(...a)=>a,where=(...a)=>a,orderBy=(...a)=>a,limit=x=>x;
export const getDocs=async()=>({docs:[]}),getCountFromServer=async()=>({data:()=>({count:0})}),doc=(...a)=>a,getDoc=async()=>({exists:()=>false}),serverTimestamp=()=>null;
export const setDoc=()=>{throw Error('Forbidden')},addDoc=setDoc,updateDoc=setDoc,deleteDoc=setDoc,onSnapshot=()=>()=>{};`;

async function newPage(viewport) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block", reducedMotion: "reduce" });
  await context.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.origin === base) return route.continue();
    let body = "", contentType = "text/javascript";
    if (u.pathname.endsWith("/firebase-app.js")) body = "export const getApps=()=>[],initializeApp=()=>({}),getApp=()=>({});";
    else if (u.pathname.endsWith("/firebase-auth.js")) body = auth;
    else if (u.pathname.endsWith("/firebase-firestore.js")) body = fsStub;
    else if (u.pathname.endsWith("/firebase-storage.js")) body = "export const getStorage=()=>({});";
    else if (u.hostname === "fonts.googleapis.com") contentType = "text/css";
    else if (u.hostname === "www.googletagmanager.com") body = "";
    else return route.abort();
    return route.fulfill({ status: 200, contentType, headers: { "access-control-allow-origin": "*" }, body });
  });
  await context.addInitScript(() => { window.__im = []; document.addEventListener("im:track", (e) => window.__im.push(e.detail.name)); });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(`${page.url()} ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(`${page.url()} ${m.text()}`); });
  page.on("response", (r) => { if (r.status() >= 400 && r.url().startsWith(base)) networkErrors.push(`${r.status()} ${r.url()}`); });
  return { page, context };
}

async function ready(page, url) {
  await page.goto(base + url);
  await page.waitForFunction(() => [...document.querySelectorAll("[data-im]")].every((n) => n.dataset.imMounted === "true"), null, { timeout: 15000 });
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
async function axeComponents(page, name) {
  let builder = new AxeBuilder({ page });
  for (const sel of [".im-card", ".im-next", ".im-quick", ".im-reference", ".im-search"]) if (await page.locator(sel).count()) builder = builder.include(sel);
  const r = await builder.withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  a11y.push({ name, violations: r.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })) });
  assert.equal(r.violations.length, 0, `${name}: ${JSON.stringify(a11y.at(-1).violations)}`);
}
const shot = (page, name, fullPage = true) => page.screenshot({ path: `${output}/${name}.png`, fullPage });

const PILOT = ["/knowledge/field/signals/4-20ma/", "/knowledge/field/signals/4-20ma/troubleshooting/", "/knowledge/field/signals/4-20ma/scaling-calculation/",
  "/knowledge/field/signals/4-20ma/loop-resistance/", "/knowledge/field/signals/4-20ma/case-study/", "/knowledge/field/signals/4-20ma/420ma-basics/",
  "/knowledge/field/signals/4-20ma/live-zero/", "/knowledge/field/signals/4-20ma/diagnostics/", "/knowledge/field/signals/4-20ma/calibration/", "/knowledge/", "/search/"];

try {
  for (const [label, viewport] of [["desktop", { width: 1366, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
    const { page, context } = await newPage(viewport);
    for (const url of PILOT) {
      await ready(page, url);
      assert.ok(await overflow(page), `${label} ${url}: horizontal overflow`);
      assert.equal(await page.locator("#siteHeader .siteHeader").count(), 1, `${url}: shared header`);
      assert.equal(await page.locator("#siteFooter footer").count(), 1, `${url}: shared footer`);
      await axeComponents(page, `${label} ${url}`);
      await shot(page, `${label}-${url.replace(/\W+/g, "_") || "root"}`);
    }
    checks.push(`${label}: ${PILOT.length} pages mount every component, shared header/footer, no overflow, axe clean on components`);
    await context.close();
  }

  const { page } = await newPage({ width: 1366, height: 900 });

  // Fault finder: every decision path, through the real UI, on desktop and mobile.
  const tree = DATA["tree-troubleshoot"];
  const paths = allPaths(tree);
  const runAllPaths = async (pg) => {
    await ready(pg, "/knowledge/field/signals/4-20ma/troubleshooting/");
    const f = pg.locator(".im-ff");
    for (const p of paths) {
      if (await f.getByRole("button", { name: "Start over" }).isVisible()) await f.getByRole("button", { name: "Start over" }).click();
      for (let i = 0; i < p.length - 1; i++) {
        const opt = tree.nodes[p[i]].options.find((o) => o.next === p[i + 1]);
        await f.getByRole("button", { name: opt.label, exact: true }).click();
      }
      const n = tree.nodes[p.at(-1)];
      await assert.doesNotReject(f.locator(".im-ff-outcome-title", { hasText: n.title }).waitFor({ timeout: 3000 }));
      const eyebrow = await f.locator(".im-eyebrow").nth(1).textContent();
      assert.equal(eyebrow, n.unverified ? "Not verified" : "Probable cause · verify before acting", p.join(" → "));
    }
    return f;
  };
  {
    const mobile = await newPage({ width: 390, height: 844 });
    await runAllPaths(mobile.page);
    assert.ok(await overflow(mobile.page), "mobile fault finder: horizontal overflow");
    await shot(mobile.page, "fault-finder-mobile-outcome", false);
    await mobile.context.close();
  }
  const ff = await runAllPaths(page);
  // Back button and keyboard focus.
  await ff.getByRole("button", { name: "Start over" }).click();
  await ff.locator(".im-option").first().click();
  assert.equal(await page.evaluate(() => document.activeElement.classList.contains("im-option")), true, "focus moves to the next question's first option");
  await ff.getByRole("button", { name: "← Back" }).click();
  assert.match(await ff.locator(".im-ff-question").textContent(), /What loop current do you measure/);
  await shot(page, "fault-finder-outcome", false);
  checks.push(`fault finder: all ${paths.length} decision paths reach their outcome on desktop and mobile, with the probable-cause / not-verified label; Back and focus work`);

  // Sim launch preset.
  await ff.getByRole("button", { name: "Start over" }).click().catch(() => {});
  await ff.getByRole("button", { name: "About 0 mA (no current)", exact: true }).click();
  await ff.getByRole("button", { name: "Yes, the supply is healthy", exact: true }).click();
  await ff.getByRole("button", { name: "About 0 V", exact: true }).click();
  await ff.getByRole("link", { name: "Try the open-loop fault" }).click();
  await page.waitForURL(/4-20ma-loop\/#fault=open$/);
  await page.waitForFunction(() => document.getElementById("fault") && document.getElementById("fault").value === "open");
  assert.match(await page.locator("#loop-reading").textContent(), /^0(\.0+)? mA$/);
  checks.push("simulator opens with the preset fault from a fault-finder outcome (#fault=open → 0 mA)");
  await page.goto("about:blank");
  await page.goto(base + "/simulations/4-20ma-loop/#fault=bogus");
  await page.waitForFunction(() => document.getElementById("fault").value === "normal");
  checks.push("unknown #fault= value is ignored (simulator starts from defaults)");

  // Scaling calculator.
  await ready(page, "/knowledge/field/signals/4-20ma/scaling-calculation/");
  const calc = page.locator(".im-calc");
  const outs = () => calc.locator(".im-out-value").allTextContents();
  assert.deepEqual(await outs(), ["12 mA", "50 %", "50 bar"]);
  await calc.getByLabel("Known value").fill("8");
  assert.deepEqual(await outs(), ["8 mA", "25 %", "25 bar"]);
  await calc.getByLabel("Known value").fill("3.5");
  assert.match(await calc.locator(".im-band").textContent(), /failure-signal region \(low\)/);
  assert.match(await calc.locator(".im-band").textContent(), /Read the transmitter diagnostics before concluding/);
  await calc.getByLabel("Known value").fill("3.7");
  assert.match(await calc.locator(".im-band").textContent(), /transition region/);
  await calc.getByLabel("Known value").fill("0");
  assert.match(await calc.locator(".im-band").textContent(), /polarity/);
  await calc.getByLabel("I know the").selectOption("pv");
  await calc.getByLabel("Lower range value (LRV)").fill("-50"); await calc.getByLabel("Upper range value (URV)").fill("50");
  await calc.getByLabel("Known value").fill("0");
  assert.deepEqual(await outs(), ["12 mA", "50 %", "0 bar"]);
  await calc.getByLabel("Upper range value (URV)").fill("-60");
  assert.match(await calc.locator(".im-error").textContent(), /URV must be greater than LRV/);
  checks.push("scaling calculator: worked examples, NE 43 failure/transition/no-current regions, negative range, invalid range message");

  // Loop voltage calculator.
  await ready(page, "/knowledge/field/signals/4-20ma/loop-resistance/");
  const lv = page.locator(".im-calc");
  const band = () => lv.locator(".im-band").textContent();
  const tx = async () => (await lv.locator(".im-out-value").first().textContent());
  assert.equal(await tx(), "18.1 V"); assert.match(await band(), /^7\.6 V above the entered transmitter minimum/);
  assert.ok(await lv.getByLabel(/Transmitter minimum voltage \(illustrative default/).isVisible());
  assert.ok(await lv.getByLabel(/Conductor resistance \(illustrative default/).isVisible());
  await lv.getByLabel("Supply voltage").fill("16");
  assert.equal(await tx(), "10.1 V"); assert.match(await band(), /^Insufficient compliance voltage/);
  await lv.getByLabel("Supply voltage").fill("24");
  await lv.getByLabel("Receiver input resistance").fill("675"); await lv.getByLabel("Cable length (one way)").fill("0");
  await lv.getByLabel("Check at loop current").fill("20");
  assert.equal(await tx(), "10.5 V"); assert.match(await band(), /^Zero margin/); assert.match(await band(), /not a healthy design/);
  await lv.getByLabel("Supply voltage").fill("-1");
  assert.match(await lv.locator(".im-error").textContent(), /must not be negative/);
  await lv.getByLabel("Supply voltage").fill("0");
  assert.match(await lv.locator(".im-error").textContent(), /greater than 0 V/);
  checks.push("loop voltage calculator: 18.1 V example, insufficient (16 V), zero margin not healthy, negative and zero supply rejected, illustrative labels shown");

  // Hotspots by keyboard.
  await ready(page, "/knowledge/field/signals/4-20ma/");
  const hs = page.locator(".im-hs");
  await hs.locator(".im-hs-dot").first().focus();
  await page.keyboard.press("Enter");
  assert.match(await hs.locator(".im-hs-panel h3").textContent(), /^1\. Loop supply/);
  await hs.locator(".im-hs-chip").nth(5).click();
  assert.match(await hs.locator(".im-hs-panel h3").textContent(), /^6\. 2-wire transmitter/);
  assert.equal(await hs.locator(".im-hs-dot").nth(5).getAttribute("aria-pressed"), "true");
  await shot(page, "hotspots", false);
  checks.push("hotspot diagram: keyboard (Enter on a hotspot) and chip selection, aria-pressed state");

  // Assessment: all correct.
  const quiz = page.locator(".im-as");
  for (const q of DATA["quiz-fundamentals"].questions) {
    await quiz.getByRole("button", { name: q.options[q.answer], exact: true }).click();
    await quiz.locator(".im-btn-primary").click();
  }
  assert.match(await quiz.locator("h3").textContent(), /^5 of 5 correct$/);
  // Answer positions change between draws; the right option is still the one marked correct.
  const q0 = DATA["quiz-fundamentals"].questions[0];
  const seen = new Set();
  for (let n = 0; n < 16; n++) {
    await page.reload(); await page.waitForFunction(() => document.querySelector(".im-as .im-option"));
    const labels = await quiz.locator(".im-option").allTextContents();
    seen.add(labels.indexOf(q0.options[q0.answer]));
    await quiz.getByRole("button", { name: q0.options[q0.answer], exact: true }).click();
    assert.equal(await quiz.locator(".im-option.is-right").textContent(), q0.options[q0.answer], "mapped answer highlighted");
    assert.match(await quiz.locator(".im-good").textContent(), /^Correct\./);
  }
  assert.ok(seen.size >= 2, `correct answer appeared at positions ${[...seen]}`);
  checks.push("assessment: 5 questions answered by answer text, score shown; answer position varies across draws and the mapped answer is marked correct");

  // Case challenge: a wrong then right answer, then reveal.
  await ready(page, "/knowledge/field/signals/4-20ma/case-study/");
  const cc = page.locator(".im-cc");
  await cc.locator(".im-option", { hasText: "Replace the transmitter" }).click();
  assert.match(await cc.locator(".im-bad").textContent(), /most expensive guess/);
  await cc.locator(".im-option", { hasText: "Measure the loop current in the field" }).click();
  await cc.getByRole("button", { name: "Next clue →" }).click();
  await cc.locator(".im-option", { hasText: "Check the process connection" }).click();
  await cc.getByRole("button", { name: "Reveal what they found →" }).click();
  assert.match(await cc.textContent(), /impulse line was completely plugged/);
  assert.match(await cc.locator(".im-score").textContent(), /1 of 2/);
  assert.equal(await page.locator("details.im-reference").getAttribute("open"), null, "write-up stays collapsed (no spoiler)");
  checks.push("case challenge: feedback on wrong answer, reveal, score; original write-up kept collapsed below");

  // Search page and the hub box.
  await page.goto(base + "/search/?q=loop%20resistance");
  await page.waitForSelector(".im-search-results li");
  assert.match(await page.locator(".im-search-results a").first().getAttribute("href"), /\/4-20ma\/loop-resistance\/$/);
  await ready(page, "/knowledge/");
  await page.getByLabel("Search InstMates knowledge").fill("flash point");
  await page.waitForSelector(".im-search-results li");
  assert.match(await page.locator(".im-search-results a").first().getAttribute("href"), /flash-point-analyzer/);
  checks.push("search: results page from ?q= and live results in the Knowledge Hub box");

  await page.getByLabel("Search InstMates knowledge").press("Tab"); // commit → "change" records the search
  await page.waitForFunction(() => window.__im.includes("im_search"));
  const events = await page.evaluate(() => window.__im);
  assert.ok(events.includes("im_search"), "search event observed");
  checks.push("analytics helper emits im:* events (gtag untouched when absent)");

  assert.deepEqual(networkErrors, [], "no local 4xx/5xx");
  assert.deepEqual(errors, [], "no runtime or console errors");
  checks.push("zero local HTTP errors and zero runtime/console errors");
  await writeFile(`${output}/report.json`, JSON.stringify({ checks, a11y }, null, 2));
  console.log(JSON.stringify({ result: "PASS", checks }, null, 2));
} catch (e) {
  await writeFile(`${output}/report.json`, JSON.stringify({ checks, a11y, errors, networkErrors, failure: String(e && e.stack || e) }, null, 2));
  console.error({ checks, errors, networkErrors });
  throw e;
} finally {
  await browser.close();
  server.close();
}
