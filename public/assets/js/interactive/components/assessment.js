/* =========================================================
   Knowledge assessment (short check)
   Item: { type:"assessment", id, title, questions:[{ q, options:[…], answer, why }] }
   One question at a time, immediate explanation, score at the end.
   Answer positions are shuffled every time a question is drawn; the correct
   answer is tracked through the shuffle (shuffleOptions), never by position.
   Nothing is stored; progress tracking belongs to Phase 5 (owner decision).
========================================================= */

import { h, nextId, announce } from "./dom.js";
import { track } from "../track.js";

export function validateAssessment(a) {
  const errors = [];
  (a.questions || []).forEach((q, i) => {
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= (q.options || []).length) errors.push(`q${i + 1}: answer index out of range`);
    if (!q.why) errors.push(`q${i + 1}: explanation missing`);
    if (new Set(q.options || []).size !== (q.options || []).length) errors.push(`q${i + 1}: duplicate options`);
  });
  if (!a.questions || a.questions.length < 2) errors.push("needs at least 2 questions");
  return errors;
}

/**
 * Shuffle a question's options (Fisher–Yates) and map the correct answer to its new position.
 * rand: () => [0, 1), injectable for tests.
 */
export function shuffleOptions(q, rand = Math.random) {
  const order = q.options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer), order };
}

export function render(el, item, { rand = Math.random } = {}) {
  if (!item || item.type !== "assessment") throw new Error("assessment item expected");
  const errs = validateAssessment(item);
  if (errs.length) throw new Error(errs.join("; "));
  const titleId = nextId("as-title");
  const body = h("div", { class: "im-as-body" });
  const live = h("p", { class: "sr-only", "aria-live": "polite" });
  let score = 0;

  function drawQ(i) {
    const src = item.questions[i];
    const q = { ...src, ...shuffleOptions(src, rand) };
    const qid = nextId("as-q");
    const fb = h("div", { class: "im-cc-feedback" });
    let done = false;
    const opts = q.options.map((label, j) => h("button", { type: "button", class: "im-option", onclick: () => {
      if (done) return;
      done = true;
      const right = j === q.answer;
      if (right) score++;
      opts.forEach((b, k) => { b.setAttribute("aria-disabled", "true"); if (k === q.answer) b.classList.add("is-right"); else if (k === j) b.classList.add("is-wrong"); });
      const next = h("button", { type: "button", class: "im-btn im-btn-primary", onclick: () => (i + 1 < item.questions.length ? drawQ(i + 1) : drawEnd()) },
        i + 1 < item.questions.length ? "Next question →" : "See my score →");
      fb.replaceChildren(h("p", { class: right ? "im-good" : "im-bad" }, right ? "Correct. " : "Not quite. ", q.why), next);
      announce(live, right ? "Correct." : "Not quite.");
      next.focus();
    } }, label));
    body.replaceChildren(
      h("p", { class: "im-ff-progress" }, `Question ${i + 1} of ${item.questions.length}`),
      h("h3", { id: qid, class: "im-ff-question" }, q.q),
      h("div", { class: "im-options", role: "group", "aria-labelledby": qid }, opts), fb);
    if (i > 0) opts[0].focus();
  }

  function drawEnd() {
    const n = item.questions.length;
    track("im_assessment_complete", { quiz: item.id, score, total: n });
    const head = h("h3", { tabindex: "-1" }, `${score} of ${n} correct`);
    body.replaceChildren(head,
      h("p", {}, score === n ? "Solid. Try the simulator challenge next." : "Review the sections above, then try again."),
      h("button", { type: "button", class: "im-btn im-btn-ghost", onclick: () => { score = 0; drawQ(0); } }, "Try again"));
    head.focus();
  }

  el.classList.add("im-card", "im-as");
  el.setAttribute("role", "region");
  el.setAttribute("aria-labelledby", titleId);
  el.replaceChildren(h("p", { class: "im-eyebrow" }, "Check yourself"), h("h2", { id: titleId, class: "im-title" }, item.title), body, live);
  drawQ(0);
}
