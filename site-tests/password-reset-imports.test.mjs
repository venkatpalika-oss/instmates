// Password-reset hotfix contract: every Firebase SDK import must name a real module, and pages that
// use Firebase Auth must take the initialised instance from /assets/js/firebase.js.
// Run: npm --prefix site-tests test   (no emulator, no network)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
const read = (file) => readFileSync(path.join(PUBLIC_DIR, file), "utf8");
const sources = readdirSync(PUBLIC_DIR, { recursive: true }).filter((f) => /\.(html|js|mjs)$/.test(f));

test("no page or script imports a truncated Firebase SDK URL", () => {
  const broken = [];
  for (const file of sources) {
    for (const [url] of read(file).matchAll(/https:\/\/www\.gstatic\.com\/firebasejs\/[^"'`\s)]*/g)) {
      if (!/\/firebase-[a-z-]+\.js$/.test(url)) broken.push(`${file}: ${url}`);
    }
  }
  assert.deepEqual(broken, []);
});

for (const file of ["forgot-password.html", "question.html", "submit-case.html"]) {
  test(`${file} uses the initialised auth instance`, () => {
    const src = read(file);
    assert.match(src, /import \{ auth(?:, db)? \} from "\/assets\/js\/firebase\.js"/);
    assert.doesNotMatch(src, /getAuth\(\)/);
    assert.doesNotMatch(src, /<script[^>]*\ssrc="[^"]*\/"/, "script src must name a file");
  });
}

for (const file of ["forgot-password.html", "question.html", "submit-case.html"]) {
  test(`${file} sends users to the canonical /login/ route`, () => {
    const src = read(file);
    assert.doesNotMatch(src, /login\.html/);
    assert.match(src, /(?:href="|window\.location\.href = ")\/login\/"/);
  });
}

test("forgot-password loads the shared header and footer exactly once", () => {
  const src = read("forgot-password.html");
  assert.equal(src.match(/id="siteHeader"/g).length, 1);
  assert.equal(src.match(/id="siteFooter"/g).length, 1);
  assert.equal(src.match(/<script src="\/assets\/js\/includes\.js[^"]*"><\/script>/g).length, 1);
  // includes.js loads auth.js itself; a page-level auth script or init would initialise twice.
  assert.doesNotMatch(src, /<script[^>]*src="[^"]*(?:auth|firebase|auth-guard|header-auth)\.js/);
  assert.doesNotMatch(src, /initializeApp|getAuth\s*\(/);
});

// Runs the shipped inline handler with its imports replaced by recorders. This proves the page's own
// logic only; it says nothing about Firebase accepting the request or delivering an email.
function loadResetHandler(send) {
  const inline = read("forgot-password.html").match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  const body = inline.replace(/import\s*\{[^}]*\}\s*from\s*"[^"]*";/g, "");
  assert.doesNotMatch(body, /\bimport\b/);
  const calls = { alerts: [], sent: [], prevented: 0 };
  const auth = { name: "shared-auth" };
  const window = { location: { href: "/forgot-password/" } };
  new Function("window", "auth", "sendPasswordResetEmail", "alert", body)(
    window,
    auth,
    async (...args) => { calls.sent.push(args); return send(); },
    (message) => calls.alerts.push(message),
  );
  const event = {
    preventDefault: () => { calls.prevented += 1; },
    target: { querySelector: (selector) => (selector === 'input[type="email"]' ? { value: "user@example.test" } : null) },
  };
  return { run: () => window.handleReset(event), window, auth, calls };
}

test("reset handler: success sends once with the shared auth, confirms, then goes to /login/", async () => {
  const h = loadResetHandler(async () => {});
  await h.run();
  assert.equal(h.calls.prevented, 1);
  assert.equal(h.calls.sent.length, 1);
  assert.equal(h.calls.sent[0][0], h.auth);
  assert.equal(h.calls.sent[0][1], "user@example.test");
  assert.deepEqual(h.calls.alerts, ["Password reset link sent. Please check your email."]);
  assert.equal(h.window.location.href, "/login/");
});

test("reset handler: failure shows the error, no confirmation, and stays on the page", async () => {
  const h = loadResetHandler(async () => { throw new Error("auth/failed"); });
  await h.run();
  assert.deepEqual(h.calls.alerts, ["auth/failed"]);
  assert.equal(h.window.location.href, "/forgot-password/");
});
