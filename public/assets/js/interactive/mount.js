/* =========================================================
   InstMates – interactive component loader
   File: /assets/js/interactive/mount.js

   Injected once by includes.js when a page contains [data-im].
   Markup contract:
     <div data-im="fault-finder" data-im-data="signals-4-20ma#tree-troubleshoot"></div>
   - data-im       component name (see COMPONENTS)
   - data-im-data  "<module>#<item id>" in /assets/js/interactive/data/
   Each component module exports render(el, item, ctx). Components and data
   modules are imported lazily, only for what the page uses. A failing
   component leaves the page's static content untouched and logs one warning.
   No network reads beyond these static modules; no Firebase.
========================================================= */

import { loadItem } from "./data/index.js?v=2026-12-16c";

/** Cache-busting version for lazily loaded modules (hosting caches JS for 1 hour). */
export const ASSET_VERSION = "2026-12-16c";

export const COMPONENTS = Object.freeze({
  "fault-finder": () => import(`./components/fault-finder.js?v=${ASSET_VERSION}`),
  "hotspots": () => import(`./components/hotspots.js?v=${ASSET_VERSION}`),
  "calculator": () => import(`./components/calculator.js?v=${ASSET_VERSION}`),
  "case-challenge": () => import(`./components/case-challenge.js?v=${ASSET_VERSION}`),
  "assessment": () => import(`./components/assessment.js?v=${ASSET_VERSION}`),
  "next-step": () => import(`./components/next-step.js?v=${ASSET_VERSION}`),
  "media": () => import(`./components/media.js?v=${ASSET_VERSION}`),
  "search": () => import(`./components/search.js?v=${ASSET_VERSION}`),
  "sim-launch": () => import(`./components/sim-launch.js?v=${ASSET_VERSION}`)
});

const CSS_HREF = `/assets/css/interactive.css?v=${ASSET_VERSION}`;

function ensureStyles() {
  if (document.querySelector('link[data-im-css]')) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = CSS_HREF;
  link.dataset.imCss = "true";
  document.head.appendChild(link);
}

export async function mountAll(root = document) {
  const nodes = [...root.querySelectorAll("[data-im]")].filter((n) => !n.dataset.imMounted);
  if (!nodes.length) return [];
  ensureStyles();
  return Promise.all(nodes.map(async (el) => {
    el.dataset.imMounted = "pending";
    const name = el.dataset.im;
    try {
      const load = COMPONENTS[name];
      if (!load) throw new Error(`unknown component "${name}"`);
      const [mod, item] = await Promise.all([load(), el.dataset.imData ? loadItem(el.dataset.imData) : null]);
      await mod.render(el, item, { path: location.pathname });
      el.dataset.imMounted = "true";
      el.classList.add("im-ready");
      return name;
    } catch (err) {
      el.dataset.imMounted = "error";
      el.hidden = true; // static fallback content on the page stays visible
      console.warn("InstMates interactive:", name, err && err.message);
      return null;
    }
  }));
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => mountAll());
  else mountAll();
}
