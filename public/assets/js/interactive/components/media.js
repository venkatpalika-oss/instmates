/* =========================================================
   Embedded animation / video (click to load)
   Item: { type:"media", id, title, kind:"youtube"|"page", ref, poster?, duration?, note? }
   - youtube: ref = 11-character video id; loads youtube-nocookie.com only
     after the visitor presses Play (no third-party request before that).
   - page: ref = same-site path of an InstMates animation page; shown as a
     launch card (opening a full page inside an iframe would nest headers).
========================================================= */

import { h, safeHref, nextId } from "./dom.js";
import { track } from "../track.js";

export function render(el, item) {
  if (!item || item.type !== "media") throw new Error("media item expected");
  const titleId = nextId("md-title");
  el.classList.add("im-card", "im-media");
  el.setAttribute("role", "region");
  el.setAttribute("aria-labelledby", titleId);
  const head = [h("p", { class: "im-eyebrow" }, item.kind === "youtube" ? "Video" : "Animation"), h("h2", { id: titleId, class: "im-title" }, item.title)];
  if (item.kind === "youtube") {
    if (!/^[A-Za-z0-9_-]{11}$/.test(item.ref)) throw new Error("bad video id");
    const frame = h("div", { class: "im-media-frame" });
    const play = h("button", { type: "button", class: "im-media-play", onclick: () => {
      const iframe = h("iframe", {
        src: `https://www.youtube-nocookie.com/embed/${item.ref}?autoplay=1&rel=0`,
        title: item.title, allow: "autoplay; encrypted-media; picture-in-picture", allowfullscreen: true, loading: "lazy"
      });
      frame.replaceChildren(iframe);
      track("im_media_play", { media: item.id });
    } }, h("span", { "aria-hidden": "true" }, "▶"), ` Play${item.duration ? ` (${item.duration})` : ""}`);
    if (item.poster && safeHref(item.poster)) frame.style.backgroundImage = `url("${safeHref(item.poster)}")`;
    frame.appendChild(play);
    el.replaceChildren(...head, frame, item.note ? h("p", { class: "im-help" }, item.note) : null);
  } else if (item.kind === "page") {
    const href = safeHref(item.ref);
    if (!href || !href.startsWith("/")) throw new Error("page media must be a same-site path");
    el.replaceChildren(...head, item.note ? h("p", { class: "im-lead" }, item.note) : null,
      h("a", { class: "im-btn im-btn-primary", href, onclick: () => track("im_media_open", { media: item.id }) }, "Watch the animation →"));
  } else throw new Error(`unknown media kind "${item.kind}"`);
}
