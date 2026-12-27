/** Password-reset acceptance against the Firebase Auth Emulator (demo project, never live Firebase).
 *
 *   firebase emulators:exec --only auth --project demo-instmates "node site-tests/password-reset-emulator.mjs"
 *
 * RESET_SDK_DIR: required. Directory of the npm package firebase@9.23.0, whose firebase-*.js files are the
 *   same browser modules the site loads from gstatic.
 * RESET_CHROMIUM_PATH: optional Chromium executable. RESET_EVIDENCE_DIR: optional screenshot directory.
 *
 * The shipped pages run unmodified with the genuine SDK. Only the Identity Toolkit host is redirected, to
 * the emulator; Firestore and every other external host are blocked, so nothing reaches production.
 * The emulator issues a reset code but sends no email: this does NOT prove real email delivery.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const EMULATOR = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const PROJECT = process.env.GCLOUD_PROJECT;
const SDK = process.env.RESET_SDK_DIR;
assert.match(EMULATOR || "", /^(127\.0\.0\.1|localhost):\d+$/, "a local Auth Emulator is required");
assert.match(PROJECT || "", /^demo-/, "a demo- project is required");
assert.equal(JSON.parse(await readFile(path.join(SDK, "package.json"), "utf8")).version, "9.23.0");

const root = fileURLToPath(new URL("../public/", import.meta.url));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".json": "application/json" };
const server = createServer(async (req, res) => {
  try {
    let file = path.resolve(root, "." + decodeURIComponent(new URL(req.url, "http://localhost").pathname));
    if (!(file + path.sep).startsWith(root)) return res.writeHead(403).end();
    try { if ((await stat(file)).isDirectory()) file = path.join(file, "index.html"); } catch { file += ".html"; }
    const data = await readFile(file);
    res.setHeader("Content-Type", types[path.extname(file)] || "application/octet-stream");
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

const emu = async (url, body) => {
  const res = await fetch(`http://${EMULATOR}${url}`, body
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
  return { status: res.status, json: await res.json() };
};
const signIn = (email, password) =>
  emu("/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo", { email, password, returnSecureToken: true });
const codes = async () => (await emu(`/emulator/v1/projects/${PROJECT}/oobCodes`)).json.oobCodes;

const browser = await chromium.launch(process.env.RESET_CHROMIUM_PATH ? { executablePath: process.env.RESET_CHROMIUM_PATH } : {});
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" });
const loads = [], blocked = new Set(), authCalls = [];
await context.route("**/*", async (route) => {
  const request = route.request();
  const url = new URL(request.url());
  if (url.origin === base) { loads.push(url.pathname); return route.continue(); }
  const sdk = url.href.match(/^https:\/\/www\.gstatic\.com\/firebasejs\/9\.23\.0\/(firebase-[a-z]+\.js)$/);
  if (sdk) {
    return route.fulfill({ contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: await readFile(path.join(SDK, sdk[1])) });
  }
  if (url.hostname === "identitytoolkit.googleapis.com") {
    if (request.method() !== "OPTIONS") authCalls.push(url.pathname);
    const response = await route.fetch({ url: `http://${EMULATOR}/${url.hostname}${url.pathname}${url.search}` });
    return route.fulfill({ response });
  }
  blocked.add(url.hostname);
  return route.abort();
});

const pageErrors = [];
const open = async (route) => {
  const page = await context.newPage();
  page.dialogs = [];
  page.on("dialog", async (d) => { page.dialogs.push(d.message()); await d.accept(); });
  page.on("pageerror", (e) => pageErrors.push(`${route}: ${e.message}`));
  loads.length = 0;
  await page.goto(base + route);
  return page;
};
const check = (name) => console.log(`ok - ${name}`);
const EMAIL = "reset-user@example.test", OLD = "old-password-1", NEW = "new-password-2";

try {
  await emu("/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo", { email: EMAIL, password: OLD, returnSecureToken: true });
  assert.equal((await signIn(EMAIL, OLD)).status, 200);

  let page = await open("/forgot-password/");
  await page.waitForSelector("body.auth-ready");
  await page.waitForSelector("#siteFooter > *", { state: "attached" });
  assert.equal(await page.locator("header.siteHeader").count(), 1);
  assert.equal(await page.locator("#siteFooter > footer, #siteFooter footer").count(), 1);
  assert.equal(await page.locator(".mobile-bottom-nav").count(), 1);
  assert.equal(await page.locator('script[src^="/assets/js/auth.js"]').count(), 1);
  for (const file of ["/includes/header.html", "/includes/footer.html", "/assets/js/auth.js", "/assets/js/firebase.js"]) {
    assert.equal(loads.filter((p) => p === file).length, 1, `${file} must load exactly once`);
  }
  assert.equal(await page.evaluate(async () => (await import("https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js")).getApps().length), 1);
  check("shared header and footer render once; one Firebase app; auth.js and firebase.js load once");
  if (process.env.RESET_EVIDENCE_DIR) await page.screenshot({ path: path.join(process.env.RESET_EVIDENCE_DIR, "forgot-password.png") });

  await page.fill('main input[type="email"]', EMAIL);
  await page.click('main button[type="submit"]');
  await page.waitForURL(`${base}/login/`);
  assert.deepEqual(page.dialogs, ["Password reset link sent. Please check your email."]);
  const issued = (await codes()).filter((c) => c.email === EMAIL && c.requestType === "PASSWORD_RESET");
  assert.equal(issued.length, 1);
  assert.equal(authCalls.filter((p) => p.endsWith("/accounts:sendOobCode")).length, 1);
  check("form makes one PASSWORD_RESET request, confirms, and lands on /login/");

  const reset = await emu("/identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=demo", { oobCode: issued[0].oobCode, newPassword: NEW });
  assert.equal(reset.status, 200);
  assert.equal((await signIn(EMAIL, OLD)).status, 400);
  check("issued code sets a new password; the old password is rejected");

  await page.waitForFunction(() => typeof window.loginUser === "function");
  await page.fill('main input[type="email"]', EMAIL);
  await page.fill('main input[type="password"]', NEW);
  await page.click("#loginBtn");
  await page.waitForSelector("#authStatus.success");
  check("the new password signs in through the shipped /login/ page");
  await page.close();

  page = await open("/forgot-password/");
  await page.waitForFunction(() => typeof window.handleReset === "function");
  await page.fill('main input[type="email"]', "nobody@example.test");
  await page.click('main button[type="submit"]');
  for (let i = 0; i < 50 && !page.dialogs.length; i += 1) await page.waitForTimeout(100);
  assert.equal(page.dialogs.length, 1);
  assert.match(page.dialogs[0], /auth\/user-not-found/);
  assert.equal(page.url(), `${base}/forgot-password/`);
  check("a rejected request shows the error and stays on the page");
  await page.close();

  // Signed-out visitors: clear the persisted session first.
  page = await open("/forgot-password/");
  await page.evaluate(() => new Promise((r) => { const q = indexedDB.deleteDatabase("firebaseLocalStorageDb"); q.onsuccess = q.onerror = q.onblocked = r; localStorage.clear(); }));
  await page.close();
  page = await open("/submit-case/");
  await page.waitForURL(`${base}/login/`);
  check("signed-out /submit-case/ redirects to /login/");
  await page.close();
  page = await open("/question/");
  await page.waitForSelector("#loginNote", { state: "visible" });
  assert.equal(await page.locator("#loginNote a").getAttribute("href"), "/login/");
  check("signed-out /question/ shows the /login/ note");

  assert.deepEqual(pageErrors, []);
  check("no uncaught page errors");
  console.log(`blocked external hosts: ${[...blocked].sort().join(", ") || "none"}`);
} finally {
  await browser.close();
  server.close();
}
