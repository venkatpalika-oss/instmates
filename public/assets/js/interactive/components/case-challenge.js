/* =========================================================
   Progressive case-study challenge (guess, then reveal)
   Item: { type:"case-challenge", id, title, situation:[…], steps:[…], outcome }
   step: { prompt, evidence?:[…], options:[{ label, correct, feedback }] }
   outcome: { rootCause, actions:[…], lesson }
   The full written case stays on the page (static, indexable). This
   component adds the "what would you check first?" moment above it.
========================================================= */

import { h, nextId, announce } from "./dom.js";
import { track } from "../track.js";

export function validateCase(c) {
  const errors = [];
  if (!c.steps || !c.steps.length) errors.push("no steps");
  (c.steps || []).forEach((s, i) => {
    const right = (s.options || []).filter((o) => o.correct).length;
    if (right !== 1) errors.push(`step ${i + 1}: exactly one correct option required (found ${right})`);
    if ((s.options || []).some((o) => !o.feedback)) errors.push(`step ${i + 1}: every option needs feedback`);
  });
  if (!c.outcome || !c.outcome.rootCause) errors.push("outcome.rootCause missing");
  return errors;
}

export function render(el, item) {
  if (!item || item.type !== "case-challenge") throw new Error("case-challenge item expected");
  const errs = validateCase(item);
  if (errs.length) throw new Error(errs.join("; "));
  const titleId = nextId("cc-title");
  const body = h("div", { class: "im-cc-body" });
  const live = h("p", { class: "sr-only", "aria-live": "polite" });
  let firstTry = 0;

  function drawStep(i) {
    const s = item.steps[i];
    const qid = nextId("cc-q");
    const feedback = h("div", { class: "im-cc-feedback", "aria-live": "polite" });
    let answered = false;
    const opts = s.options.map((o) => h("button", { type: "button", class: "im-option", onclick: (e) => {
      if (answered && !o.correct) return;
      e.currentTarget.classList.add(o.correct ? "is-right" : "is-wrong");
      e.currentTarget.setAttribute("aria-disabled", "true");
      feedback.replaceChildren(h("p", { class: o.correct ? "im-good" : "im-bad" }, o.correct ? "Good call. " : "Not first. ", o.feedback));
      if (!answered) { answered = true; if (o.correct) firstTry++; track("im_case_answer", { case: item.id, step: i + 1, correct: o.correct ? 1 : 0 }); }
      if (o.correct) {
        opts.forEach((b) => b.setAttribute("aria-disabled", "true"));
        const next = h("button", { type: "button", class: "im-btn im-btn-primary", onclick: () => (i + 1 < item.steps.length ? drawStep(i + 1) : drawOutcome()) },
          i + 1 < item.steps.length ? "Next clue →" : "Reveal what they found →");
        feedback.appendChild(next);
        next.focus();
      }
    } }, o.label));
    body.replaceChildren(
      h("p", { class: "im-ff-progress" }, `Clue ${i + 1} of ${item.steps.length}`),
      s.evidence ? h("ul", { class: "im-evidence" }, s.evidence.map((e) => h("li", {}, e))) : null,
      h("h3", { id: qid, class: "im-ff-question" }, s.prompt),
      h("div", { class: "im-options", role: "group", "aria-labelledby": qid }, opts),
      feedback
    );
    if (i > 0) { announce(live, s.prompt); opts[0].focus(); }
  }

  function drawOutcome() {
    const o = item.outcome;
    track("im_case_complete", { case: item.id, first_try: firstTry, steps: item.steps.length });
    body.replaceChildren(
      h("p", { class: "im-eyebrow" }, "What the team found"),
      h("h3", {}, "Root cause"), h("p", {}, o.rootCause),
      o.actions ? h("ol", { class: "im-checks" }, o.actions.map((a) => h("li", {}, a))) : null,
      o.lesson ? h("p", { class: "im-lesson" }, h("strong", {}, "Lesson: "), o.lesson) : null,
      h("p", { class: "im-score" }, `You chose the right first check on ${firstTry} of ${item.steps.length} clues.`),
      h("button", { type: "button", class: "im-btn im-btn-ghost", onclick: () => { firstTry = 0; drawStep(0); } }, "Try again")
    );
    announce(live, "Root cause revealed");
    body.querySelector("h3").setAttribute("tabindex", "-1");
    body.querySelector("h3").focus();
  }

  el.classList.add("im-card", "im-cc");
  el.setAttribute("role", "region");
  el.setAttribute("aria-labelledby", titleId);
  el.replaceChildren(
    h("p", { class: "im-eyebrow" }, "Case challenge · what would you check first?"),
    h("h2", { id: titleId, class: "im-title" }, item.title),
    h("ul", { class: "im-evidence" }, item.situation.map((s) => h("li", {}, s))),
    body, live
  );
  drawStep(0);
}
