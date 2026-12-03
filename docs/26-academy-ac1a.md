# InstMates Academy AC1A: implementation notes

**Baseline:** `main` at `881c770deacc4ecf18f14e2568723376fe7a04cd` (production verified byte-identical on 2026-12-03).
**Authorization:** owner/CTO decision of 2026-12-03, AC1A only. AC1B lesson pages, progress, certificates, payments and tracking are not authorized.

## Scope delivered

Five static, public routes under `public/academy/`. Every route is a folder with `index.html`, so Firebase `cleanUrls: true` and `trailingSlash: true` apply unchanged.

| Route | Indexable | Purpose |
|---|---|---|
| `/academy/` | yes | Academy home: owner-approved hero, two courses, four schools, simulator links |
| `/academy/courses/` | yes | Catalog grouped by the four schools |
| `/academy/courses/beyond-the-sensor/` | yes | Owner's 12-episode curriculum in original order; episodes 1–4 link to the published YouTube videos |
| `/academy/courses/practical-instrumentation-fundamentals/` | no (`noindex, follow`, not in sitemap) | Course plan, in preparation, provisional title |
| `/academy/about/` | yes | Neutral InstMates attribution, source policy, limits, access |

Also changed, as authorized:

- `public/includes/header.html`: one `Academy` link after `Simulations` in the primary nav and in the mobile `<details>` menu.
- `public/sitemap.xml`: four indexable Academy URLs appended; no existing entry touched.
- `site-tests/homepage.test.mjs`: the primary-nav exact list and the mobile-menu required list gain `/academy/`. No other assertion changed.

## Design decisions

- **No JavaScript in Academy pages.** All content, course titles, statuses and links are static HTML. The only script is the shared `/assets/js/includes.js` (header/footer). `data-public-learning="true"` stops it loading `auth.js`, so no Firebase SDK request is made.
- **Static registry.** `public/academy/catalog.js` is the single source of truth (schools, courses, the 12 episodes, video IDs, labs, routes and indexability). Pages do not import it; `site-tests/academy.test.mjs` asserts that every page agrees with it.
- **Honest status.** Episodes 1–4: "Video published", YouTube link, "Academy lesson in preparation". Episodes 5–12: "Not yet published", no link. No lesson page exists and none is linked.
- **Video mapping.** Episodes 2, 3 and 4 identify themselves as Beyond the Sensor episodes in their YouTube descriptions. Episode 1 (`2MxXlfqoKdI`, published 2026-10-16) does not name the series; it is matched by topic and by Episode 2's "Previous episode: Episode 1 — Electrical Power Supply". The owner provisionally accepted all four IDs; Episode 1 needs owner confirmation before an AC1B lesson page.
- **No third-party loading.** YouTube is reached only by a normal link the learner clicks (new tab). The click-to-load privacy embed approved in R7 belongs to AC1B lesson pages.
- **Styling.** `academy.css` is page-scoped (`.academy-page`, `.ac-*`; enforced by a test). Navy ink, white panels, orange only for the primary CTA and focus ring (navy text on `#f59e0b`). No images, carousels or animation; reduced motion respected.
- **Four schools** are catalog sections, not pages. No `/academy/schools/` route is built until a school has a published course.

## Tests

- `site-tests/academy.test.mjs` (runs with `npm test` in `site-tests/`): registry, routes, per-page canonical/title/description/h1/skip link/breadcrumb, allowed scripts, no Firebase/analytics/iframe/images, JSON-LD validity, noindex only on incomplete pages, dead links, external link allow-list, no lesson links, episode list vs registry, counts, schools, owner wording, honesty phrases, sitemap eligibility, nav order, CSS scoping.
- `site-tests/academy-browser.mjs` (optional, Playwright): every route at 1366/768/375/320 px with no horizontal overflow, desktop and mobile navigation, keyboard skip link and focus ring, JavaScript-disabled reading, zero Firebase and zero cross-origin requests, optional axe scan of `main` (`ACADEMY_AXE_MODULE`).

## Future measurement proposal (not implemented)

Nothing in AC1A measures anything, and no page claims otherwise. A later, separately authorized proposal should decide how to learn:

1. **Academy visits** and entry pages: from existing Firebase Hosting / Search Console data before adding any script.
2. **Course starts:** visits to a course page followed by an episode or lesson click.
3. **Video engagement:** YouTube Studio analytics for the four episodes, filtered by traffic from instmates.com, so no player tracking is needed on the site.
4. **Simulator referrals:** visits to `/simulations/` and `/labs/` routes whose referrer is an Academy page.
5. **Learner feedback:** a simple feedback route that collects no personal data unless the owner approves a privacy design.

Any client-side analytics would need a consent and privacy review, an owner decision, and an update to the privacy policy before implementation.

## Deferred (separate authorization)

AC1B lesson pages (transcripts, explanations, diagrams, quizzes, click-to-load video), signed-in progress, certificates (AC4 integrity/privacy review), payments, school pages, and the infrastructure remediation register (T1–T13).
