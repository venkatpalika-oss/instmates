# Interactive platform — development log

Branch `feature/interactive-platform-p1`, based on `main` at `881c770`. Architecture record: `docs/26-interactive-platform-architecture.md`.
Nothing on this branch is merged or deployed to production. A pull request deploys only a Firebase preview channel.

## Status by phase

| Phase | Status on this branch |
|---|---|
| 1 Foundation | Done for the items listed below. Logged-in experience and security rules were reviewed, not changed. Analytics baseline needs an owner decision (§ Decisions). |
| 2 Reusable components | Done: 9 components + loader + shared CSS + analytics helper. |
| 3 Pilot (4–20 mA) | Done: 10 pages connected (hub, basics, live zero, scaling, new loop resistance page, troubleshooting, diagnostics, calibration, case study, simulator preset). Needs owner engineering review before merge. |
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

## Test results (this branch)

| Suite | Result |
|---|---|
| `site-tests` static (`node --test`) | **180 / 180 pass** (162 at baseline + 1 homepage + 17 interactive) |
| `interactive-browser.mjs` (new) | **PASS** — 11 pages × desktop 1366 px and mobile 390 px; all 15 fault-finder paths clicked through; calculators, hotspots by keyboard, case challenge, quiz, search, simulator preset; axe WCAG 2.2 AA clean on all new components; 0 console errors, 0 local HTTP errors |
| `homepage-browser.mjs` | **PASS** |
| `simulations-`, `pressure-calibration-`, `desalter-browser.mjs` | Fail on the same pre-existing assertion as `main` (catalog shows 4 simulations, tests expect 3; see branch `fix/four-simulation-browser-expectations`). With only that count corrected in a temporary copy outside the repository, **all three pass** on this branch. |
| `firestore-tests` (emulator) | Not run: Firebase CLI not available here. `firestore.rules`, `storage.rules` and indexes are **unchanged** on this branch. |

Run locally:

```bash
(cd site-tests && node --test)
node scripts/build-search-index.mjs --check
node site-tests/interactive-browser.mjs   # needs playwright and @axe-core/playwright
```

## Review required (owner, before merge)

1. **Engineering accuracy of the pilot data** in `public/assets/js/interactive/data/signals-4-20ma.js`: the fault-finder outcomes, hotspot texts, case-challenge clues and quiz answers. Written as generic loop logic, consistent with the simulator's reviewed `DIAGNOSTICS`, NAMUR NE 43 default bands, no vendor codes.
2. **Existing text that looks technically questionable** (not changed, flagged only):
   - `4-20ma/troubleshooting.html` "Problem 3 – Fixed at 20 mA: Short circuit in wiring". A short between the field wires bypasses the transmitter; the current is then set by the supply, the receiver resistance and any current limit, so it usually reads high (often over-range or bad quality) rather than a steady 20 mA. Suggest wording such as "high or over-range reading".
   - Same page, "Problem 5: Signal drop due to loop resistance". A current loop does not lose current over resistance; too much resistance limits the maximum current the transmitter can drive (now explained on the Loop Resistance page).
3. **Loop voltage defaults**: 10.5 V minimum transmitter voltage and 18.1 Ω/km for 1.0 mm² copper are typical values, labelled "from datasheet".

## Known limitations

- Header and footer are still injected by JavaScript, so they appear after a short delay on slow connections. Inlining them at build time would remove the flash but changes the "locked" include architecture: proposed, not done.
- Search covers public technical pages only (87 at build time). It must be rebuilt when pages change: `node scripts/build-search-index.mjs` (a static test fails when the index is stale).
- The media component is built and unit-tested but not placed on a pilot page: no 4–20 mA video ID exists yet, and none was invented.
- Assessment scores and fault-finder progress are not saved (Phase 5).
- The logged-in experience was not exercised in the browser suites (they run signed-out with stubbed Firebase).

## Decisions for the owner

1. Approve the engineering content (Review required, above).
2. Sitewide GA4 with Consent Mode, so the new `im_*` interaction events can be measured beyond the homepage (currently GA4 is on 1 of 119 pages).
3. Phase 5 data model and rules (moderation, learning progress, fault of the day), shared with the Flutter app.
4. Phase 6 AdSense publisher ID, ads.txt and CMP.
5. Merge authorization (`merge-authorized` label) for this branch's head when satisfied with the preview.
