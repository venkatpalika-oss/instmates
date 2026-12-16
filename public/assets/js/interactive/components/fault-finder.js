/* =========================================================
   Guided Fault Finder (decision tree)
   Item: { type:"fault-finder", id, title, intro, safety, start, nodes }
   node (question): { q, help?, options:[{ label, next }] }
   node (outcome):  { outcome:true, title, summary, checks:[…], safety?,
                      sim?:{ href, label }, links?:[{ href, label }] }
   One question at a time, Back and Start over, keyboard operable,
   result announced to screen readers. Pure tree logic is exported for tests.
========================================================= */

import { h, link, warning, nextId, announce } from "./dom.js";
import { track } from "../track.js";

/** Validates a tree: every option points at an existing node, every node is reachable. */
export function validateTree(tree) {
  const errors = [];
  const nodes = tree.nodes || {};
  if (!nodes[tree.start]) errors.push(`start "${tree.start}" missing`);
  const seen = new Set();
  const walk = (id, depth) => {
    if (seen.has(id) || depth > 30) return;
    seen.add(id);
    const n = nodes[id];
    if (!n) { errors.push(`node "${id}" missing`); return; }
    if (n.outcome) {
      if (!n.title || !Array.isArray(n.checks) || !n.checks.length) errors.push(`outcome "${id}" incomplete`);
      return;
    }
    if (!n.q || !Array.isArray(n.options) || n.options.length < 2) errors.push(`question "${id}" needs q and ≥2 options`);
    for (const o of n.options || []) walk(o.next, depth + 1);
  };
  walk(tree.start, 0);
  for (const id of Object.keys(nodes)) if (!seen.has(id)) errors.push(`node "${id}" unreachable`);
  return errors;
}

/** All root-to-outcome paths (for tests and for content review). */
export function allPaths(tree) {
  const out = [];
  const go = (id, path) => {
    const n = tree.nodes[id];
    if (n.outcome) { out.push([...path, id]); return; }
    for (const o of n.options) if (!path.includes(o.next)) go(o.next, [...path, id]);
  };
  go(tree.start, []);
  return out;
}

export function render(el, tree) {
  if (!tree || tree.type !== "fault-finder") throw new Error("fault-finder item expected");
  const errs = validateTree(tree);
  if (errs.length) throw new Error(errs.join("; "));

  const titleId = nextId("ff-title");
  const history = [];
  let current = tree.start;
  let started = false;

  const stage = h("div", { class: "im-ff-stage", tabindex: "-1" });
  const progress = h("p", { class: "im-ff-progress", "aria-hidden": "true" });
  const live = h("p", { class: "sr-only", "aria-live": "polite" });
  const back = h("button", { type: "button", class: "im-btn im-btn-ghost", onclick: () => {
    if (!history.length) return;
    current = history.pop();
    draw(true);
  } }, "← Back");
  const restart = h("button", { type: "button", class: "im-btn im-btn-ghost", onclick: () => {
    history.length = 0; current = tree.start; draw(true);
    track("im_fault_finder_restart", { tree: tree.id });
  } }, "Start over");

  function choose(option) {
    if (!started) { started = true; track("im_fault_finder_start", { tree: tree.id }); }
    history.push(current);
    current = option.next;
    track("im_fault_finder_step", { tree: tree.id, node: current, step: history.length });
    draw(true);
  }

  function draw(focus) {
    const n = tree.nodes[current];
    stage.replaceChildren();
    back.hidden = history.length === 0;
    restart.hidden = history.length === 0;
    progress.textContent = n.outcome ? "Result" : `Step ${history.length + 1}`;
    if (n.outcome) {
      track("im_fault_finder_outcome", { tree: tree.id, outcome: current, steps: history.length });
      stage.append(
        h("p", { class: "im-eyebrow" }, n.unverified ? "Not verified" : "Probable cause · verify before acting"),
        h("h3", { class: "im-ff-outcome-title" }, n.title),
        n.summary ? h("p", {}, n.summary) : null,
        h("p", { class: "im-label" }, "Check, in this order"),
        h("ol", { class: "im-checks" }, n.checks.map((c) => h("li", {}, c))),
        n.safety ? warning(n.safety) : null,
        (n.sim || (n.links && n.links.length)) ? h("div", { class: "im-actions" },
          n.sim ? link(n.sim.href, n.sim.label, "im-btn im-btn-primary") : null,
          ...(n.links || []).map((l) => link(l.href, l.label, "im-btn im-btn-soft"))) : null
      );
      announce(live, `Result: ${n.title}`);
    } else {
      const qid = nextId("ff-q");
      stage.append(
        h("h3", { id: qid, class: "im-ff-question" }, n.q),
        n.help ? h("p", { class: "im-help" }, n.help) : null,
        h("div", { class: "im-options", role: "group", "aria-labelledby": qid },
          n.options.map((o) => h("button", { type: "button", class: "im-option", onclick: () => choose(o) }, o.label)))
      );
      if (history.length) announce(live, n.q);
    }
    if (focus) {
      // Question: focus its first answer. Outcome: focus the result region.
      const firstOption = stage.querySelector(".im-option");
      if (firstOption) firstOption.focus({ preventScroll: true });
      else stage.focus({ preventScroll: true });
      stage.scrollIntoView({ block: "nearest" });
    }
  }

  el.classList.add("im-card", "im-ff");
  el.setAttribute("role", "region");
  el.setAttribute("aria-labelledby", titleId);
  el.replaceChildren(
    h("p", { class: "im-eyebrow" }, "Guided fault finder"),
    h("h2", { id: titleId, class: "im-title" }, tree.title),
    tree.intro ? h("p", { class: "im-lead" }, tree.intro) : null,
    tree.safety ? warning(tree.safety) : null,
    progress, stage,
    h("div", { class: "im-ff-nav" }, back, restart),
    live
  );
  draw(false);
  return { choose: (i) => choose(tree.nodes[current].options[i]), get current() { return current; } };
}
