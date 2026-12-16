/* =========================================================
   Engineering calculators (data-driven)
   Item: { type:"calculator", id, title, intro, kind, defaults, notes?, safety? }
   kinds:
     "scaling"        LRV/URV ↔ mA ↔ % ↔ engineering value (both directions)
     "loop-voltage"   2-wire loop voltage budget at a chosen loop current
   Arithmetic is exported as pure functions; scaling reuses the reviewed
   simulator maths in /assets/js/simulations/linear.js.
========================================================= */

import { h, warning, nextId } from "./dom.js";
import { percentOfRange, toCurrent, fromCurrent, validateRange } from "../../simulations/linear.js";
import { track } from "../track.js";

export function fmt(x, digits = 3) {
  if (!Number.isFinite(x)) return "—";
  const r = Number(x.toFixed(digits));
  return (Object.is(r, -0) ? 0 : r).toLocaleString("en-US", { maximumFractionDigits: digits });
}

/** Scaling: from one known quantity to the other two. */
export function scaling({ lrv, urv, from, value }) {
  validateRange(lrv, urv);
  if (!Number.isFinite(value)) throw new RangeError("Enter a number.");
  let pv, ma, pct;
  if (from === "pv") { pv = value; pct = percentOfRange(pv, lrv, urv); ma = toCurrent(pv, lrv, urv); }
  else if (from === "ma") { ma = value; pv = fromCurrent(ma, lrv, urv); pct = (ma - 4) / 16 * 100; }
  else if (from === "pct") { pct = value; ma = 4 + pct * 0.16; pv = fromCurrent(ma, lrv, urv); }
  else throw new RangeError("Unknown input.");
  // NAMUR NE 43 bands are the common default; actual alarm levels are configurable per instrument.
  const band = ma < 3.6 ? "fault-low" : ma < 3.8 ? "under" : ma <= 20.5 ? (ma < 4 || ma > 20 ? "saturation" : "normal") : ma < 21 ? "over" : "fault-high";
  return { pv, ma, pct, band };
}

export const BAND_TEXT = Object.freeze({
  "normal": "Inside the 4–20 mA measuring range.",
  "saturation": "Slightly outside 4–20 mA but inside the usual 3.8–20.5 mA measuring band (NAMUR NE 43 default). Check whether the process is beyond the configured range.",
  "under": "Between 3.6 and 3.8 mA: below the usual measuring band. Many systems treat this as under-range or bad quality.",
  "over": "Between 20.5 and 21 mA: above the usual measuring band. Many systems treat this as over-range or bad quality.",
  "fault-low": "3.6 mA or less: in the NAMUR NE 43 failure-signal zone (or an open/unpowered loop at 0 mA). Investigate the loop or transmitter diagnostics, not the scaling.",
  "fault-high": "21 mA or more: in the NAMUR NE 43 failure-signal zone. Check transmitter diagnostics."
});

/** Loop voltage budget for a 2-wire transmitter. Resistances in Ω, length in m, r in Ω/km. */
export function loopVoltage({ supply, receiverOhm, lengthM, ohmPerKm, otherDropV, minTxV, currentMa }) {
  for (const [k, v] of Object.entries({ supply, receiverOhm, lengthM, ohmPerKm, otherDropV, minTxV, currentMa })) {
    if (!Number.isFinite(v) || v < 0) throw new RangeError(`${k} must be a number ≥ 0.`);
  }
  if (currentMa <= 0 || currentMa > 30) throw new RangeError("Loop current must be between 0 and 30 mA.");
  const i = currentMa / 1000;
  const cableOhm = 2 * lengthM * ohmPerKm / 1000; // out and back
  const totalOhm = receiverOhm + cableOhm;
  const atTx = supply - i * totalOhm - otherDropV;
  const margin = atTx - minTxV;
  const maxOhm = (supply - otherDropV - minTxV) / i;
  return { cableOhm, totalOhm, atTx, margin, maxOhm, ok: margin >= 0 };
}

function field(label, attrs, unit) {
  const id = nextId("calc");
  const input = h("input", { id, type: "number", inputmode: "decimal", step: "any", ...attrs });
  return { input, node: h("label", { for: id, class: "im-field" }, h("span", {}, label),
    h("span", { class: "im-input" }, input, unit ? h("span", { class: "im-unit" }, unit) : null)) };
}

function out(label) {
  const v = h("strong", { class: "im-out-value" }, "—");
  return { v, node: h("div", { class: "im-out" }, h("span", {}, label), v) };
}

function renderScaling(el, item, status) {
  const d = item.defaults;
  const lrv = field("Lower range value (LRV)", { value: d.lrv });
  const urv = field("Upper range value (URV)", { value: d.urv });
  const unitId = nextId("unit");
  const unit = h("input", { id: unitId, type: "text", value: d.unit, maxlength: "12", autocomplete: "off" });
  const fromId = nextId("from");
  const from = h("select", { id: fromId },
    h("option", { value: "ma" }, "Loop current (mA)"), h("option", { value: "pv" }, "Process value"), h("option", { value: "pct" }, "Percent of span"));
  from.value = d.from;
  const val = field("Known value", { value: d.value });
  const oPv = out("Process value"), oMa = out("Loop current"), oPct = out("Percent of span");
  const band = h("p", { class: "im-band", "aria-live": "polite" });
  const bar = h("div", { class: "im-bar", "aria-hidden": "true" }, h("span"));
  const formula = h("p", { class: "im-formula" });
  function calc() {
    try {
      const r = scaling({ lrv: +lrv.input.value, urv: +urv.input.value, from: from.value, value: +val.input.value });
      const u = unit.value.trim();
      oPv.v.textContent = `${fmt(r.pv)} ${u}`.trim(); oMa.v.textContent = `${fmt(r.ma)} mA`; oPct.v.textContent = `${fmt(r.pct, 2)} %`;
      bar.firstChild.style.width = `${Math.max(0, Math.min(100, r.pct))}%`;
      band.textContent = BAND_TEXT[r.band]; band.dataset.band = r.band;
      formula.textContent = `PV = (I − 4) ÷ 16 × (${fmt(+urv.input.value)} − ${fmt(+lrv.input.value)}) + ${fmt(+lrv.input.value)}`;
      status.textContent = ""; el.classList.remove("im-invalid");
    } catch (e) { status.textContent = e.message; el.classList.add("im-invalid"); for (const o of [oPv, oMa, oPct]) o.v.textContent = "—"; }
  }
  const form = h("form", { class: "im-calc-form", onsubmit: (e) => e.preventDefault(), oninput: calc, onchange: () => { calc(); track("im_calculator_use", { calc: item.id }); } },
    h("div", { class: "im-grid" }, lrv.node, urv.node,
      h("label", { for: unitId, class: "im-field" }, h("span", {}, "Unit"), h("span", { class: "im-input" }, unit)),
      h("label", { for: fromId, class: "im-field" }, h("span", {}, "I know the"), h("span", { class: "im-input" }, from)),
      val.node));
  el.append(form, h("div", { class: "im-outs", "aria-live": "polite" }, oMa.node, oPct.node, oPv.node), bar, band, formula);
  calc();
}

function renderLoop(el, item, status) {
  const d = item.defaults;
  const f = {
    supply: field("Supply voltage", { value: d.supply, min: 0 }, "V"),
    receiverOhm: field("Receiver input resistance", { value: d.receiverOhm, min: 0 }, "Ω"),
    lengthM: field("Cable length (one way)", { value: d.lengthM, min: 0 }, "m"),
    ohmPerKm: field("Conductor resistance", { value: d.ohmPerKm, min: 0 }, "Ω/km"),
    otherDropV: field("Other series drops (barrier, indicator)", { value: d.otherDropV, min: 0 }, "V"),
    minTxV: field("Transmitter minimum voltage (datasheet)", { value: d.minTxV, min: 0 }, "V"),
    currentMa: field("Check at loop current", { value: d.currentMa, min: 0, max: 30 }, "mA")
  };
  const oTx = out("Voltage at transmitter"), oMargin = out("Margin"), oCable = out("Cable resistance (loop)"), oMax = out("Max total loop resistance");
  const verdict = h("p", { class: "im-band", "aria-live": "polite" });
  function calc() {
    try {
      const r = loopVoltage(Object.fromEntries(Object.entries(f).map(([k, x]) => [k, +x.input.value])));
      oTx.v.textContent = `${fmt(r.atTx, 2)} V`; oMargin.v.textContent = `${fmt(r.margin, 2)} V`;
      oCable.v.textContent = `${fmt(r.cableOhm, 1)} Ω`; oMax.v.textContent = `${fmt(r.maxOhm, 0)} Ω`;
      verdict.dataset.band = r.ok ? "normal" : "fault-low";
      verdict.textContent = r.ok
        ? `OK: ${fmt(r.margin, 2)} V above the transmitter minimum at ${fmt(+f.currentMa.input.value)} mA.`
        : `Not enough voltage: the transmitter is ${fmt(-r.margin, 2)} V short at ${fmt(+f.currentMa.input.value)} mA. The output may not reach the upper range or alarm current.`;
      status.textContent = ""; el.classList.remove("im-invalid");
    } catch (e) { status.textContent = e.message; el.classList.add("im-invalid"); verdict.textContent = ""; }
  }
  const form = h("form", { class: "im-calc-form", onsubmit: (e) => e.preventDefault(), oninput: calc, onchange: () => { calc(); track("im_calculator_use", { calc: item.id }); } },
    h("div", { class: "im-grid" }, Object.values(f).map((x) => x.node)));
  el.append(form, h("div", { class: "im-outs", "aria-live": "polite" }, oTx.node, oMargin.node, oCable.node, oMax.node), verdict);
  calc();
}

export function render(el, item) {
  if (!item || item.type !== "calculator") throw new Error("calculator item expected");
  const titleId = nextId("calc-title");
  const status = h("p", { class: "im-error", role: "alert" });
  el.classList.add("im-card", "im-calc");
  el.setAttribute("role", "region");
  el.setAttribute("aria-labelledby", titleId);
  el.replaceChildren(h("p", { class: "im-eyebrow" }, "Calculator"), h("h2", { id: titleId, class: "im-title" }, item.title),
    item.intro ? h("p", { class: "im-lead" }, item.intro) : null);
  if (item.kind === "scaling") renderScaling(el, item, status);
  else if (item.kind === "loop-voltage") renderLoop(el, item, status);
  else throw new Error(`unknown calculator kind "${item.kind}"`);
  el.append(status);
  if (item.notes) el.append(h("ul", { class: "im-notes" }, item.notes.map((n) => h("li", {}, n))));
  if (item.safety) el.append(warning(item.safety));
}
