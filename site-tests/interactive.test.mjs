/** Interactive platform (Phases 2–3): static contracts, no DOM, no network.
 *  node --test site-tests/interactive.test.mjs */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PUBLIC = fileURLToPath(new URL("../public/", import.meta.url));
const read = (p) => readFileSync(path.join(PUBLIC, p), "utf8");
const pageExists = (href) => {
  const clean = href.split("#")[0].replace(/^\//, "");
  if (!clean) return true;
  const p = path.join(PUBLIC, clean);
  return existsSync(path.join(p, "index.html")) || existsSync(p.replace(/\/$/, "") + ".html") || (existsSync(p) && statSync(p).isFile());
};
const htmlFiles = (d) => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? htmlFiles(p) : p.endsWith(".html") ? [p] : []; });

const { default: DATA } = await import("../public/assets/js/interactive/data/signals-4-20ma.js");
const { MODULES } = await import("../public/assets/js/interactive/data/index.js");
const { validateTree, allPaths } = await import("../public/assets/js/interactive/components/fault-finder.js");
const { scaling, loopVoltage, BAND_TEXT } = await import("../public/assets/js/interactive/components/calculator.js");
const { validateCase } = await import("../public/assets/js/interactive/components/case-challenge.js");
const { validateAssessment } = await import("../public/assets/js/interactive/components/assessment.js");
const { search, tokens } = await import("../public/assets/js/interactive/components/search.js");
const { build, PUBLIC_PREFIXES } = await import("../scripts/build-search-index.mjs");
const { FAULTS } = await import("../public/assets/js/simulations/loop-model.js");

const items = Object.values(DATA);
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test("data: every item's key equals its id and its type is a known component", () => {
  const types = new Set(["fault-finder", "hotspots", "calculator", "case-challenge", "assessment", "next-step", "media", "sim-launch"]);
  for (const [key, item] of Object.entries(DATA)) {
    assert.equal(item.id, key);
    assert.ok(types.has(item.type), `${key}: ${item.type}`);
  }
});

test("fault finder: tree is valid, every node reachable, every branch ends in an outcome with checks", () => {
  const tree = DATA["tree-troubleshoot"];
  assert.deepEqual(validateTree(tree), []);
  const paths = allPaths(tree);
  const outcomes = new Set(paths.map((p) => p.at(-1)));
  const declared = Object.entries(tree.nodes).filter(([, n]) => n.outcome).map(([id]) => id);
  assert.deepEqual([...outcomes].sort(), declared.sort(), "every outcome is reachable");
  assert.ok(paths.length >= 15, `${paths.length} decision paths`);
  for (const p of paths) assert.ok(p.length <= 4, `path too long: ${p.join(" → ")}`);
});

test("fault finder: broken trees are rejected (missing node, dead option, unreachable node)", () => {
  assert.ok(validateTree({ start: "a", nodes: { a: { q: "?", options: [{ label: "x", next: "zz" }, { label: "y", next: "b" }] }, b: { outcome: true, title: "t", checks: ["c"] } } }).length);
  assert.ok(validateTree({ start: "a", nodes: { a: { outcome: true, title: "t", checks: ["c"] }, orphan: { outcome: true, title: "o", checks: ["c"] } } }).some((e) => e.includes("unreachable")));
});

test("fault finder: wiring outcomes carry the isolation warning; simulator links use real fault keys", () => {
  const tree = DATA["tree-troubleshoot"];
  for (const id of ["out-open", "out-noise", "out-input-path", "alarm-current"]) assert.match(tree.nodes[id].safety || "", /isolation/i, id);
  assert.match(tree.safety, /never measure resistance on an energized loop/i);
  for (const n of Object.values(tree.nodes)) {
    if (!n.sim) continue;
    const m = /^\/simulations\/4-20ma-loop\/#fault=([a-z]+)$/.exec(n.sim.href);
    assert.ok(m && m[1] in FAULTS, n.sim.href);
  }
});

test("content accuracy guards: NAMUR thresholds and no manufacturer fault codes in pilot data", () => {
  const text = JSON.stringify(DATA);
  assert.doesNotMatch(text, /\b(error|alarm|code)\s*#?\s*\d{3,}\b/i, "no vendor fault codes");
  assert.doesNotMatch(text, /Rosemount|Yokogawa|Emerson|Endress|Siemens|ABB|Honeywell|KROHNE/i, "pilot stays vendor-neutral");
  assert.match(text, /3\.6 mA or less/); assert.match(text, /21 mA or more/);
});

test("scaling calculator: matches the page's worked examples in every direction", () => {
  close(scaling({ lrv: 0, urv: 100, from: "ma", value: 12 }).pv, 50);
  close(scaling({ lrv: -50, urv: 50, from: "ma", value: 12 }).pv, 0);
  close(scaling({ lrv: 0, urv: 200, from: "pv", value: 100 }).ma, 12);
  close(scaling({ lrv: 0, urv: 100, from: "pct", value: 25 }).ma, 8);
  close(scaling({ lrv: 0, urv: 100, from: "ma", value: 8 }).pct, 25);
  assert.equal(scaling({ lrv: 0, urv: 100, from: "ma", value: 3.5 }).band, "fault-low");
  assert.equal(scaling({ lrv: 0, urv: 100, from: "ma", value: 3.7 }).band, "under");
  assert.equal(scaling({ lrv: 0, urv: 100, from: "ma", value: 3.9 }).band, "saturation");
  assert.equal(scaling({ lrv: 0, urv: 100, from: "ma", value: 12 }).band, "normal");
  assert.equal(scaling({ lrv: 0, urv: 100, from: "ma", value: 20.7 }).band, "over");
  assert.equal(scaling({ lrv: 0, urv: 100, from: "ma", value: 22 }).band, "fault-high");
  for (const b of ["normal", "saturation", "under", "over", "fault-low", "fault-high"]) assert.ok(BAND_TEXT[b]);
  assert.throws(() => scaling({ lrv: 10, urv: 0, from: "ma", value: 12 }), RangeError);
  assert.throws(() => scaling({ lrv: 0, urv: 10, from: "ma", value: NaN }), RangeError);
});

test("loop voltage calculator: page example and limits", () => {
  const r = loopVoltage({ supply: 24, receiverOhm: 250, lengthM: 500, ohmPerKm: 18.1, otherDropV: 0, minTxV: 10.5, currentMa: 22 });
  close(r.cableOhm, 18.1, 1e-9); close(r.atTx, 24 - 0.022 * 268.1, 1e-9); assert.ok(r.ok);
  close(r.maxOhm, (24 - 10.5) / 0.022, 1e-9);
  const weak = loopVoltage({ supply: 18, receiverOhm: 250, lengthM: 1500, ohmPerKm: 18.1, otherDropV: 2.5, minTxV: 12, currentMa: 22 });
  assert.equal(weak.ok, false);
  assert.throws(() => loopVoltage({ supply: 24, receiverOhm: -1, lengthM: 0, ohmPerKm: 0, otherDropV: 0, minTxV: 10, currentMa: 20 }), RangeError);
  assert.throws(() => loopVoltage({ supply: 24, receiverOhm: 250, lengthM: 0, ohmPerKm: 0, otherDropV: 0, minTxV: 10, currentMa: 0 }), RangeError);
});

test("case challenge and assessments are well-formed (one right answer, feedback everywhere)", () => {
  for (const it of items.filter((i) => i.type === "case-challenge")) assert.deepEqual(validateCase(it), [], it.id);
  for (const it of items.filter((i) => i.type === "assessment")) assert.deepEqual(validateAssessment(it), [], it.id);
  assert.ok(validateCase({ steps: [{ options: [{ label: "a", correct: true, feedback: "f" }, { label: "b", correct: true, feedback: "f" }] }], outcome: { rootCause: "x" } }).length);
});

test("assessment arithmetic is correct", () => {
  const q = DATA["quiz-fundamentals"].questions;
  close(scaling({ lrv: 0, urv: 100, from: "pv", value: 50 }).ma, Number(q[0].options[q[0].answer].replace(" mA", "")));
  close(scaling({ lrv: 0, urv: 100, from: "ma", value: 8 }).pv, Number(q[2].options[q[2].answer].replace(" bar", "")));
});

test("every link in interactive data points at an existing page", () => {
  const hrefs = JSON.stringify(DATA).match(/"(?:href|ref)":"([^"]+)"/g) || [];
  const svgFree = [];
  for (const it of items) {
    const walk = (v) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { if (k === "href" && typeof x === "string") svgFree.push(x); else walk(x); } };
    walk(it);
  }
  assert.ok(svgFree.length > 30 && hrefs.length > 0);
  for (const href of svgFree) assert.ok(pageExists(href), href);
});

test("hotspot diagram: safe static SVG, spots inside the viewBox", () => {
  const d = DATA["loop-diagram"];
  assert.doesNotMatch(d.svg, /<script|\son[a-z]+=|javascript:|foreignObject/i);
  const [, , w, hgt] = d.viewBox.split(" ").map(Number);
  for (const s of d.spots) { assert.ok(s.x >= 0 && s.x <= w && s.y >= 0 && s.y <= hgt, s.id); assert.ok(s.faults.length >= 2, s.id); }
});

test("pages: every [data-im] reference resolves to an item of the matching type; pilot pages load the stylesheet", () => {
  const TYPE = { "fault-finder": "fault-finder", hotspots: "hotspots", calculator: "calculator", "case-challenge": "case-challenge", assessment: "assessment", "next-step": "next-step", media: "media", "sim-launch": "sim-launch" };
  let count = 0;
  for (const file of htmlFiles(PUBLIC)) {
    const html = readFileSync(file, "utf8");
    for (const m of html.matchAll(/data-im="([a-z-]+)"(?:\s+data-im-data="([^"]+)")?/g)) {
      count++;
      const [, comp, ref] = m;
      if (comp === "search") { assert.ok(!ref); continue; }
      const [mod, id] = ref.split("#");
      assert.ok(MODULES[mod], `${file}: module ${mod}`);
      assert.ok(DATA[id], `${file}: item ${id}`);
      assert.equal(DATA[id].type, TYPE[comp], `${file}: ${comp} ← ${id}`);
    }
    if (/data-im="/.test(html) || /class="im-quick"/.test(html)) assert.match(html, /interactive\.css/, path.relative(PUBLIC, file));
  }
  assert.ok(count >= 20, `${count} mounts`);
});

test("pilot pages keep their original technical content (progressive enhancement, still indexable)", () => {
  const ts = read("knowledge/field/signals/4-20ma/troubleshooting.html");
  for (const s of ["Problem 1 – No Signal (0 mA)", "Problem 5 – Reading Correct Locally but Wrong in DCS", "Golden Rule Before Troubleshooting", "Final Field Rule"]) assert.ok(ts.includes(s), s);
  const cs = read("knowledge/field/signals/4-20ma/case-study.html");
  for (const s of ["Impulse line found completely plugged", "Prevention Checklist", "Lesson Learned"]) assert.ok(cs.includes(s), s);
  const sc = read("knowledge/field/signals/4-20ma/scaling-calculation.html");
  for (const s of ["Worked Example 1", "Worked Example 2", "Quick Percentage Method"]) assert.ok(sc.includes(s), s);
});

test("includes.js mounts the loader only on pages that use components", () => {
  const inc = read("assets/js/includes.js");
  assert.match(inc, /document\.querySelector\("\[data-im\]"\)/);
  assert.match(inc, /\/assets\/js\/interactive\/mount\.js/);
  assert.match(inc, /ORIGINAL PROJECT STANDARD \(DO NOT CHANGE ORDER\)[\s\S]*siteHeader[\s\S]*siteFooter/);
});

test("components never touch Firebase or storage, and render data without innerHTML", () => {
  const dir = path.join(PUBLIC, "assets/js/interactive");
  const files = readdirSync(path.join(dir, "components")).map((f) => path.join(dir, "components", f)).concat([path.join(dir, "mount.js"), path.join(dir, "track.js")]);
  for (const f of files) {
    const src = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    assert.doesNotMatch(src, /firebase|firestore|localStorage|sessionStorage|document\.cookie/i, f);
    const inner = src.match(/innerHTML\s*=/g) || [];
    if (f.endsWith("hotspots.js")) assert.equal(inner.length, 1, "only the trusted, checked SVG"); else assert.equal(inner.length, 0, f);
  }
});

test("simulator accepts only known #fault= presets", () => {
  const src = read("assets/js/simulations/loop-page.js");
  assert.match(src, /\/\^#fault=\(\[a-z\]\+\)\$\//);
  assert.match(src, /hasOwnProperty\.call\(FAULTS, m\[1\]\)/);
});

test("search index: fresh, public paths only, and it finds the pilot pages", () => {
  const committed = readFileSync(path.join(PUBLIC, "assets/search-index.json"), "utf8");
  assert.equal(committed, JSON.stringify(build()) + "\n", "run node scripts/build-search-index.mjs");
  const raw = JSON.parse(committed);
  for (const d of raw.docs) {
    assert.ok(PUBLIC_PREFIXES.some((p) => d.path.startsWith("/" + p)), d.path);
    assert.doesNotMatch(d.path, /profile|admin|login|register|chat|inbox|message|dashboard|feed|community/);
  }
  const idx = { docs: raw.docs.map((d) => ({ ...d, t: tokens(d.title).join(" "), hd: tokens(d.headings).join(" "), d: tokens(`${d.description} ${d.section}`).join(" "), b: tokens(d.text).join(" ") })) };
  assert.equal(search(idx, "loop resistance")[0].path, "/knowledge/field/signals/4-20ma/loop-resistance/");
  assert.equal(search(idx, "4-20 mA scaling")[0].path, "/knowledge/field/signals/4-20ma/scaling-calculation/");
  assert.equal(search(idx, "zzzz-nothing").length, 0);
});
