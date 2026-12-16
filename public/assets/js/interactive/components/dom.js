/* Shared DOM helpers for interactive components (no innerHTML with data). */

export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return node;
}

/** Only same-site paths or https links are rendered as links. */
export function safeHref(href) {
  if (typeof href !== "string") return null;
  if (/^\/(?!\/)[a-z0-9\-_/.#=]*$/i.test(href)) return href;
  if (/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s"'<>]*)?$/i.test(href)) return href;
  return null;
}

export function link(href, label, cls) {
  const safe = safeHref(href);
  return safe ? h("a", { href: safe, class: cls }, label) : h("span", { class: cls }, label);
}

export function warning(text) {
  return h("p", { class: "im-safety", role: "note" }, h("strong", {}, "Safety: "), text);
}

let uid = 0;
export const nextId = (p) => `${p}-${++uid}`;

export function announce(region, text) {
  region.textContent = "";
  // Re-set on the next frame so screen readers announce repeated messages.
  requestAnimationFrame(() => { region.textContent = text; });
}
