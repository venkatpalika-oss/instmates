// AC1A Academy contract tests: static routes, registry agreement, honest status,
// no backend or third-party loading, navigation, canonicals and sitemap eligibility.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SCHOOLS, COURSES, LABS, ROUTES, BEYOND_THE_SENSOR_EPISODES, INVENTORY } from "../public/academy/catalog.js";

const PUBLIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
const ORIGIN = "https://www.instmates.com";
const read = (rel) => readFileSync(path.join(PUBLIC_DIR, rel), "utf8");
const fileFor = (route) => path.join(PUBLIC_DIR, route.replace(/^\//, ""), "index.html");
const page = (route) => readFileSync(fileFor(route), "utf8");
const hrefs = (html) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
const visible = (html) => html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");

function resolveUrl(url) {
  const clean = url.split("#")[0].split("?")[0];
  if (!clean) return "anchor";
  const rel = clean.replace(/^\//, "");
  const candidates = clean.endsWith("/")
    ? [path.join(PUBLIC_DIR, rel, "index.html"), path.join(PUBLIC_DIR, rel.replace(/\/$/, "") + ".html")]
    : [path.join(PUBLIC_DIR, rel + ".html"), path.join(PUBLIC_DIR, rel, "index.html"), path.join(PUBLIC_DIR, rel)];
  return candidates.find((f) => existsSync(f)) || null;
}

function academyHtmlFiles(dir = path.join(PUBLIC_DIR, "academy")) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? academyHtmlFiles(full) : name.endsWith(".html") ? [full] : [];
  });
}

const EXPECTED_EPISODES = [
  "Power Supply", "Grounding, Earthing and Shielding", "Electrical Signals", "Analog and Digital Electronics",
  "Sensors and Transducers", "Temperature Measurement and Control", "Electrical Noise and EMI",
  "Relays, Solenoids and Interlocks", "Motors, Pumps and Actuators", "Electrical Protection and Hazardous Areas",
  "Industrial Communication Protocols", "Systematic Troubleshooting",
];

test("registry: four schools, owner's twelve Beyond the Sensor titles in order, provisional video IDs", () => {
  assert.deepEqual(SCHOOLS.map((s) => s.id), ["instrumentation", "process-analyzers", "industrial-applications", "virtual-laboratory"]);
  assert.deepEqual(BEYOND_THE_SENSOR_EPISODES.map((e) => e.title), EXPECTED_EPISODES);
  assert.deepEqual(BEYOND_THE_SENSOR_EPISODES.map((e) => e.number), EXPECTED_EPISODES.map((_, i) => i + 1));
  assert.deepEqual(BEYOND_THE_SENSOR_EPISODES.filter((e) => e.videoId).map((e) => e.videoId), ["2MxXlfqoKdI", "luEMf5tgsb4", "7-CMqQd9gv0", "rP3zyVFr2aw"]);
  assert.ok(BEYOND_THE_SENSOR_EPISODES.every((e) => e.lesson === null), "AC1A publishes no lesson pages");
  const bts = COURSES.find((c) => c.id === "beyond-the-sensor");
  assert.equal(bts.school, "instrumentation");
  assert.deepEqual(bts.crossListed, ["process-analyzers"]);
});

test("routes: every registry route exists as a folder index.html and no other Academy HTML exists", () => {
  for (const r of ROUTES) {
    assert.match(r.path, /^\/academy\/(.+\/)?$/, `${r.path} must be a trailing-slash folder route`);
    assert.ok(existsSync(fileFor(r.path)), `missing ${r.path}`);
  }
  const built = academyHtmlFiles().map((f) => "/" + path.relative(PUBLIC_DIR, f).replace(/index\.html$/, "")).sort();
  assert.deepEqual(built, ROUTES.map((r) => r.path).sort(), "unexpected Academy HTML page");
  for (const c of COURSES) assert.ok(ROUTES.some((r) => r.path === c.href), `course ${c.id} has one canonical route`);
});

for (const r of ROUTES) {
  test(`page ${r.path}: public, static, canonical and free of backend or third-party loading`, () => {
    const html = page(r.path);
    assert.match(html, /<html lang="en">/);
    assert.match(html, /<body class="academy-page"[^>]*data-public-learning="true"/, "Firebase Auth must not load");
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, "exactly one h1");
    assert.ok(html.includes(`<link rel="canonical" href="${ORIGIN}${r.path}">`), "absolute trailing-slash canonical equals the route");
    assert.match(html, /<title>[^<]{10,80}<\/title>/);
    assert.match(html, /<meta name="description" content="[^"]{50,170}">/);
    assert.match(html, /<a class="ac-skip" href="#main">/);
    assert.match(html, /<main id="main"/);
    assert.match(html, /<nav class="ac-crumb" aria-label="Breadcrumb">/);
    // Only the shared include loader and JSON-LD may appear as scripts.
    const scripts = [...html.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1].trim());
    for (const s of scripts) assert.ok(s === 'src="/assets/js/includes.js"' || s === 'type="application/ld+json"', `unexpected script: ${s}`);
    assert.doesNotMatch(html, /firebase|gstatic|googleapis|googletagmanager|gtag\(|<iframe|youtube-nocookie|adsbygoogle/i);
    assert.doesNotMatch(html, /<img\b/i, "no imagery in AC1A");
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
    const robotsNoindex = /<meta name="robots" content="noindex, follow">/.test(html);
    assert.equal(robotsNoindex, !r.indexable, "only incomplete pages carry noindex");
    for (const h of hrefs(html).filter((x) => x.startsWith("/"))) assert.ok(resolveUrl(h), `dead internal link ${h}`);
    for (const h of hrefs(html).filter((x) => /^https?:/.test(x))) {
      assert.ok(/^https:\/\/(www\.instmates\.com|www\.youtube\.com\/watch\?v=[\w-]{11}$|analyzershub\.com\/$)/.test(h), `unexpected external link ${h}`);
    }
    for (const m of html.matchAll(/<a [^>]*target="_blank"[^>]*>[\s\S]*?<\/a>/g)) {
      assert.match(m[0], /rel="noopener noreferrer"/);
      assert.match(m[0], /opens in a new tab/);
    }
  });
}

test("no lesson links: nothing below a course route is linked until a lesson is published", () => {
  for (const r of ROUTES) {
    for (const h of hrefs(page(r.path))) {
      for (const c of COURSES) {
        if (h.startsWith(c.href) && h !== c.href) assert.fail(`${r.path} links an unpublished lesson ${h}`);
      }
    }
  }
});

test("Beyond the Sensor overview lists all twelve episodes in order, links only published videos", () => {
  const html = page("/academy/courses/beyond-the-sensor/");
  const items = [...html.matchAll(/<li class="ac-episode[^"]*" data-episode="(\d+)">([\s\S]*?)<\/li>/g)];
  assert.equal(items.length, 12);
  items.forEach((m, i) => {
    const ep = BEYOND_THE_SENSOR_EPISODES[i];
    assert.equal(Number(m[1]), ep.number);
    assert.ok(new RegExp(`class="ac-episode-title">(<span class="sr-only">Episode ${ep.number}: </span>)?${ep.title}<`).test(m[2]), `episode ${ep.number} title`);
    const links = hrefs(m[2]);
    if (ep.videoId) {
      assert.deepEqual(links, [`https://www.youtube.com/watch?v=${ep.videoId}`]);
      assert.match(m[2], /Video published/);
      assert.match(m[2], /Academy lesson in preparation/);
      assert.match(m[2], />Watch Video<span class="sr-only">: Episode \d+, [^<]+, on YouTube \(opens in a new tab\)<\/span>/);
      assert.match(m[0], /^<li class="ac-episode" /, "published episodes use the full card");
    } else {
      assert.match(m[0], /^<li class="ac-episode-planned" /, "planned episodes use the compact row");
      assert.doesNotMatch(m[2], /<a\b|\b(19|20)\d\d\b/, `episode ${ep.number}: no link and no invented date`);
      assert.deepEqual(links, [], `episode ${ep.number} must not be linked`);
      assert.match(m[2], /Not yet published/);
    }
  });
  assert.match(visible(html), /4 of 12 episodes published as videos/);
  const published = BEYOND_THE_SENSOR_EPISODES.filter((e) => e.videoId).length;
  assert.ok(html.includes(`data-publication="${published}/12"`));
  assert.ok(visible(html).includes(`${published} of 12 videos published`), "publication indicator");
  const segments = html.match(/<ul class="ac-pub-bar"[^>]*>([\s\S]*?)<\/ul>/)[1];
  assert.equal((segments.match(/<li/g) || []).length, 12);
  assert.equal((segments.match(/class="ac-on"/g) || []).length, published);
  assert.doesNotMatch(visible(html), /progress/i, "publication indicator is not learner progress");
});

test("R1 home: inventory counts are derived from the registry and say videos, not lessons", () => {
  assert.deepEqual(INVENTORY, {
    schools: SCHOOLS.length,
    publishedVideos: BEYOND_THE_SENSOR_EPISODES.filter((e) => e.videoId).length,
    simulators: LABS.length,
  });
  assert.deepEqual(INVENTORY, { schools: 4, publishedVideos: 4, simulators: 4 });
  const html = page("/academy/");
  const inv = html.match(/<ul class="ac-inventory"[\s\S]*?<\/ul>/)[0];
  const counts = Object.fromEntries([...inv.matchAll(/data-count="(\w+)">[\s\S]*?<strong>(\d+)<\/strong><span>([^<]+)<\/span>/g)].map((m) => [m[1], [Number(m[2]), m[3]]]));
  assert.deepEqual(counts, {
    schools: [INVENTORY.schools, "schools"],
    videos: [INVENTORY.publishedVideos, "published videos"],
    simulators: [INVENTORY.simulators, "available simulators"],
  });
  assert.doesNotMatch(visible(inv), /lesson|complete/i);
  assert.ok(html.includes('<a class="ac-btn ac-btn-primary" href="/academy/courses/beyond-the-sensor/">Explore Video Series</a>'));
  assert.match(html, /<article class="ac-feature" data-course="beyond-the-sensor">\s*<svg class="ac-cover"/, "original SVG cover");
  assert.match(html, /data-course="practical-instrumentation-fundamentals">[\s\S]*?In preparation/);
});

test("R1 schools and simulator cards: local SVG icons, existing canonical simulator routes", () => {
  const home = page("/academy/");
  for (const s of SCHOOLS) {
    const card = home.match(new RegExp(`<article class="ac-card ac-school-card" data-school="${s.id}">[\\s\\S]*?</article>`));
    assert.ok(card, `school card ${s.id}`);
    assert.match(card[0], /<span class="ac-icon"><svg [^>]*aria-hidden="true"/);
  }
  assert.ok(!/data-school="industrial-applications">[\s\S]*?<a /.test(home.match(/data-school="industrial-applications">[\s\S]*?<\/article>/)[0]), "no link to an empty school");
  for (const route of ["/academy/", "/academy/courses/"]) {
    const html = page(route);
    const cards = [...html.matchAll(/<li class="ac-lab" data-lab="([^"]+)">([\s\S]*?)<\/li>/g)];
    assert.deepEqual(cards.map((m) => m[1]), LABS.map((l) => l.id), `${route} simulator cards`);
    cards.forEach((m, i) => {
      const lab = LABS[i];
      assert.deepEqual(hrefs(m[2]), [lab.href], "one launch action to the existing canonical route");
      assert.ok(m[2].includes(lab.summary), "educational description");
      assert.ok(m[2].includes(`>Launch simulator<span class="sr-only">: ${lab.title.replace(/&/g, "&amp;")}</span></a>`));
      assert.match(m[2], /<span class="ac-icon"><svg /);
    });
  }
});

test("R1 visuals: every SVG is inline, decorative and self-contained", () => {
  for (const r of ROUTES) {
    for (const m of page(r.path).matchAll(/<svg\b[^>]*>[\s\S]*?<\/svg>/g)) {
      assert.match(m[0], /^<svg[^>]*aria-hidden="true" focusable="false"/, `${r.path} decorative svg`);
      assert.doesNotMatch(m[0], /href=|<image|<text|<script|<foreignObject|url\(/i, `${r.path} svg has no external or embedded content`);
    }
  }
});

test("published counts and statuses on home and catalog agree with the registry", () => {
  const published = BEYOND_THE_SENSOR_EPISODES.filter((e) => e.videoId).length;
  for (const route of ["/academy/", "/academy/courses/"]) {
    const text = visible(page(route));
    assert.ok(text.includes(`${published} of ${BEYOND_THE_SENSOR_EPISODES.length} episodes published as videos`), route);
    for (const c of COURSES) assert.ok(page(route).includes(`href="${c.href}"`), `${route} links ${c.id}`);
    assert.match(text, /In preparation/);
  }
  const pif = page("/academy/courses/practical-instrumentation-fundamentals/");
  const course = COURSES.find((c) => c.id === "practical-instrumentation-fundamentals");
  for (const t of course.plannedLessons) assert.ok(pif.includes(`<li>${t}</li>`), `planned lesson listed unlinked: ${t}`);
  for (const l of course.labs) assert.ok(pif.includes(`href="${l}"`));
});

test("four schools: catalog has a section per school; no school page is built", () => {
  const html = page("/academy/courses/");
  for (const s of SCHOOLS) {
    assert.ok(html.includes(`id="${s.id}"`), `catalog section ${s.id}`);
    assert.ok(visible(html).includes(s.name), s.name);
    assert.ok(visible(page("/academy/")).includes(s.name), `home tile ${s.name}`);
  }
  assert.ok(!existsSync(path.join(PUBLIC_DIR, "academy", "schools")), "no empty school pages");
  for (const lab of LABS) {
    assert.ok(html.includes(`href="${lab.href}"`), `lab link ${lab.href}`);
    assert.ok(resolveUrl(lab.href), `lab route exists ${lab.href}`);
  }
});

test("home: owner-approved hero wording and CTAs", () => {
  const html = page("/academy/");
  assert.ok(html.includes("<h1>Learn the theory. Practice the skills. Master the field.</h1>"));
  assert.ok(html.includes("Practical industrial instrumentation and process analyzer education, built for technicians and engineers."));
  assert.ok(html.includes('<a class="ac-btn ac-btn-primary" href="/academy/courses/">Explore Courses</a>'));
  assert.ok(html.includes('<a class="ac-btn ac-btn-secondary" href="/academy/courses/#virtual-laboratory">Virtual Laboratory</a>'));
});

test("honesty: no certificates, accounts, progress, ratings, named reviewers or invented credentials", () => {
  for (const r of ROUTES) {
    const text = visible(page(r.path));
    assert.doesNotMatch(text, /sign up|log in|create an account|your progress|track your progress|earn a certificate|certified by|accredited|reviewed by|rating|enrol now|buy|price/i, r.path);
  }
  assert.match(visible(page("/academy/about/")), /does not issue certificates/);
});

test("sitemap: exactly the indexable Academy routes, each once", () => {
  const sitemap = read("sitemap.xml");
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const academy = locs.filter((l) => l.startsWith(`${ORIGIN}/academy/`));
  assert.deepEqual(academy.sort(), ROUTES.filter((r) => r.indexable).map((r) => ORIGIN + r.path).sort());
  assert.equal(new Set(locs).size, locs.length, "no duplicate sitemap entries");
});

test("navigation: Academy directly after Simulations in desktop and mobile menus", () => {
  const header = read("includes/header.html");
  const main = header.match(/<nav class="main-nav"[\s\S]*?<\/nav>/)[0];
  const mobile = header.match(/<details class="mobile-menu">[\s\S]*?<\/details>/)[0];
  for (const block of [main, mobile]) {
    const links = hrefs(block);
    assert.equal(links[links.indexOf("/simulations/") + 1], "/academy/");
    assert.equal(links.filter((h) => h === "/academy/").length, 1);
  }
});

test("styles: Academy CSS is page-scoped and loaded only by Academy pages", () => {
  const css = read("academy/academy.css");
  const selectors = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media[^{]+\{/g, "").match(/[^{}]+(?=\{)/g).map((s) => s.trim()).filter(Boolean);
  for (const group of selectors) for (const sel of group.split(",").map((s) => s.trim())) {
    assert.ok(sel.startsWith(".academy-page") || sel.startsWith(".ac-") || sel === "html:has(body.academy-page)", `unscoped selector: ${sel}`);
  }
  assert.doesNotMatch(css, /@import|url\(/, "no external assets");
});
