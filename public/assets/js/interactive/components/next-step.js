/* =========================================================
   Next-step recommendations
   Item: { type:"next-step", id, cards:[{ kind:"read"|"try"|"check"|"case", href, title, text }] }
   Replaces dead-end page endings with up to three clear next actions.
========================================================= */

import { h, safeHref } from "./dom.js";
import { track } from "../track.js";

const KIND = Object.freeze({ read: "Next topic", try: "Try it", check: "Test yourself", case: "Real case", tool: "Tool" });

export function render(el, item) {
  if (!item || item.type !== "next-step") throw new Error("next-step item expected");
  const cards = item.cards.filter((c) => safeHref(c.href)).slice(0, 3);
  if (!cards.length) throw new Error("no valid cards");
  el.classList.add("im-next");
  el.setAttribute("role", "navigation");
  el.setAttribute("aria-label", "Next steps");
  el.replaceChildren(
    h("p", { class: "im-eyebrow" }, "Keep going"),
    h("ul", { class: "im-next-list" }, cards.map((c) => h("li", {},
      h("a", { href: safeHref(c.href), class: `im-next-card im-next-${c.kind}`, onclick: () => track("im_next_step_click", { kind: c.kind, to: c.href }) },
        h("span", { class: "im-next-kind" }, KIND[c.kind] || "Next"),
        h("strong", {}, c.title),
        c.text ? h("span", { class: "im-next-text" }, c.text) : null,
        h("span", { class: "im-next-arrow", "aria-hidden": "true" }, "→")))))
  );
}
