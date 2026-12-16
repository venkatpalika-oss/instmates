/* =========================================================
   Public technical content search
   Markup: <div data-im="search" data-im-mode="page|box"></div>
   Index: /assets/search-index.json, generated from public pages only by
   scripts/build-search-index.mjs (no profiles, posts, admin or account
   pages, nothing behind sign-in). Runs entirely in the browser.
========================================================= */

import { h, safeHref, nextId } from "./dom.js";
import { track } from "../track.js";

const INDEX_URL = "/assets/search-index.json?v=2026-12-16";
let indexPromise = null;

export function tokens(text) {
  return String(text || "").toLowerCase()
    .replace(/4\s*[–-]\s*20\s*ma/g, "4-20ma")
    .split(/[^a-z0-9\-]+/).filter((t) => t.length > 1);
}

/** Pure ranking: title ×6, headings ×3, keywords/description ×2, body ×1; all terms must match. */
export function search(index, query, limit = 12) {
  const q = [...new Set(tokens(query))];
  if (!q.length) return [];
  const results = [];
  for (const doc of index.docs) {
    let score = 0, all = true;
    for (const t of q) {
      const s = (doc.t.includes(t) ? 6 : 0) + (doc.hd.includes(t) ? 3 : 0) + (doc.d.includes(t) ? 2 : 0) + (doc.b.includes(t) ? 1 : 0);
      if (!s) { all = false; break; }
      score += s;
    }
    if (all) results.push({ doc, score });
  }
  return results.sort((a, b) => b.score - a.score || a.doc.title.localeCompare(b.doc.title)).slice(0, limit).map((r) => r.doc);
}

async function loadIndex() {
  if (!indexPromise) {
    indexPromise = fetch(INDEX_URL).then((r) => { if (!r.ok) throw new Error(`index ${r.status}`); return r.json(); })
      .then((data) => ({ docs: data.docs.map((d) => ({ ...d,
        t: tokens(d.title).join(" "), hd: tokens(d.headings).join(" "), d: tokens(`${d.description} ${d.section}`).join(" "), b: tokens(d.text).join(" ") })) }));
    indexPromise.catch(() => { indexPromise = null; });
  }
  return indexPromise;
}

export function render(el) {
  const mode = el.dataset.imMode === "page" ? "page" : "box";
  const inputId = nextId("search");
  const listId = nextId("search-results");
  const input = h("input", { id: inputId, type: "search", name: "q", autocomplete: "off", placeholder: "Search guides, faults and case studies (e.g. stuck at 4 mA)", "aria-controls": listId });
  const status = h("p", { class: "im-help", "aria-live": "polite" });
  const list = h("ol", { id: listId, class: "im-search-results" });
  let timer = null;

  async function run(query, record) {
    const q = query.trim();
    if (q.length < 2) { list.replaceChildren(); status.textContent = ""; return; }
    try {
      const idx = await loadIndex();
      const found = search(idx, q, mode === "page" ? 30 : 6);
      list.replaceChildren(...found.map((d) => h("li", {},
        h("a", { href: safeHref(d.path) || "/", onclick: () => track("im_search_click", { to: d.path }) },
          h("span", { class: "im-next-kind" }, d.section), h("strong", {}, d.title), d.description ? h("span", { class: "im-next-text" }, d.description) : null))));
      status.textContent = found.length ? `${found.length} result${found.length === 1 ? "" : "s"}` : `No results for "${q}". Try fewer or different words.`;
      if (record) track("im_search", { results: found.length });
    } catch {
      status.textContent = "Search is unavailable right now. Browse the Knowledge Hub instead.";
    }
  }

  input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => run(input.value, false), 150); });
  input.addEventListener("change", () => run(input.value, true));
  input.addEventListener("focus", () => { loadIndex().catch(() => {}); }, { once: true });

  const form = h("form", { class: "im-search-form", role: "search", action: "/search/", method: "get", onsubmit: (e) => {
    if (mode === "page") { e.preventDefault(); history.replaceState(null, "", `/search/?q=${encodeURIComponent(input.value)}`); run(input.value, true); }
  } },
  h("label", { for: inputId, class: "im-label" }, "Search InstMates knowledge"),
  h("div", { class: "im-search-row" }, input, h("button", { type: "submit", class: "im-btn im-btn-primary" }, "Search")));

  el.classList.add("im-search", mode === "page" ? "im-search-page" : "im-card");
  el.replaceChildren(form, status, list);
  if (mode === "page") {
    const q = new URLSearchParams(location.search).get("q") || "";
    if (q) { input.value = q.slice(0, 120); run(input.value, true); }
    input.focus();
  }
}
