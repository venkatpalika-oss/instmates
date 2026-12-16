# Interactive platform — development log

Branch `feature/interactive-platform-p1`, based on `main` at `881c770`. Architecture record: `docs/26-interactive-platform-architecture.md`.
Nothing on this branch is merged or deployed to production. A pull request deploys only a Firebase preview channel.

## Status by phase

| Phase | Status on this branch |
|---|---|
| 1 Foundation | Done for the items listed below. Logged-in experience and security rules were reviewed, not changed. Analytics baseline needs an owner decision (§ Decisions). |
| 2 Reusable components | Done: 9 components + loader + shared CSS + analytics helper. |
| 3 Pilot (4–20 mA) | Done: 10 pages connected (hub, basics, live zero, scaling, new loop resistance page, troubleshooting, diagnostics, calibration, case study, simulator preset). Engineering review of `db6f978` received; all 13 mandatory corrections applied (§ Engineering review corrections). Awaiting final owner acceptance. |
| 4 Expansion | Not started (waits for the pilot to pass review, per the instruction). |
| 5 Community and retention | Not started: needs Firestore data-model and rules changes, which are owner-deployed. |
| 6 Monetization | Not started: needs the AdSense publisher ID and a consent (CMP) decision. No placeholder IDs inserted. |

## Completed tasks and changed files

### Phase 1 — foundation (commit `bc41921`)

| Task | Files |
|---|---|
| Laboratory section: links, canonicals, breadcrumbs and JSON-LD pointed at `/knowledge/analyzers/laboratory/…`, which returns **404** in production. Now point at the live `/knowledge/laboratory/…` pages. | 22 pages under `public/knowledge/laboratory/`, `public/knowledge/index.html` |
| 10 links to lab guides that do not exist (HPLC, ICP, Karl Fischer, …) shown as plain text "guide in preparation" instead of 404 links | `public/knowledge/laboratory/index.html` |
| 301 redirects: `/knowledge/analyzers/laboratory/:path*` → `/knowledge/laboratory/:path*`, `/community.html` → `/community/` | `firebase.json` |
| Other moved-page links fixed: GC timing, pressure zero-shift case, 4–20 mA basics and wiring | `knowledge/gc/*.html`, `knowledge/field/pressure/*.html`, `knowledge/field/signals/4-20ma/*.html` |
| Broken `Next: Loop Resistance →` links (target never existed) now go to the new Loop Resistance page | `4-20ma/troubleshooting.html`, `4-20ma/scaling-calculation.html` |
| Empty `<script type="module" src="/assets/js/">` tags removed (404 + console error) | `forgot-password.html`, `inbox.html` |
| 37 public pages had no `<h1>`; their title `<h2>` is now `<h1>` | knowledge, case-study, video, about, legal, privacy, explore, profiles, technicians, feed, submit-case, ask |
| Homepage title 108 → 59 characters; description 190 → 156 characters | `public/index.html` |
| Homepage discussion rail skips empty and very short posts and shows all-capitals text in sentence case (display only; stored posts unchanged). Read stays bounded: 12 documents. | `assets/js/home.js`, `site-tests/homepage.test.mjs` |
| Skeleton placeholders instead of "Loading…" text | `community/index.html`, `profiles/index.html`, `assets/js/profiles.js` |
| Footer legal links wrap as a group (no dangling separator) | `includes/footer.html` |
| Header and footer requests start immediately instead of after DOMContentLoaded (insertion order unchanged) | `assets/js/includes.js` |
| Videos page: the existing GC sampling animation is linked instead of "Coming soon" | `videos/index.html` |
| "Search" added to the header menus | `includes/header.html` |

### Phases 2–3 — components and pilot (commit `0db08ea` and later)

New: `public/assets/js/interactive/**`, `public/assets/css/interactive.css`, `public/assets/search-index.json`, `public/search/index.html`, `public/knowledge/field/signals/4-20ma/loop-resistance.html`, `scripts/build-search-index.mjs`, `site-tests/interactive.test.mjs`, `site-tests/interactive-browser.mjs`.
Changed: `assets/js/includes.js` (one shared mount point), `assets/js/simulations/loop-page.js` (`#fault=<known key>` preset), `assets/js/content-map.js` and `sitemap.xml` (new page), pilot pages listed above, `knowledge/index.html` (search box).

## Engineering review corrections (owner review of `db6f978`)

The owner accepted the component architecture in principle and confirmed the Loop Resistance model. The corrections below were required before merge authorization. The mathematical model of the loop voltage calculator is unchanged.

| # | Correction | Where |
|---|---|---|
| 1 | "Short circuit in wiring" removed as a cause of fixed 20 mA. A short bypasses the transmitter; current is then set by supply, resistance and current limiting, so expect a high or over-range current. | `troubleshooting.html` (Problem 3), `wiring-types.html`, fault finder `out-high-loop` |
| 2 | "Signal drop due to loop resistance" replaced by insufficient transmitter compliance voltage (current is not lost along the cable; resistance limits the highest current). | `troubleshooting.html` (Problem 5), `loop-resistance.html`, `loop-wiring.html`, `420ma-basics.html`, hub |
| 3 | Active/passive guidance: active AI powering a 2-wire transmitter; passive AI with external loop supply; separately powered transmitters with active or passive current outputs. | Hub `#active-passive`, `loop-wiring.html#active-passive`, `troubleshooting.html`, fault finder `out-input-path`, hotspot "PLC/DCS analog input" |
| 4 | NAMUR NE 43 rewritten everywhere: no current (0 mA), failure-signal low (≤3.6), transition (3.6–3.8), underrange (3.8–4), normal (4–20), overrange (20–20.5), transition (20.5–21), failure-signal high (≥21). A failure-region current is a symptom, not proof of an internal failure. | `live-zero.html` and `diagnostics.html` (new region diagram and table), hub, `420ma-basics.html`, scaling calculator (`ne43Region`), fault finder (`alarm-low`, `alarm-high`, `out-transition`), quizzes, hotspot |
| 5 | 0 mA no longer presented as proof of an open circuit: supply failure, polarity, transmitter failure and barrier/isolator faults included. | All pilot pages, hub FAQ JSON-LD, fault finder (`zero-supply` → `zero-tx-voltage` → `out-supply` / `out-open` / `out-zero-at-tx`) |
| 6 | Plugged impulse line: trapped pressure can freeze the reading anywhere in the range, not only at 4 mA. | `diagnostics.html`, `troubleshooting.html`, `case-study.html`, case challenge, fault finder (`frozen-fixed` → `out-frozen`), hotspot |
| 7 | Outcomes are "probable cause · verify before acting"; every question except the first has a "can't confirm" option leading to `out-unverified` ("Not verified"). | Fault finder data and label |
| 8 | Shield grounding: no general rule; follow approved installation drawings, EMC, hazardous-area design and manufacturer recommendations. | Fault finder `out-noise`, hotspot, `troubleshooting.html`, `diagnostics.html`, `wiring-types.html` |
| 9 | Unsupported "80% of loop issues are wiring, grounding or power related" removed. | `troubleshooting.html` |
| 10 | DP flow: current is linear with the configured output variable (DP, or calculated flow); square-root extraction applied once. | `scaling-calculation.html#dp-flow`, scaling calculator note, fault finder `out-scaling` |
| 11 | Assessment answer positions shuffled on every draw (Fisher–Yates, `shuffleOptions`), correct answer tracked through the shuffle. Duplicate options rejected. | `components/assessment.js` |
| 12 | Hotspot diagram redrawn as one series current path: supply → fuse/barrier → field cable → JB → transmitter (+/−) → return → 250 Ω receiver → supply, with current-direction arrows. | `loop-diagram` in `data/signals-4-20ma.js` |
| 13 | Safety: hazardous areas, SIS bypass procedure, output forcing, overrides, live-loop testing, and no changing an operating process only to test. Removed "change the process" from fault-finder help. | Troubleshooting "Work safely" panel (above the fault finder), fault-finder safety text, `calibration.html` (Steps 1 and 6), `loop-resistance.html` |

Loop voltage calculator: unchanged model `V_tx = supply − I × (receiver + 2 × length × r) − other drops`. Added a `status` (`ok`, `zero-margin`, `insufficient`); zero margin is never shown as healthy. Input validation: non-numbers, negatives, zero supply, zero or >30 mA current and >100 km rejected; zero resistance, length and drops accepted. The 10.5 V minimum and 18.1 Ω/km are labelled illustrative defaults on the inputs, in the notes and on the page.

Also corrected while reviewing: hub "current is immune to cable resistance" (now conditional on compliance voltage); `420ma-basics.html` "cable resistance does not affect signal accuracy" (same); "Configuration scaling mismatch" and "Incorrect scaling in DCS" moved out of the field-current causes of fixed 4/20 mA; `out-high-loop` no longer links to the simulator's input-bypass fault (which shows 0 mA at the input, not a high current).

Reachability: Loop Resistance is now linked from the Knowledge Hub card and the 4–20 mA hub topic list, and is in the sitemap and search index. `/search/` is `noindex`, so it is intentionally not in the sitemap; it is reachable from the header and the Knowledge Hub search box.

Cache: see § Release readiness (versions are now `?v=2026-12-16c`).

Changed files: `assets/css/interactive.css`, `assets/js/includes.js`, `assets/js/interactive/{mount.js, data/index.js, data/signals-4-20ma.js, components/assessment.js, components/calculator.js, components/fault-finder.js}`, `assets/search-index.json`, `search/index.html` (stylesheet version), `knowledge/index.html`, and under `knowledge/field/signals/4-20ma/`: `index`, `420ma-basics`, `live-zero`, `diagnostics`, `troubleshooting`, `scaling-calculation`, `loop-resistance`, `loop-wiring`, `wiring-types`, `calibration`, `case-study` (all `.html`); `site-tests/interactive.test.mjs`, `site-tests/interactive-browser.mjs`.

## Test results (this branch, after corrections)

| Suite | Result |
|---|---|
| `site-tests` static (`node --test`) | **200 / 200 pass** (180 before + 20 new: six owner-supplied terminal-voltage cases, status and zero margin, invalid/zero/negative inputs, insufficient supply, long cables, illustrative labels, every NE 43 boundary, answer-shuffle mapping, series diagram, page corrections, probable-cause/unverified branches, path walks, reachability) |
| `interactive-browser.mjs` | **PASS** — 11 pages × desktop 1366 px and mobile 390 px, axe WCAG 2.2 AA clean on components; all **34** fault-finder paths clicked on desktop **and** mobile with the right label; loop calculator 18.1 V / insufficient / zero margin / invalid input; NE 43 regions in the scaling calculator; quiz answered by text with the answer position varying across 16 reloads; 0 console errors, 0 local HTTP errors |
| `homepage-browser.mjs` | **PASS** |
| `simulations-`, `pressure-calibration-`, `desalter-browser.mjs` | Fail only on the pre-existing catalog count (4 simulations, tests expect 3), as on `main`. With only that count corrected in a temporary copy outside the repository, **all three pass**. |
| `firestore-tests` (emulator) | Not run: Firebase CLI not available here. `firestore.rules`, `storage.rules`, indexes, data and authentication configuration are **unchanged**. |

Owner-supplied loop voltage cases (all pass, tolerance 1e-9 V):

| Case | Expected V at transmitter | Status with illustrative 10.5 V minimum |
|---|---|---|
| 24 V, 250 Ω, 500 m, 18.1 Ω/km, 22 mA | 18.1018 | ok (7.60 V margin) |
| same, 4 mA | 22.9276 | ok |
| same, 20 mA | 18.638 | ok |
| supply 16 V, 22 mA | 10.1018 | insufficient (−0.40 V) |
| receiver 750 Ω, 22 mA | 7.1018 | insufficient (−3.40 V) |
| extra 8 V series drop, 22 mA | 10.1018 | insufficient (−0.40 V) |

Run locally:

```bash
(cd site-tests && node --test)
node scripts/build-search-index.mjs --check
node site-tests/interactive-browser.mjs   # needs playwright and @axe-core/playwright
```

## Engineering review checklist (final owner acceptance)

- [ ] Troubleshooting: quick answer and Problems 1–5 (0 mA causes, fixed 4/20 mA, short gives high/over-range, compliance voltage, active/passive)
- [ ] Live Zero and Diagnostics: NE 43 region diagram and table, fail-low/fail-high wording, DCS threshold wording
- [ ] Fault finder: 20 outcomes read as probable causes; "Not verified" branch; 0 mA via terminal voltage; alarm-low/high split on diagnostics; transition region; frozen reading
- [ ] Hotspot diagram: series path, polarity marks, arrows, caption (passive input + external supply; active card variant described)
- [ ] Active/passive section on the hub and the Loop Wiring page
- [ ] Scaling page DP-flow section and calculator notes
- [ ] Loop Resistance page: compliance wording, illustrative-default labels, zero-margin message, forcing/SIS caution
- [ ] Calibration page: Step 1 safety items and new Step 6 return to service
- [ ] Case study and case challenge: a plugged line can freeze the reading anywhere in the range
- [ ] Quizzes: reworded NE 43 and 0 mA questions; answers appear in different positions
- [ ] Safety wording acceptable for site use (hazardous area, SIS, forcing, overrides, no process changes for testing)

## Release readiness (owner request after `25a20cf`)

Release candidate: **`74c4b67`** on `feature/interactive-platform-p1` (this log is updated in the commit after it).
Preview: https://instmates--pr67-feature-interactive-gdw7fika.web.app (rebuilt on every push; 7-day expiry).

**1. "Older content through external retrieval."** Not reproducible on the preview. Requested with `cache: no-store`, `/knowledge/field/signals/4-20ma/troubleshooting/` returned the corrected page (`Last-Modified` 16 Dec 2026 05:04:53 GMT, the `25a20cf` deploy), and an independent web fetch returned the corrected Problem 1/3/4 lists, the "Work safely" section and no "80%" claim. Probable causes of the older copy: (a) the retrieval tool's own cache from before the 05:04 UTC deploy; (b) the page's `<link rel="canonical">` and `og:url` point to `https://www.instmates.com/…`, which is still the old production page, and some tools resolve to the canonical URL. (b) is correct for production and was not changed. `troubleshooting.html` and `/troubleshooting` 301-redirect to `/troubleshooting/` (cleanUrls + trailingSlash).

**2. Deployed from the latest commit.** SHA-256 of the files served by the preview matched the committed `25a20cf` files byte for byte: `troubleshooting`, `live-zero`, `diagnostics`, `loop-resistance` and the 4–20 mA hub HTML; `includes.js`, `mount.js`, `signals-4-20ma.js`, `fault-finder.js`, `calculator.js`, `assessment.js`, `interactive.css`.

**3. Caching.**

| Layer | Behaviour | Effect on corrected content |
|---|---|---|
| Hosting, HTML (`**`) | `max-age=0, must-revalidate` | Always revalidated: new HTML on next load |
| Hosting, JS/CSS/JSON | `max-age=3600` | A browser may reuse a cached file for up to 1 hour **unless its URL changes** |
| `service-worker.js` | `no-cache, no-store` | New worker picked up immediately |
| Service worker `instmates-v4` | Network-first for pages, JS, CSS and JSON (cache only as offline fallback); cache-first only for images and fonts | Does not pin old scripts; network-first still goes through the browser's HTTP cache, hence the versioned URLs |

Gap found: `includes.js` (modified in this PR) was referenced as `?v=2026-01-22`, `2026-02-20` and others, the same URLs production uses today, so a returning visitor could run the old `includes.js` for up to an hour after release and get the old loader. The same applied to `home.js`, `profiles.js`, `related.js`, `content-map.js` and `loop-page.js`. Fix: one release version **`2026-12-16c`** on every reference to a script or stylesheet changed by this PR (`includes.js` on all 113 pages, the hub generator `scripts/build-hub.mjs`, `mount.js`, all 9 lazily loaded components, the data module, `interactive.css`, `home.js`, `profiles.js`, `related.js`, both `content-map.js` imports and `loop-page.js`). HTML is revalidated on every load, so it always points at the new URLs and no hard refresh is needed. A new static test fails if any of these references is unversioned or out of step, or if the Hosting headers or service-worker strategy change. No change to `firebase.json` headers or the service worker was needed.

**4. Simulator counts.** The three browser suites now take the expected count from the catalog registry (`assets/js/simulations/catalog.js`, `SIMULATIONS`) and check that a card exists for every registered simulation, plus at least 3. The static suite keeps its explicit snapshot (`SIMULATIONS.length === 4`) so an accidental removal is still caught.

**6. Rules, authentication and data unchanged.** Against `main`: `firestore.rules`, `firestore.legacy-compat.rules`, `storage.rules`, `firestore.indexes.json`, `cors.json`, `.firebaserc` and `firestore-tests/` are identical. `firebase.json` differs only by two Hosting redirects (`/community.html`, `/knowledge/analyzers/laboratory/:path*`). `firebase.js`, `auth.js`, `auth-guard.js` and `header-auth.js` are unchanged, and the modified existing scripts (`home.js`, `profiles.js`, `includes.js`, `content-map.js`, `loop-page.js`) contain no added or removed Firestore or Auth calls. Authentication settings live in the Firebase console and were not touched. The new interactive components make no Firebase calls.

**7. Firebase emulator tests: blocked.** Java 21 and `firebase-tools` 14 installed; `firestore-tests` dependencies installed (`npm ci`). `firebase setup:emulators:firestore` failed: *download failed, status 403: request blocked: no rule or allowlist entry allows host "storage.googleapis.com"* (this environment's network allowlist; the emulator JARs are only served from that host). To run them elsewhere: `firebase emulators:exec --only firestore,storage --project demo-instmates-web "npm --prefix firestore-tests test"` (demo project id; cannot reach production). Since no rules or data code changed, this is not expected to change the result on `main`.

### Final test results (`74c4b67`)

| Suite | Result |
|---|---|
| `site-tests` static (`node --test`) | **201 / 201 pass** (adds the asset-versioning test) |
| `build-search-index.mjs --check` | up to date |
| `interactive-browser.mjs` | **PASS** (11 pages desktop + mobile, axe clean, 34 fault-finder paths on desktop and mobile, calculators, quiz shuffle, 0 console errors) |
| `homepage-browser.mjs` | **PASS** |
| `simulations-browser.mjs` | **PASS** (registry-derived count) |
| `pressure-calibration-browser.mjs` | **PASS** (registry-derived count) |
| `desalter-browser.mjs` | **PASS** (registry-derived count) |
| `firestore-tests` (emulator) | **Not run**: blocked as above |

### Next development backlog (not in this PR)

- `knowledge/field/pressure/zero-shift-after-shutdown.html`: unsupported statistic "over 80% of cases are impulse line related". Remove it or cite a reliable source, in the pressure-module review.
- Run `firestore-tests` in an environment with emulator access (or add a CI job) before the Phase 5–6 data-model work.
- Simulator receiver-quality thresholds (BAD below 3.8 / above 20.5 mA) versus the NE 43 transition bands on the pages: align or explain in the simulator notes.

## Known limitations

- Header and footer are still injected by JavaScript, so they appear after a short delay on slow connections. Inlining them at build time would remove the flash but changes the "locked" include architecture: proposed, not done.
- Search covers public technical pages only (87 at build time). It must be rebuilt when pages change: `node scripts/build-search-index.mjs` (a static test fails when the index is stale).
- The media component is built and unit-tested but not placed on a pilot page: no 4–20 mA video ID exists yet, and none was invented.
- Assessment scores and fault-finder progress are not saved (Phase 5).
- The logged-in experience was not exercised in the browser suites (they run signed-out with stubbed Firebase).
- Outside the pilot, `knowledge/field/pressure/zero-shift-after-shutdown.html` still says "over 80% of cases are impulse line related". Not changed: pressure modules are out of scope; on the backlog above.
- Firebase emulator tests not run here (blocked download); rules and data code unchanged.
- Hosting caches JS/CSS for 1 hour: any future change to a script must also change its `?v=` (the asset-versioning test enforces this for the files changed in this PR).
- The simulator model is unchanged: it marks receiver quality BAD below 3.8 mA and above 20.5 mA, a simulator convention that is stricter than the NE 43 transition bands described on the pages.
- The hotspot diagram draws one arrangement (2-wire transmitter, external supply, passive input). The active-card variant is described in the caption and the active/passive section, not drawn.
- The preview channel uses the live Firebase project (same Firestore, Auth and rules as production). Do not post test content there.

## Decisions for the owner

1. Final acceptance of the engineering corrections (checklist above).
2. Sitewide GA4 with Consent Mode, so the new `im_*` interaction events can be measured beyond the homepage (currently GA4 is on 1 of 119 pages).
3. Phase 5 data model and rules (moderation, learning progress, fault of the day), shared with the Flutter app.
4. Phase 6 AdSense publisher ID, ads.txt and CMP.
5. Merge authorization (`merge-authorized` label) for this branch's head when satisfied with the preview.
