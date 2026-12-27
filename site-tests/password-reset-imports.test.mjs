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

test("password reset returns the user to the real login page", () => {
  const src = read("forgot-password.html");
  assert.match(src, /sendPasswordResetEmail\(auth, email\)/);
  assert.match(src, /window\.location\.href = "\/login\/"/);
  assert.doesNotMatch(src, /["']login\.html["']/);
});
