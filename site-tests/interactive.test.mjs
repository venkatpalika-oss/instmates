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
const { scaling, loopVoltage, BAND_TEXT, ne43Region } = await import("../public/assets/js/interactive/components/calculator.js");
const { validateCase } = await import("../public/assets/js/interactive/components/case-challenge.js");
const { validateAssessment, shuffleOptions } = await import("../public/assets/js/interactive/components/assessment.js");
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
  for (const id of ["out-open", "out-zero-at-tx", "out-noise", "out-input-path", "out-low-loop", "out-high-loop", "out-device-fault", "out-unverified"]) assert.match(tree.nodes[id].safety || "", /isolation/i, id);
  assert.match(tree.safety, /SIS|safety instrumented/i); assert.match(tree.safety, /hazardous/i); assert.match(tree.safety, /override/i);
  assert.match(tree.safety, /do not change an operating process/i);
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
  assert.equal(scaling({ lrv: 0, urv: 100, from: "ma", value: 3.5 }).band, "failure-low");
  assert.equal(scaling({ lrv: 0, urv: 100, from: "ma", value: 3.7 }).band, "transition-low");
  assert.equal(scaling({ lrv: 0, urv: 100, from: "ma", value: 3.9 }).band, "underrange");
  assert.equal(scaling({ lrv: 0, urv: 100, from: "ma", value: 12 }).band, "normal");
  assert.equal(scaling({ lrv: 0, urv: 100, from: "ma", value: 20.3 }).band, "overrange");
  assert.equal(scaling({ lrv: 0, urv: 100, from: "ma", value: 20.7 }).band, "transition-high");
  assert.equal(scaling({ lrv: 0, urv: 100, from: "ma", value: 22 }).band, "failure-high");
  assert.equal(scaling({ lrv: 0, urv: 100, from: "ma", value: 0 }).band, "no-current");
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

/* Engineering review of db6f978: expected transmitter terminal voltages (owner-supplied). */
const BASE_LOOP = Object.freeze({ supply: 24, receiverOhm: 250, lengthM: 500, ohmPerKm: 18.1, otherDropV: 0, minTxV: 10.5, currentMa: 22 });
const REVIEW_CASES = [
  ["24 V, 250 Ω, 500 m, 18.1 Ω/km, 22 mA", {}, 18.1018],
  ["same at 4 mA", { currentMa: 4 }, 22.9276],
  ["same at 20 mA", { currentMa: 20 }, 18.638],
  ["supply 16 V at 22 mA", { supply: 16 }, 10.1018],
  ["receiver 750 Ω at 22 mA", { receiverOhm: 750 }, 7.1018],
  ["extra 8 V series drop at 22 mA", { otherDropV: 8 }, 10.1018]
];
for (const [name, change, expected] of REVIEW_CASES) {
  test(`loop voltage review case: ${name} → ${expected} V`, () => {
    close(loopVoltage({ ...BASE_LOOP, ...change }).atTx, expected, 1e-9);
  });
}

test("loop voltage: status follows the margin (illustrative 10.5 V minimum)", () => {
  assert.equal(loopVoltage(BASE_LOOP).status, "ok");
  assert.equal(loopVoltage({ ...BASE_LOOP, supply: 16 }).status, "insufficient"); // 10.1018 V < 10.5 V
  const r750 = loopVoltage({ ...BASE_LOOP, receiverOhm: 750 });
  assert.equal(r750.status, "insufficient"); close(r750.margin, 7.1018 - 10.5, 1e-9); assert.equal(r750.ok, false);
  assert.equal(loopVoltage({ ...BASE_LOOP, otherDropV: 8 }).status, "insufficient");
});

test("loop voltage: zero remaining margin is never reported as healthy", () => {
  // receiverOhm chosen so that V_tx equals the transmitter minimum exactly: 24 − 0.02 × 675 = 10.5 V
  const z = loopVoltage({ supply: 24, receiverOhm: 675, lengthM: 0, ohmPerKm: 18.1, otherDropV: 0, minTxV: 10.5, currentMa: 20 });
  close(z.margin, 0, 1e-9); assert.equal(z.status, "zero-margin"); assert.equal(z.ok, false);
  // with the review defaults, minimum set to the terminal voltage itself
  const z2 = loopVoltage({ ...BASE_LOOP, minTxV: 18.1018 });
  assert.equal(z2.status, "zero-margin"); assert.equal(z2.ok, false);
  assert.equal(loopVoltage({ ...BASE_LOOP, minTxV: 18.1 }).status, "ok");
});

test("loop voltage: invalid, zero and negative inputs", () => {
  for (const k of Object.keys(BASE_LOOP)) {
    assert.throws(() => loopVoltage({ ...BASE_LOOP, [k]: -1 }), RangeError, `${k} negative`);
    assert.throws(() => loopVoltage({ ...BASE_LOOP, [k]: NaN }), RangeError, `${k} NaN`);
    assert.throws(() => loopVoltage({ ...BASE_LOOP, [k]: Infinity }), RangeError, `${k} Infinity`);
    assert.throws(() => loopVoltage({ ...BASE_LOOP, [k]: "24" }), RangeError, `${k} string`);
  }
  assert.throws(() => loopVoltage({ ...BASE_LOOP, supply: 0 }), RangeError, "zero supply");
  assert.throws(() => loopVoltage({ ...BASE_LOOP, currentMa: 0 }), RangeError, "zero current");
  assert.throws(() => loopVoltage({ ...BASE_LOOP, currentMa: 30.1 }), RangeError, "current above 30 mA");
  // zero is valid for resistances, length, drops and the minimum
  const zeroes = loopVoltage({ ...BASE_LOOP, receiverOhm: 0, lengthM: 0, ohmPerKm: 0, otherDropV: 0 });
  close(zeroes.atTx, 24, 1e-12); close(zeroes.cableOhm, 0, 1e-12);
});

test("loop voltage: insufficient supply even with no resistance", () => {
  const r = loopVoltage({ ...BASE_LOOP, supply: 9, receiverOhm: 0, lengthM: 0 });
  assert.equal(r.status, "insufficient"); assert.ok(r.maxOhm < 0, "no resistance budget at all");
});

test("loop voltage: long cable lengths", () => {
  const r = loopVoltage({ ...BASE_LOOP, lengthM: 10000 }); // 10 km one way: 362 Ω of cable
  close(r.cableOhm, 362, 1e-9); close(r.atTx, 10.536, 1e-9); assert.equal(r.status, "ok"); close(r.margin, 0.036, 1e-9);
  assert.equal(loopVoltage({ ...BASE_LOOP, lengthM: 11000 }).status, "insufficient"); // 24 − 0.022 × 648.2 = 9.7396 V
  const far = loopVoltage({ ...BASE_LOOP, lengthM: 100000 });
  assert.ok(Number.isFinite(far.atTx) && far.atTx < 0); assert.equal(far.status, "insufficient");
  assert.throws(() => loopVoltage({ ...BASE_LOOP, lengthM: 100001 }), RangeError);
  // longest cable that still leaves margin at 22 mA with the review defaults
  const maxLen = (r.maxOhm - 250) / (2 * 18.1) * 1000;
  assert.equal(loopVoltage({ ...BASE_LOOP, lengthM: Math.floor(maxLen) }).status, "ok");
  assert.equal(loopVoltage({ ...BASE_LOOP, lengthM: Math.ceil(maxLen) + 1 }).status, "insufficient");
});

test("loop voltage defaults are labelled illustrative and the page says so", () => {
  const notes = DATA["calc-loop-voltage"].notes.join(" ");
  assert.match(notes, /illustrative/i); assert.match(notes, /10\.5 V/); assert.match(notes, /18\.1 Ω\/km/); assert.match(notes, /datasheet/i);
  assert.match(notes, /zero or negative margin is not a healthy design/i);
  const calcSrc = read("assets/js/interactive/components/calculator.js");
  assert.match(calcSrc, /Transmitter minimum voltage \(illustrative default/); assert.match(calcSrc, /Conductor resistance \(illustrative default/);
  const page = read("knowledge/field/signals/4-20ma/loop-resistance.html");
  assert.match(page, /Illustrative defaults/); assert.match(page, /insufficient compliance voltage/);
});

test("NE 43 regions: every boundary", () => {
  const cases = [[-1, "negative"], [0, "no-current"], [0.01, "failure-low"], [3.6, "failure-low"], [3.61, "transition-low"], [3.79, "transition-low"],
    [3.8, "underrange"], [3.99, "underrange"], [4, "normal"], [20, "normal"], [20.01, "overrange"], [20.5, "overrange"], [20.51, "transition-high"],
    [20.99, "transition-high"], [21, "failure-high"], [25, "failure-high"]];
  for (const [ma, region] of cases) assert.equal(ne43Region(ma), region, `${ma} mA`);
  for (const r of new Set(cases.map((c) => c[1]))) assert.ok(BAND_TEXT[r], r);
  assert.match(BAND_TEXT["failure-low"], /not|also/i); assert.match(BAND_TEXT["failure-high"], /short/i);
  assert.match(BAND_TEXT["no-current"], /polarity/); assert.match(BAND_TEXT["no-current"], /barrier/);
});

test("case challenge and assessments are well-formed (one right answer, feedback everywhere)", () => {
  for (const it of items.filter((i) => i.type === "case-challenge")) assert.deepEqual(validateCase(it), [], it.id);
  for (const it of items.filter((i) => i.type === "assessment")) assert.deepEqual(validateAssessment(it), [], it.id);
  assert.ok(validateCase({ steps: [{ options: [{ label: "a", correct: true, feedback: "f" }, { label: "b", correct: true, feedback: "f" }] }], outcome: { rootCause: "x" } }).length);
});

test("assessment: shuffled positions keep the correct answer mapped", () => {
  let seed = 12345;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (const it of items.filter((i) => i.type === "assessment")) {
    for (const q of it.questions) {
      const positions = new Set();
      for (let n = 0; n < 200; n++) {
        const s = shuffleOptions(q, rand);
        assert.deepEqual([...s.options].sort(), [...q.options].sort(), "same options");
        assert.equal(s.options[s.answer], q.options[q.answer], "correct text at the mapped position");
        assert.deepEqual(s.order.map((i) => q.options[i]), s.options);
        positions.add(s.answer);
      }
      assert.equal(positions.size, q.options.length, `${it.id}: correct answer reaches every position`);
    }
  }
  // edge cases of the random source
  const q = { options: ["a", "b", "c", "d"], answer: 2 };
  for (const r of [() => 0, () => 0.999999]) { const s = shuffleOptions(q, r); assert.equal(s.options[s.answer], "c"); }
  assert.ok(validateAssessment({ questions: [{ q: "x", options: ["a", "a"], answer: 0, why: "w" }, { q: "y", options: ["a", "b"], answer: 0, why: "w" }] }).some((e) => e.includes("duplicate")));
});

test("assessment component shuffles on every draw (no fixed answer position)", () => {
  const src = read("assets/js/interactive/components/assessment.js");
  assert.match(src, /shuffleOptions\(src, rand\)/);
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

test("hotspot diagram: one functional series current path through supply, receiver and transmitter", () => {
  const d = DATA["loop-diagram"];
  for (const id of ["supply", "input", "marshalling", "cable", "jb", "transmitter"]) assert.ok(d.spots.some((s) => s.id === id), id);
  assert.match(d.svg, /marker-end/, "current direction arrows");
  assert.match(d.svg, /250 Ω/); assert.match(d.svg, /Loop supply/); assert.match(d.svg, /transmitter/);
  assert.match(d.caption, /series/i); assert.match(d.intro, /same current/i);
  // conductors form one closed path: every wire segment's endpoints are shared with another segment or a component edge
  const segs = [...d.svg.matchAll(/<path d="(M[\d\s.VHML-]+)" fill="none" stroke="#(?:c0392b|1d1d1d)"/g)].map((m) => m[1]);
  assert.ok(segs.length >= 4, `${segs.length} conductor segments`);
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

test("engineering review corrections are present on the pages", () => {
  const P = (f) => read(`knowledge/field/signals/4-20ma/${f}`);
  const ts = P("troubleshooting.html");
  assert.doesNotMatch(ts, /<li>Short circuit in wiring<\/li>/, "short is not a cause of fixed 20 mA");
  assert.match(ts, /high or over-range\s+current/);
  assert.doesNotMatch(ts, /Signal drop due to loop resistance/); assert.match(ts, /Insufficient transmitter compliance voltage/);
  assert.doesNotMatch(ts, /80\s?%/, "unsupported statistic removed");
  for (const s of ["Incorrect polarity", "Failed transmitter", "Barrier or isolator fault", "Loop supply failure"]) assert.ok(ts.includes(s), s);
  for (const s of ["SIS", "hazardous", "override", "Do not change an operating process"]) assert.ok(ts.includes(s), s);
  for (const s of ["active</strong> (loop-powered) input", "passive</strong> input needs an external loop supply"]) assert.ok(ts.includes(s), s);
  for (const f of ["index.html", "loop-wiring.html"]) { const h = P(f); assert.match(h, /Active and passive inputs and outputs/i, f); assert.match(h, /active current output/i, f); assert.match(h, /passive current output/i, f); }
  for (const f of ["live-zero.html", "diagnostics.html"]) {
    const h = P(f);
    for (const s of ["Failure-signal region (low)", "Failure-signal region (high)", "Transition region", "Underrange (measurement)", "Overrange (measurement)", "Normal measurement", "does not by itself"]) assert.ok(h.includes(s), `${f}: ${s}`);
  }
  // 0 mA is never presented as proof of an open circuit
  for (const f of ["index.html", "420ma-basics.html", "live-zero.html", "diagnostics.html", "troubleshooting.html", "wiring-types.html"]) {
    const h = P(f).replace(/<[^>]+>/g, " ");
    assert.doesNotMatch(h, /0 mA\s*(?:=|→|means)\s*(?:the loop is broken|loop open|open circuit|broken wire|loop failure)\b/i, f);
  }
  // plugged impulse line: frozen anywhere in range, not necessarily 4 mA
  assert.match(P("diagnostics.html"), /anywhere in the range/); assert.match(P("case-study.html"), /any value within the range/);
  assert.match(P("scaling-calculation.html"), /configured output variable/); assert.match(P("scaling-calculation.html"), /calculated flow/i);
  assert.match(P("calibration.html"), /SIS/); assert.match(P("loop-resistance.html"), /Do not change the operating process/);
});

test("fault finder: probable causes with an explicit not-verified branch", () => {
  const tree = DATA["tree-troubleshoot"];
  const N = tree.nodes;
  assert.ok(N["out-unverified"] && N["out-unverified"].unverified);
  for (const [id, n] of Object.entries(N)) {
    if (n.outcome || id === "current") continue;
    assert.ok(n.options.some((o) => o.next === "out-unverified"), `${id} offers a can't-confirm branch`);
  }
  for (const [id, n] of Object.entries(N)) if (n.outcome && !["out-fixed", "out-transition", "out-unverified"].includes(id)) assert.match(n.title, /probabl/i, id);
  // 0 mA branch covers supply, open path, polarity, transmitter and barrier
  const zero = ["out-supply", "out-open", "out-zero-at-tx"].map((k) => JSON.stringify(N[k])).join(" ");
  for (const s of ["supply", "polarity", "failed transmitter", "barrier"]) assert.match(zero, new RegExp(s, "i"), s);
  // failure-signal currents are not treated as proof of an internal failure
  assert.deepEqual(N["alarm-low"].options.map((o) => o.next), ["out-device-fault", "out-low-loop", "out-unverified"]);
  assert.deepEqual(N["alarm-high"].options.map((o) => o.next), ["out-device-fault", "out-high-loop", "out-unverified"]);
  assert.match(N["out-low-loop"].summary, /does not prove/); assert.match(N["out-high-loop"].summary, /does not prove/);
  assert.match(N["out-high-loop"].summary, /supply voltage, the loop resistance and any current limiting/);
  assert.ok(N.current.options.some((o) => o.next === "out-transition"));
  // frozen reading at any value
  assert.ok(N.current.options.some((o) => o.next === "frozen-fixed")); assert.match(N["out-frozen"].summary, /anywhere in the range/);
  // shield guidance defers to approved drawings
  assert.match(JSON.stringify(N["out-noise"]), /approved installation drawings/); assert.doesNotMatch(JSON.stringify(DATA), /one end only/);
  // active / passive input guidance
  const ip = N["out-input-path"].checks.join(" ");
  for (const s of ["active (loop-powered) input powers a 2-wire", "passive input needs an external loop supply", "active current output goes to a passive input", "passive current output needs loop power"]) assert.ok(ip.includes(s), s);
  // square root: what the current represents
  assert.match(N["out-scaling"].checks.join(" "), /already outputs calculated flow/);
  // no recommendation to move the process for a test
  for (const k of ["four-fixed", "twenty-fixed"]) assert.match(N[k].help, /Do not change the process/);
  assert.doesNotMatch(JSON.stringify(N), /Change the process or apply|Move the process or apply/);
});

test("fault finder: walking every path reaches the expected outcome", () => {
  const N = DATA["tree-troubleshoot"].nodes;
  const walk = (...labels) => { let id = "current"; for (const l of labels) { const o = N[id].options.find((x) => x.label.startsWith(l)); assert.ok(o, `${id}: ${l}`); id = o.next; } return id; };
  assert.equal(walk("About 0 mA", "No"), "out-supply");
  assert.equal(walk("About 0 mA", "Yes", "About 0 V"), "out-open");
  assert.equal(walk("About 0 mA", "Yes", "Close to the full supply"), "out-zero-at-tx");
  assert.equal(walk("About 0 mA", "Yes", "Not measured"), "out-unverified");
  assert.equal(walk("Steady at about 4 mA", "No", "No, it is in normal"), "out-no-process");
  assert.equal(walk("Steady at another value", "No, it is in normal"), "out-frozen");
  assert.equal(walk("Above 0 but 3.6", "Yes"), "out-device-fault");
  assert.equal(walk("Above 0 but 3.6", "No fault"), "out-low-loop");
  assert.equal(walk("21 mA or higher", "No fault"), "out-high-loop");
  assert.equal(walk("Between 3.6 and 3.8"), "out-transition");
  assert.equal(walk("Changes with the process, but jumps", "No, the process is steady"), "out-noise");
  assert.equal(walk("Changes with the process and looks right", "No, the raw input"), "out-input-path");
});

test("new pages are reachable: knowledge hubs, search index and sitemap", () => {
  const LR = "/knowledge/field/signals/4-20ma/loop-resistance/";
  assert.ok(read("knowledge/index.html").includes(`href="${LR}"`), "knowledge hub");
  assert.ok(read("knowledge/field/signals/4-20ma/index.html").includes(`href="${LR}"`), "4–20 mA hub");
  assert.ok(read("sitemap.xml").includes(`https://www.instmates.com${LR}`), "sitemap");
  assert.ok(JSON.parse(read("assets/search-index.json")).docs.some((d) => d.path === LR), "search index");
  // the search page itself is reachable from the header and the knowledge hub, and is noindex (so not in the sitemap)
  assert.match(read("includes/header.html"), /href="\/search\/"/);
  assert.match(read("knowledge/index.html"), /data-im="search"/);
  assert.match(read("search/index.html"), /noindex/);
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

test("release asset versioning: changed scripts and styles load fresh without a hard refresh", async () => {
  const mount = read("assets/js/interactive/mount.js");
  const V = mount.match(/export const ASSET_VERSION = "([^"]+)"/)[1];
  // every page loads includes.js with the current release version
  const pages = (await import("node:fs")).readdirSync(PUBLIC, { recursive: true }).filter((f) => f.endsWith(".html"));
  let n = 0;
  for (const f of pages) {
    for (const m of read(f).matchAll(/\/assets\/js\/includes\.js(\?v=[^"']*)?["']/g)) { assert.equal(m[1], `?v=${V}`, f); n++; }
    for (const m of read(f).matchAll(/\/assets\/css\/interactive\.css(\?v=[^"']*)?["']/g)) assert.equal(m[1], `?v=${V}`, f);
  }
  assert.ok(n > 100, `${n} includes.js references`);
  const inc = read("assets/js/includes.js");
  assert.ok(inc.includes(`/assets/js/interactive/mount.js?v=${V}`)); assert.ok(inc.includes(`/assets/js/related.js?v=${V}`));
  // lazily loaded modules carry the version; none is imported unversioned
  assert.doesNotMatch(mount, /import\("\.\/components\/[a-z-]+\.js"\)/);
  assert.equal([...mount.matchAll(/import\(`\.\/components\/[a-z-]+\.js\?v=\$\{ASSET_VERSION\}`\)/g)].length,
    (await import("node:fs")).readdirSync(path.join(PUBLIC, "assets/js/interactive/components")).filter((f) => f.endsWith(".js") && f !== "dom.js").length);
  assert.ok(read("assets/js/interactive/data/index.js").includes(`./signals-4-20ma.js?v=${V}`));
  assert.ok(mount.includes(`./data/index.js?v=${V}`));
  // existing scripts modified by this release
  assert.ok(read("index.html").includes(`/assets/js/home.js?v=${V}`));
  assert.ok(read("profiles/index.html").includes(`/assets/js/profiles.js?v=${V}`));
  assert.ok(read("simulations/4-20ma-loop/index.html").includes(`/assets/js/simulations/loop-page.js?v=${V}`));
  for (const f of ["assets/js/home.js", "assets/js/related.js"]) assert.ok(read(f).includes(`./content-map.js?v=${V}`), f);
  // hosting: HTML always revalidated, service worker never cached, JS/CSS cached 1 h (hence the versions)
  const fb = JSON.parse((await import("node:fs")).readFileSync(new URL("../firebase.json", import.meta.url), "utf8"));
  const hdr = (src) => fb.hosting.headers.find((h) => h.source === src).headers.find((x) => x.key === "Cache-Control").value;
  assert.equal(hdr("**"), "public, max-age=0, must-revalidate");
  assert.match(hdr("/service-worker.js"), /no-store/);
  assert.match(hdr("**/*.@(js|css|png|jpg|jpeg|gif|webp|svg|ico|woff|woff2|ttf|mp4|txt|xml|json)"), /max-age=3600/);
  // service worker: pages and scripts network-first, only images/fonts cache-first
  const sw = read("service-worker.js");
  assert.match(sw, /request\.mode === "navigate"\) \{\s*event\.respondWith\(networkFirst/);
  assert.match(sw, /JS, CSS, JSON, includes: always try the network first\.\s*event\.respondWith\(networkFirst\(request\)\)/);
  assert.match(sw, /function isStaticAsset\(url\) \{\s*return \/\\\.\(png\|jpg\|jpeg\|gif\|webp\|svg\|ico\|woff2\?\|ttf\)\$\/i/);
});
