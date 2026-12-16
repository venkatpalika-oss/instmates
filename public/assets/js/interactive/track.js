/* =========================================================
   InstMates – interactive analytics helper
   File: /assets/js/interactive/track.js

   One call for every interactive component:
     track("im_fault_finder_outcome", { tree: "…", outcome: "…" })
   - Sends a GA4 event ONLY when gtag is already on the page. This module
     never loads analytics, never sets an ID and never stores anything, so
     consent and tag decisions stay with the page.
   - Always dispatches a DOM CustomEvent "im:track" so tests (and a future
     consent-aware analytics layer) can observe interactions.
   - Parameters are short, non-personal identifiers only.
========================================================= */

const SAFE = /^[a-z0-9_\-:#./]{1,80}$/i;

export function track(name, params = {}) {
  if (!/^im_[a-z_]{2,40}$/.test(name)) return false;
  const clean = {};
  for (const [k, v] of Object.entries(params)) {
    if (typeof v === "number" && Number.isFinite(v)) clean[k] = v;
    else if (typeof v === "string" && SAFE.test(v)) clean[k] = v;
  }
  clean.page_path = typeof location !== "undefined" ? location.pathname : "";
  try {
    if (typeof window !== "undefined" && typeof window.gtag === "function") window.gtag("event", name, clean);
  } catch { /* analytics must never break the page */ }
  try {
    if (typeof document !== "undefined") document.dispatchEvent(new CustomEvent("im:track", { detail: { name, params: clean } }));
  } catch { /* ignore */ }
  return true;
}
