/* =========================================================
   Simulator interface card
   Item: { type:"sim-launch", id, title, text, href, presets:[{ label, hash }] }
   Opens an existing simulator, optionally with a preset (e.g. #fault=open).
   The simulators themselves stay where they are; this is the shared entry.
========================================================= */

import { h, safeHref, nextId } from "./dom.js";
import { track } from "../track.js";

export function render(el, item) {
  if (!item || item.type !== "sim-launch") throw new Error("sim-launch item expected");
  const base = safeHref(item.href);
  if (!base || !base.startsWith("/simulations/")) throw new Error("simulator path expected");
  const titleId = nextId("sl-title");
  el.classList.add("im-card", "im-sim");
  el.setAttribute("role", "region");
  el.setAttribute("aria-labelledby", titleId);
  el.replaceChildren(
    h("p", { class: "im-eyebrow" }, "Simulator"),
    h("h2", { id: titleId, class: "im-title" }, item.title),
    item.text ? h("p", { class: "im-lead" }, item.text) : null,
    h("div", { class: "im-actions" },
      h("a", { class: "im-btn im-btn-primary", href: base, onclick: () => track("im_sim_launch", { sim: item.id, preset: "none" }) }, "Open the simulator"),
      ...(item.presets || []).filter((p) => /^#fault=[a-z]+$/.test(p.hash)).map((p) =>
        h("a", { class: "im-btn im-btn-soft", href: base + p.hash, onclick: () => track("im_sim_launch", { sim: item.id, preset: p.hash.slice(7) }) }, p.label)))
  );
}
