/* =========================================================
   Interactive equipment hotspot diagram
   Item: { type:"hotspots", id, title, intro, viewBox, svg, spots:[…], caption? }
   - svg: trusted static drawing (authored in this repository's data module,
     never user content) containing no scripts or event attributes.
   - spots: [{ id, label, x, y, role, measure, faults:[…], links?:[…] }]
     x/y in viewBox units; each spot becomes a real <button> overlaid on the
     drawing, so it is keyboard and screen-reader operable.
========================================================= */

import { h, link, nextId } from "./dom.js";
import { track } from "../track.js";

const UNSAFE_SVG = /<script|\son[a-z]+\s*=|javascript:|<foreignObject|<iframe/i;

export function render(el, item) {
  if (!item || item.type !== "hotspots") throw new Error("hotspots item expected");
  if (UNSAFE_SVG.test(item.svg)) throw new Error("diagram contains unsupported markup");
  const [, , vw, vh] = item.viewBox.split(/\s+/).map(Number);
  const titleId = nextId("hs-title");
  const panelId = nextId("hs-panel");

  const stage = h("div", { class: "im-hs-stage" });
  const tpl = document.createElement("template");
  tpl.innerHTML = `<svg viewBox="${item.viewBox}" class="im-hs-svg" role="img" aria-labelledby="${titleId}" focusable="false">${item.svg}</svg>`;
  stage.appendChild(tpl.content.firstChild);

  const panel = h("div", { id: panelId, class: "im-hs-panel", "aria-live": "polite" },
    h("p", { class: "im-help" }, "Select a part of the loop to see what it does, what to measure and how it fails."));

  const buttons = item.spots.map((s, i) => {
    const b = h("button", {
      type: "button", class: "im-hs-dot", "aria-controls": panelId, "aria-pressed": "false",
      style: `left:${(s.x / vw) * 100}%;top:${(s.y / vh) * 100}%`,
      onclick: () => select(i)
    }, h("span", { class: "im-hs-num", "aria-hidden": "true" }, String(i + 1)), h("span", { class: "sr-only" }, s.label));
    stage.appendChild(b);
    return b;
  });

  const list = h("ol", { class: "im-hs-list" }, item.spots.map((s, i) =>
    h("li", {}, h("button", { type: "button", class: "im-hs-chip", "aria-controls": panelId, onclick: () => select(i) },
      h("span", { class: "im-hs-num", "aria-hidden": "true" }, String(i + 1)), s.label))));

  function select(i) {
    const s = item.spots[i];
    buttons.forEach((b, j) => { b.setAttribute("aria-pressed", String(i === j)); b.classList.toggle("is-active", i === j); });
    list.querySelectorAll("button").forEach((b, j) => b.classList.toggle("is-active", i === j));
    panel.replaceChildren(
      h("h3", {}, `${i + 1}. ${s.label}`),
      h("p", {}, s.role),
      s.measure ? h("p", {}, h("strong", {}, "What to measure: "), s.measure) : null,
      h("p", { class: "im-label" }, "Typical faults"),
      h("ul", { class: "im-checks" }, s.faults.map((f) => h("li", {}, f))),
      s.links && s.links.length ? h("div", { class: "im-actions" }, s.links.map((l) => link(l.href, l.label, "im-btn im-btn-soft"))) : null
    );
    track("im_hotspot_open", { diagram: item.id, spot: s.id });
  }

  el.classList.add("im-card", "im-hs");
  el.setAttribute("role", "region");
  el.setAttribute("aria-labelledby", titleId);
  el.replaceChildren(
    h("p", { class: "im-eyebrow" }, "Interactive diagram"),
    h("h2", { id: titleId, class: "im-title" }, item.title),
    item.intro ? h("p", { class: "im-lead" }, item.intro) : null,
    h("div", { class: "im-hs-layout" }, h("div", {}, stage, list), panel),
    item.caption ? h("p", { class: "im-help" }, item.caption) : null
  );
  return { select };
}
