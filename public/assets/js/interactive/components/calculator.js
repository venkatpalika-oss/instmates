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
  return { pv, ma, pct, band: ne43Region(ma) };
}

/**
 * NAMUR NE 43 default signal regions. Actual alarm levels and directions are
 * configurable per instrument, and the PLC/DCS applies its own thresholds.
 * A current in a failure-signal region is a symptom, not proof of a device failure.
 */
export function ne43Region(ma) {
  if (!Number.isFinite(ma)) throw new RangeError("Enter a number.");
  if (ma < 0) return "negative";
  if (ma === 0) return "no-current";
  if (ma <= 3.6) return "failure-low";
  if (ma < 3.8) return "transition-low";
  if (ma < 4) return "underrange";
  if (ma <= 20) return "normal";
  if (ma <= 20.5) return "overrange";
  if (ma < 21) return "transition-high";
  return "failure-high";
}

export const BAND_TEXT = Object.freeze({
  "negative": "Below 0 mA: not a possible loop current. Check the value and the configured range.",
  "no-current": "0 mA: no current is flowing. Possible causes include an open circuit, loop supply failure, incorrect polarity, a failed transmitter, or a barrier or isolator fault. This is not a scaling problem.",
  "failure-low": "3.6 mA or less: NAMUR NE 43 failure-signal region (low). A transmitter set to fail low may be reporting a detected fault, but low supply voltage or a wiring fault can also cause this. Read the transmitter diagnostics before concluding.",
  "transition-low": "Between 3.6 and 3.8 mA: NE 43 transition region. Neither valid measurement nor a defined failure signal. Investigate.",
  "underrange": "Between 3.8 and 4 mA: NE 43 underrange. Still measurement information: the process is below the lower range value.",
  "normal": "Inside the 4–20 mA normal measuring range.",
  "overrange": "Between 20 and 20.5 mA: NE 43 overrange. Still measurement information: the process is above the upper range value.",
  "transition-high": "Between 20.5 and 21 mA: NE 43 transition region. Neither valid measurement nor a defined failure signal. Investigate.",
  "failure-high": "21 mA or more: NAMUR NE 43 failure-signal region (high). A transmitter set to fail high may be reporting a detected fault, but a short that bypasses the transmitter can also cause this. Read the transmitter diagnostics before concluding."
});

/** Margins within this many volts of zero are reported as zero margin (never as healthy). */
export const ZERO_MARGIN_V = 1e-6;

/**
 * Loop voltage budget for a 2-wire transmitter. Resistances in Ω, length in m, r in Ω/km.
 * Model: V_tx = supply − I × (receiver + 2 × length × r) − other series drops.
 * status: "ok" (positive margin), "zero-margin" (no margin: not a healthy design),
 *         "insufficient" (the transmitter cannot drive this current).
 */
export function loopVoltage({ supply, receiverOhm, lengthM, ohmPerKm, otherDropV, minTxV, currentMa }) {
  for (const [k, v] of Object.entries({ supply, receiverOhm, lengthM, ohmPerKm, otherDropV, minTxV, currentMa })) {
    if (typeof v !== "number" || !Number.isFinite(v)) throw new RangeError(`${k} must be a number.`);
    if (v < 0) throw new RangeError(`${k} must not be negative.`);
  }
  if (supply <= 0) throw new RangeError("Supply voltage must be greater than 0 V.");
  if (currentMa <= 0 || currentMa > 30) throw new RangeError("Loop current must be greater than 0 and at most 30 mA.");
  if (lengthM > 100000) throw new RangeError("Cable length must be at most 100 km.");
  const i = currentMa / 1000;
  const cableOhm = 2 * lengthM * ohmPerKm / 1000; // out and back
  const totalOhm = receiverOhm + cableOhm;
  const atTx = supply - i * totalOhm - otherDropV;
  const margin = atTx - minTxV;
  const maxOhm = (supply - otherDropV - minTxV) / i;
  const status = margin > ZERO_MARGIN_V ? "ok" : margin >= -ZERO_MARGIN_V ? "zero-margin" : "insufficient";
  return { cableOhm, totalOhm, atTx, margin, maxOhm, status, ok: status === "ok" };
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
    ohmPerKm: field("Conductor resistance (illustrative default: use cable datasheet)", { value: d.ohmPerKm, min: 0 }, "Ω/km"),
    otherDropV: field("Other series drops (barrier, indicator)", { value: d.otherDropV, min: 0 }, "V"),
    minTxV: field("Transmitter minimum voltage (illustrative default: use transmitter datasheet)", { value: d.minTxV, min: 0 }, "V"),
    currentMa: field("Check at loop current", { value: d.currentMa, min: 0, max: 30 }, "mA")
  };
  const oTx = out("Voltage at transmitter"), oMargin = out("Margin"), oCable = out("Cable resistance (loop)"), oMax = out("Max total loop resistance");
  const verdict = h("p", { class: "im-band", "aria-live": "polite" });
  function calc() {
    try {
      const r = loopVoltage(Object.fromEntries(Object.entries(f).map(([k, x]) => [k, +x.input.value])));
      oTx.v.textContent = `${fmt(r.atTx, 2)} V`; oMargin.v.textContent = `${fmt(r.margin, 2)} V`;
      oCable.v.textContent = `${fmt(r.cableOhm, 1)} Ω`; oMax.v.textContent = `${fmt(r.maxOhm, 0)} Ω`;
      const at = fmt(+f.currentMa.input.value);
      verdict.dataset.band = r.status === "ok" ? "normal" : r.status === "zero-margin" ? "transition-low" : "failure-low";
      verdict.dataset.status = r.status;
      verdict.textContent = r.status === "ok"
        ? `${fmt(r.margin, 2)} V above the entered transmitter minimum at ${at} mA. Confirm the margin against your design standard and the actual datasheets.`
        : r.status === "zero-margin"
          ? `Zero margin at ${at} mA: the transmitter would be exactly at its minimum voltage. This is not a healthy design; supply tolerance, temperature and ageing leave no reserve.`
          : `Insufficient compliance voltage: the transmitter is ${fmt(-r.margin, 2)} V short at ${at} mA. It cannot drive this current, so the reading may not reach the upper range or the high alarm current.`;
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
