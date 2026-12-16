/* =========================================================
   Pilot module data: 4–20 mA signals and loops
   Rendered by /assets/js/interactive/components/*.
   Content rules (docs/26 §3): generic loop logic only, consistent with the
   reviewed simulator model (simulations/loop-model.js); no manufacturer
   fault codes; wiring work always carries the isolation warning.
   Status: technical content to be reviewed by the owner before merge
   (see docs/27 "Review required").
========================================================= */

const BASE = "/knowledge/field/signals/4-20ma";
const SIM = "/simulations/4-20ma-loop/";
const WORK_SAFELY = "Follow your site's permit, isolation and hazardous-area rules. In a hazardous area use only approved test equipment, and only intrinsically safe methods on intrinsically safe loops. Measure loop current in series only with an approved method (test terminals, a series meter or a clamp-on mA meter), and never measure resistance on an energized loop.";
const LIVE_LOOP = "Before you open, short, force or simulate this loop, agree it with operations: the reading may feed control, interlocks or alarms. Safety instrumented system (SIS) loops need the site's authorized bypass procedure. Record every output force, simulation and maintenance override and remove it before handing the loop back. Do not change an operating process just to test an instrument.";

const data = {

  /* ------------------------------------------------ fault finder
     Outcomes give PROBABLE causes and verification steps, not verdicts.
     Every question that needs evidence the technician may not have offers a
     "can't confirm" option leading to "out-unverified". */
  "tree-troubleshoot": {
    type: "fault-finder",
    id: "tree-troubleshoot",
    title: "Find the fault in a 4–20 mA loop",
    intro: "Answer one question at a time. Start from what you actually measure in the loop, not from the DCS value. Results are probable causes with checks to verify them, not a final diagnosis.",
    safety: `${WORK_SAFELY} ${LIVE_LOOP}`,
    start: "current",
    nodes: {
      current: {
        q: "What loop current do you measure?",
        help: "Measure in series at the transmitter or marshalling test terminals with a calibrated meter. Ranges follow the NAMUR NE 43 defaults; your instruments may be configured differently.",
        options: [
          { label: "About 0 mA (no current)", next: "zero-supply" },
          { label: "Steady at about 4 mA", next: "four-process" },
          { label: "Steady at about 20 mA", next: "twenty-process" },
          { label: "Steady at another value and not following the process", next: "frozen-fixed" },
          { label: "Above 0 but 3.6 mA or lower", next: "alarm-low" },
          { label: "21 mA or higher", next: "alarm-high" },
          { label: "Between 3.6 and 3.8 mA, or between 20.5 and 21 mA", next: "out-transition" },
          { label: "Changes with the process, but jumps or drifts", next: "unstable" },
          { label: "Changes with the process and looks right, but the DCS value is wrong", next: "dcs-raw" },
          { label: "Follows the process, but with a constant or growing error", next: "offset-type" }
        ]
      },

      /* ---- 0 mA ---- */
      "zero-supply": {
        q: "Is loop supply voltage present for this loop?",
        help: "Check the external supply output, or the loop-power status of the input channel if the card powers the loop.",
        options: [
          { label: "No", next: "out-supply" },
          { label: "Yes, the supply is healthy", next: "zero-tx-voltage" },
          { label: "I can't confirm it", next: "out-unverified" }
        ]
      },
      "zero-tx-voltage": {
        q: "With the loop connected, what voltage is across the transmitter terminals?",
        help: "Measure voltage (not resistance) with the loop energized, under your site procedure.",
        options: [
          { label: "About 0 V", next: "out-open" },
          { label: "Close to the full supply voltage", next: "out-zero-at-tx" },
          { label: "Not measured, or I'm not sure", next: "out-unverified" }
        ]
      },
      "out-supply": {
        outcome: true,
        title: "Probable cause: loop supply lost",
        summary: "With no supply voltage the transmitter cannot drive any current, so the loop reads 0 mA and the DCS shows bad quality.",
        checks: [
          "Check the supply output, its fuse or breaker, and whether other loops on the same supply are also at 0 mA.",
          "If the analog input card powers the loop, check the card's loop-power status in the DCS diagnostics.",
          "Restore the supply under your site procedure, then confirm the loop current at the transmitter."
        ],
        safety: WORK_SAFELY,
        sim: { href: `${SIM}#fault=open`, label: "See 0 mA in the simulator" },
        links: [{ href: `${BASE}/loop-wiring/`, label: "Loop wiring" }]
      },
      "out-open": {
        outcome: true,
        title: "Probable cause: open point between the supply and the transmitter",
        summary: "Supply present but almost no voltage reaches the transmitter: the series path is probably broken before it, at a fuse, terminal, barrier or isolator, or in the cable.",
        checks: [
          "Work outward from the supply: marshalling fuse and terminals, barrier or isolator, field junction box, transmitter terminals.",
          "Measure voltage across each section with the loop energized: an open point shows the full supply voltage across it.",
          "A failed barrier or isolator can stop the current while its input side looks healthy: check its status indication and voltages against its datasheet.",
          "Check continuity only with the loop isolated and disconnected under your site procedure."
        ],
        safety: WORK_SAFELY,
        sim: { href: `${SIM}#fault=open`, label: "Try the open-loop fault" },
        links: [{ href: `${BASE}/loop-wiring/`, label: "Loop wiring" }, { href: `${BASE}/diagnostics/`, label: "Diagnostics" }]
      },
      "out-zero-at-tx": {
        outcome: true,
        title: "Probable causes: polarity, the transmitter, or an open on the return side",
        summary: "Voltage reaches the transmitter but no current flows. Likely causes are reversed polarity, a failed transmitter, or an open in the return path (back through the receiver to the supply).",
        checks: [
          "Check the transmitter polarity against the terminal drawing, especially after maintenance. Many 2-wire transmitters pass no current when reversed.",
          "Check the return path: receiver input, marshalling terminals and any barrier channel on the return side.",
          "Check the transmitter's local display or HART communication; no display and no communication with correct polarity points to the transmitter.",
          "Confirm with a known-good transmitter or a loop calibrator in simulate mode only under your procedure, before replacing anything."
        ],
        safety: WORK_SAFELY,
        links: [{ href: `${BASE}/loop-wiring/`, label: "Loop wiring" }]
      },

      /* ---- steady 4 mA ---- */
      "four-process": {
        q: "Is the process really at or below the lower range value (LRV)?",
        help: "Compare with a local gauge or another independent measurement.",
        options: [
          { label: "Yes, the process is at or below LRV", next: "out-valid-lrv" },
          { label: "No", next: "four-fixed" },
          { label: "I can't confirm the process value", next: "out-unverified" }
        ]
      },
      "out-valid-lrv": {
        outcome: true,
        title: "Probably a valid 4 mA at the lower range value",
        summary: "4 mA is a live-zero signal: it means 0% of range, not a fault. If the independent reading agrees, the loop is probably working.",
        checks: [
          "Confirm the transmitter LRV matches what operations expect as 0%.",
          "Check that the reading responds when the process genuinely changes in normal operation.",
          "If 0% should not be possible in normal operation, review the range with process engineering, not the loop."
        ],
        links: [{ href: `${BASE}/live-zero/`, label: "Live zero explained" }]
      },
      "four-fixed": {
        q: "Is the transmitter output fixed (loop test, simulation or fixed-current mode)?",
        help: "Check the local display or HART status. Do not change the process to find out.",
        options: [
          { label: "Yes, the output is fixed", next: "out-fixed" },
          { label: "No, it is in normal measurement mode", next: "out-no-process" },
          { label: "I can't check the mode", next: "out-unverified" }
        ]
      },
      "out-fixed": {
        outcome: true,
        title: "Transmitter output is fixed",
        summary: "A transmitter left in loop-test, simulation or fixed-current mode holds a constant current whatever the process does.",
        checks: [
          "Agree with operations before returning the output to normal: the reading will jump to the real process value.",
          "Return the output to normal (measurement) mode through the local interface or HART.",
          "Find out who placed it in test mode and close that work properly, including any related override.",
          "Confirm the reading now agrees with an independent process measurement."
        ],
        safety: LIVE_LOOP,
        sim: { href: `${SIM}#fault=stuck`, label: "Try the stuck-output fault" }
      },
      "out-no-process": {
        outcome: true,
        title: "Probable cause: process not reaching the sensor, or the range",
        summary: "A transmitter in normal mode reading 0% while the process is higher is probably not seeing the process, or is ranged differently from what you expect.",
        checks: [
          "Check the process isolation valve and manifold valve positions.",
          "On pressure and DP transmitters, check the impulse lines for plugging, freezing or trapped gas or liquid.",
          "Compare the transmitter's own process reading (local display or HART) with a local gauge.",
          "Check the configured LRV, URV and units against the loop sheet.",
          "Only suspect the sensor after the process connection and range are proven."
        ],
        safety: WORK_SAFELY,
        links: [{ href: `${BASE}/case-study/`, label: "Case: stuck at 4 mA" }, { href: "/knowledge/field/pressure/impulse-lines/", label: "Impulse lines" }]
      },

      /* ---- steady 20 mA ---- */
      "twenty-process": {
        q: "Is the process really at or above the upper range value (URV)?",
        help: "Compare with a local gauge or another independent measurement.",
        options: [
          { label: "Yes, the process is at or above URV", next: "out-valid-urv" },
          { label: "No", next: "twenty-fixed" },
          { label: "I can't confirm the process value", next: "out-unverified" }
        ]
      },
      "out-valid-urv": {
        outcome: true,
        title: "Probably a valid signal at or above the upper range value",
        summary: "The transmitter is probably reporting 100% (or overrange up to about 20.5 mA). If the independent reading agrees, the loop is not the problem.",
        checks: [
          "Confirm the URV is right for the operating range.",
          "If the process regularly exceeds URV, ask whether the range needs to change."
        ]
      },
      "twenty-fixed": {
        q: "Is the transmitter output fixed (loop test, simulation or fixed-current mode)?",
        help: "Check the local display or HART status. Do not change the process to find out.",
        options: [
          { label: "Yes, the output is fixed", next: "out-fixed" },
          { label: "No, it is in normal measurement mode", next: "out-high-cause" },
          { label: "I can't check the mode", next: "out-unverified" }
        ]
      },
      "out-high-cause": {
        outcome: true,
        title: "Probable cause: range or process connection",
        summary: "A transmitter in normal mode at 20 mA while the process is lower is probably seeing a wrong range or a wrong pressure at its sensor.",
        checks: [
          "Compare the configured LRV/URV and units with the datasheet or loop sheet.",
          "On DP transmitters, check the low-pressure (reference) side: a blocked, empty or vented low-side impulse line can drive the reading high.",
          "Check manifold valve positions after maintenance (equalizing and isolation valves).",
          "Compare the transmitter's own process reading (local display or HART) with an independent gauge."
        ],
        safety: WORK_SAFELY,
        links: [{ href: `${BASE}/scaling-calculation/`, label: "Scaling and range" }, { href: "/knowledge/field/pressure/manifold-valves/", label: "Manifold valves" }]
      },

      /* ---- frozen at any value ---- */
      "frozen-fixed": {
        q: "Is the transmitter output fixed (loop test, simulation or fixed-current mode)?",
        help: "Check the local display or HART status.",
        options: [
          { label: "Yes, the output is fixed", next: "out-fixed" },
          { label: "No, it is in normal measurement mode", next: "out-frozen" },
          { label: "I can't check the mode", next: "out-unverified" }
        ]
      },
      "out-frozen": {
        outcome: true,
        title: "Probable cause: frozen process connection",
        summary: "A transmitter in normal mode whose reading no longer follows the process is probably seeing trapped pressure. A plugged or frozen impulse line can hold the reading at whatever value it had when it blocked, anywhere in the range, not only at 4 mA.",
        checks: [
          "Compare the transmitter's own process reading with an independent gauge on the process side of the isolation valve.",
          "Check the impulse lines and manifold for plugging, freezing (check heat tracing) or a closed valve.",
          "Check that damping is not set extremely high.",
          "Clear a blocked impulse line only under your site procedure: trapped pressure and process fluid can be released."
        ],
        safety: WORK_SAFELY,
        links: [{ href: "/knowledge/field/pressure/impulse-lines/", label: "Impulse lines" }, { href: `${BASE}/case-study/`, label: "Case: stuck at 4 mA" }]
      },

      /* ---- NE 43 failure-signal and transition regions ---- */
      "alarm-low": {
        q: "Do the transmitter diagnostics (local display or HART) report a device or sensor fault?",
        help: "A current in the low failure-signal region is a symptom. The transmitter may be reporting a fault, or the loop may be holding the current down.",
        options: [
          { label: "Yes, a device or sensor fault is reported", next: "out-device-fault" },
          { label: "No fault is reported", next: "out-low-loop" },
          { label: "I can't read the diagnostics", next: "out-unverified" }
        ]
      },
      "alarm-high": {
        q: "Do the transmitter diagnostics (local display or HART) report a device or sensor fault?",
        help: "A current in the high failure-signal region is a symptom. The transmitter may be reporting a fault, or something may be bypassing it.",
        options: [
          { label: "Yes, a device or sensor fault is reported", next: "out-device-fault" },
          { label: "No fault is reported", next: "out-high-loop" },
          { label: "I can't read the diagnostics", next: "out-unverified" }
        ]
      },
      "out-device-fault": {
        outcome: true,
        title: "Probable cause: the transmitter is reporting a detected fault",
        summary: "The diagnostics and the failure-signal current agree, so the transmitter is probably signalling a fault it has detected. The fault may be in the sensor or its wiring rather than the transmitter electronics.",
        checks: [
          "Record the diagnostic message and follow the manufacturer's guidance for it.",
          "Check the sensor connection (for example RTD or thermocouple wiring into a temperature transmitter) before replacing the transmitter.",
          "Check the configured alarm direction and levels against the loop sheet.",
          "After repair, confirm the current returns to the measuring range and agrees with an independent reading."
        ],
        safety: `${WORK_SAFELY} ${LIVE_LOOP}`,
        links: [{ href: `${BASE}/live-zero/`, label: "Live zero and NAMUR NE 43" }]
      },
      "out-low-loop": {
        outcome: true,
        title: "Probable causes: supply, connection or leakage holding the current low",
        summary: "A low current without a reported device fault does not prove a transmitter failure. Check what in the loop could be limiting or diverting the current.",
        checks: [
          "Measure the voltage at the transmitter terminals and compare it with the datasheet minimum.",
          "Look for a high-resistance or intermittent connection at terminals, the junction box or the barrier.",
          "Look for leakage that diverts current around the receiver (water ingress, damaged insulation, a terminal bridged to earth).",
          "Compare the current at the transmitter with the current at the input card: a difference points to leakage between them.",
          "Check the configured alarm levels: the transmitter may be set to a non-default low level."
        ],
        safety: WORK_SAFELY,
        links: [{ href: `${BASE}/diagnostics/`, label: "Diagnostics and NE 43 regions" }]
      },
      "out-high-loop": {
        outcome: true,
        title: "Probable causes: a short bypassing the transmitter, another source, or configuration",
        summary: "A high current without a reported device fault does not prove a transmitter failure. A short between the field wires bypasses the transmitter; the current is then set by the supply voltage, the loop resistance and any current limiting, and is often well above 21 mA.",
        checks: [
          "Measure the current at the transmitter and at the input card: a short between them gives a higher current at the card side.",
          "Inspect the cable and junction box for a short between the conductors (moisture, damage, a stray strand).",
          "Check that a separately powered transmitter with an active output is not wired to an active (loop-powered) input, which puts two sources in the loop.",
          "Check the configured alarm and saturation levels against the loop sheet."
        ],
        safety: WORK_SAFELY,
        links: [{ href: `${BASE}/diagnostics/`, label: "Diagnostics and NE 43 regions" }]
      },
      "out-transition": {
        outcome: true,
        title: "Current in an NE 43 transition region: investigate",
        summary: "3.6–3.8 mA and 20.5–21 mA are neither valid measurement nor defined failure signals under the NE 43 defaults. The cause cannot be identified from the current alone.",
        checks: [
          "Compare with an independent process reading: is the process far outside the range?",
          "Read the transmitter diagnostics and its configured saturation and alarm levels.",
          "Measure the voltage at the transmitter terminals: a short voltage budget can hold the current below the level the transmitter is trying to drive.",
          "Check how the PLC/DCS treats this current (bad quality, clamping or alarm)."
        ],
        safety: WORK_SAFELY,
        links: [{ href: `${BASE}/diagnostics/`, label: "Diagnostics and NE 43 regions" }, { href: `${BASE}/loop-resistance/`, label: "Loop voltage calculator" }]
      },

      /* ---- unstable ---- */
      unstable: {
        q: "Does the process itself fluctuate the same way (check a local gauge or a second measurement)?",
        options: [
          { label: "Yes, the process really moves", next: "out-real-process" },
          { label: "No, the process is steady", next: "out-noise" },
          { label: "I can't confirm it", next: "out-unverified" }
        ]
      },
      "out-real-process": {
        outcome: true,
        title: "Probably real process variation",
        summary: "The loop is probably passing on what the process does. The fix is in the process or the measurement point, not the wiring.",
        checks: [
          "Check for pump pulsation, two-phase flow or turbulence near the tapping point.",
          "Consider transmitter damping or a snubber only after the cause is understood; heavy damping hides real changes and slows control."
        ]
      },
      "out-noise": {
        outcome: true,
        title: "Probable cause: electrical noise or a poor connection",
        summary: "A steady process with a jumping signal points to the loop: connections, cable routing, shielding or interference.",
        checks: [
          "Tighten and inspect terminals at the transmitter, junction box and marshalling; look for corrosion or moisture.",
          "Check that the shield and earthing are terminated as shown on the approved installation drawings. The right arrangement depends on the EMC requirements, the hazardous-area design and the manufacturer's recommendations; do not change it on a general rule.",
          "Check routing: keep the signal cable away from VFD output and power cables.",
          "Check supply ripple and whether other loops on the same supply also fluctuate.",
          "Look for an unintended second earth connection on the loop (for example at an indicator or a separately powered device)."
        ],
        safety: WORK_SAFELY,
        links: [{ href: "/knowledge/field/wiring-grounding/", label: "Wiring and grounding" }]
      },

      /* ---- DCS mismatch ---- */
      "dcs-raw": {
        q: "Does the raw input value in the DCS (mA, % or counts) match your field measurement?",
        help: "Open the channel diagnostics or input faceplate and compare it with the current you measured.",
        options: [
          { label: "Yes, raw input matches", next: "out-scaling" },
          { label: "No, the raw input is different", next: "out-input-path" },
          { label: "I can't see the raw input", next: "out-unverified" }
        ]
      },
      "out-scaling": {
        outcome: true,
        title: "Probable cause: scaling or configuration in the DCS",
        summary: "The current probably arrives correctly, so the conversion to engineering units is the likely problem.",
        checks: [
          "Compare the DCS 4 mA and 20 mA values with the transmitter LRV and URV.",
          "Check the units (for example bar against kPa) and the decimal places.",
          "For DP flow, check what the current represents: if the transmitter output is differential pressure, the DCS must apply square-root extraction; if the transmitter already outputs calculated flow, the DCS must not apply it again.",
          "Check that the tag is mapped to the right channel."
        ],
        sim: { href: `${SIM}#fault=scaling`, label: "Try the scaling fault" },
        links: [{ href: `${BASE}/scaling-calculation/`, label: "Scaling calculator" }]
      },
      "out-input-path": {
        outcome: true,
        title: "Probable cause: between the field and the input card",
        summary: "The current leaving the field is probably not the current the card measures.",
        checks: [
          "Check that the input type matches the wiring: an active (loop-powered) input powers a 2-wire transmitter directly; a passive input needs an external loop supply in series with a 2-wire transmitter.",
          "For a separately powered (4-wire) transmitter: an active current output goes to a passive input; a passive current output needs loop power from an active input or an external supply. Follow the manufacturer's terminal drawings.",
          "Look for a leakage path or short across the input (for example a damaged marshalling cable or a terminal bridged to earth).",
          "Look for an unintended second earth on the loop creating a ground loop between panels.",
          "Check the card and channel status in the DCS diagnostics."
        ],
        safety: WORK_SAFELY,
        sim: { href: `${SIM}#fault=short`, label: "Try the input-bypass fault" }
      },

      /* ---- offset ---- */
      "offset-type": {
        q: "How does the error behave across the range?",
        help: "Compare at three points, for example 0%, 50% and 100%, against a trusted reference, using a test input or normal process changes. Do not move the operating process just to test.",
        options: [
          { label: "Same error at every point", next: "out-zero" },
          { label: "Error grows towards the top of the range", next: "out-span" },
          { label: "I don't have enough points to tell", next: "out-unverified" }
        ]
      },
      "out-zero": {
        outcome: true,
        title: "Probable cause: zero shift",
        summary: "A constant offset across the range points to a zero error in the transmitter or its process connection.",
        checks: [
          "For pressure and DP: check for liquid or gas in impulse lines and the effect of mounting position.",
          "Compare with a trusted reference at the lower range value before any trim.",
          "Trim zero only under your calibration procedure, then verify at several points."
        ],
        sim: { href: `${SIM}#fault=zero`, label: "Try the zero-shift fault" },
        links: [{ href: `${BASE}/calibration/`, label: "Calibration procedure" }]
      },
      "out-span": {
        outcome: true,
        title: "Probable cause: span (gain) error",
        summary: "An error that grows with the signal points to the span: wrong URV, a sensor trim problem or a mismatched range.",
        checks: [
          "Check the configured URV against the loop sheet.",
          "Verify at LRV, mid-range and URV against a trusted reference.",
          "Re-calibrate the span only under your calibration procedure."
        ],
        sim: { href: `${SIM}#fault=span`, label: "Try the span-error fault" },
        links: [{ href: `${BASE}/calibration/`, label: "Calibration procedure" }]
      },

      /* ---- not verified ---- */
      "out-unverified": {
        outcome: true,
        unverified: true,
        title: "Not enough evidence yet: cause not verified",
        summary: "The cause cannot be narrowed down without this measurement. Do not replace equipment or change configuration on a guess.",
        checks: [
          "Collect the missing evidence: loop current in series, voltage at the supply and at the transmitter terminals, the transmitter's local or HART status, and an independent process reading.",
          "Record what you measured, where and when, so the next person can continue.",
          "Restart the fault finder with the new measurements."
        ],
        safety: `${WORK_SAFELY} ${LIVE_LOOP}`
      }
    }
  },

  /* ------------------------------------------------ hotspot diagram */
  "loop-diagram": {
    type: "hotspots",
    id: "loop-diagram",
    title: "Explore a 2-wire 4–20 mA loop",
    intro: "One series circuit: the same current flows through the supply, every terminal, the cable, the transmitter and the receiver. Select a numbered point to see how each part fails and what to measure.",
    viewBox: "0 0 800 340",
    caption: "Functional series diagram of a loop-powered (2-wire) transmitter with an external loop supply and a passive input; arrows show conventional current. With an active (loop-powered) input card, the supply is inside the card. Not a wiring schematic: follow your loop drawings, the manufacturer's terminal drawings and site standards.",
    svg: `
<defs>
  <marker id="im-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#c98a10"/></marker>
</defs>
<g font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="13" fill="#0b3c5d">
  <path d="M420 20 V325" stroke="#9fb3c6" stroke-dasharray="4 6"/>
  <text x="210" y="332" text-anchor="middle" font-size="11" fill="#4a5a6a">control room / marshalling</text>
  <text x="610" y="332" text-anchor="middle" font-size="11" fill="#4a5a6a">field</text>
  <path d="M110 120 V70 H272" fill="none" stroke="#c0392b" stroke-width="3"/>
  <path d="M328 70 H660 V110" fill="none" stroke="#c0392b" stroke-width="3"/>
  <path d="M660 210 V250 H328" fill="none" stroke="#1d1d1d" stroke-width="3"/>
  <path d="M272 250 H232" fill="none" stroke="#1d1d1d" stroke-width="3"/>
  <path d="M168 250 H110 V200" fill="none" stroke="#1d1d1d" stroke-width="3"/>
  <path d="M190 62 H240" stroke="#c98a10" stroke-width="2" marker-end="url(#im-arrow)"/>
  <path d="M470 62 H520" stroke="#c98a10" stroke-width="2" marker-end="url(#im-arrow)"/>
  <path d="M672 130 V190" stroke="#c98a10" stroke-width="2" marker-end="url(#im-arrow)"/>
  <path d="M520 262 H470" stroke="#c98a10" stroke-width="2" marker-end="url(#im-arrow)"/>
  <path d="M100 230 V200" stroke="#c98a10" stroke-width="2" marker-end="url(#im-arrow)"/>
  <rect x="60" y="120" width="100" height="80" rx="8" fill="#e8f0f7" stroke="#0b3c5d" stroke-width="2"/>
  <text x="110" y="148" text-anchor="middle" font-weight="700">Loop supply</text>
  <text x="110" y="166" text-anchor="middle" font-size="11">24 V DC (typ.)</text>
  <text x="110" y="184" text-anchor="middle" font-size="11">+ top · − bottom</text>
  <rect x="150" y="220" width="100" height="70" rx="8" fill="#e8f0f7" stroke="#0b3c5d" stroke-width="2"/>
  <rect x="168" y="240" width="64" height="20" rx="3" fill="#fff" stroke="#0b3c5d"/>
  <text x="200" y="255" text-anchor="middle" font-size="11">250 Ω</text>
  <text x="200" y="280" text-anchor="middle" font-size="11">PLC/DCS input</text>
  <rect x="272" y="40" width="56" height="240" rx="8" fill="#fff" stroke="#0b3c5d" stroke-width="2" stroke-dasharray="6 4"/>
  <rect x="282" y="62" width="36" height="16" rx="3" fill="#fdf3df" stroke="#0b3c5d"/>
  <text x="300" y="104" text-anchor="middle" font-size="11">fuse /</text>
  <text x="300" y="118" text-anchor="middle" font-size="11">barrier</text>
  <text x="300" y="160" text-anchor="middle" font-size="11" font-weight="700">Marsh.</text>
  <text x="300" y="234" text-anchor="middle" font-size="11">terminals</text>
  <text x="432" y="160" font-size="11">field cable pair</text>
  <text x="432" y="176" font-size="11">(+ shield)</text>
  <rect x="520" y="40" width="56" height="240" rx="8" fill="#fff" stroke="#0b3c5d" stroke-width="2"/>
  <text x="548" y="165" text-anchor="middle" font-weight="700">JB</text>
  <circle cx="660" cy="160" r="50" fill="#fdf3df" stroke="#c98a10" stroke-width="3"/>
  <text x="660" y="155" text-anchor="middle" font-weight="700">2-wire</text>
  <text x="660" y="172" text-anchor="middle" font-weight="700">transmitter</text>
  <text x="676" y="104" font-size="12" font-weight="700">+</text>
  <text x="676" y="226" font-size="12" font-weight="700">−</text>
</g>`,
    spots: [
      { id: "supply", label: "Loop supply", x: 34, y: 96,
        role: "Provides the DC voltage that drives current round the series loop. The transmitter, not the supply, sets the current. With an active (loop-powered) input card, this supply is inside the card.",
        measure: "DC voltage at the supply output, then at the transmitter terminals with the loop running.",
        faults: ["Supply off, or its fuse or breaker open: every loop on it reads 0 mA.", "Voltage too low for the loop: insufficient compliance voltage, so the output cannot reach the top of the range.", "Ripple or a shared overloaded supply: unstable readings on several loops."],
        links: [{ href: `${BASE}/loop-resistance/`, label: "Loop voltage calculator" }] },
      { id: "input", label: "PLC/DCS analog input", x: 118, y: 300,
        role: "In series with the loop. Measures the current, commonly as a voltage across a sense resistor (250 Ω gives 1–5 V), and scales it to engineering units.",
        measure: "Raw input value (mA, % or counts) in the channel diagnostics, compared with a field current measurement.",
        faults: ["Wrong LRV/URV or units in the configuration.", "Channel type does not match the wiring: an active (loop-powered) channel for a 2-wire transmitter with no external supply, or a passive channel when an external supply or a separately powered transmitter with an active output drives the loop.", "Wrong channel mapping, or a failed channel.", "Sense resistor bypassed or shorted: loop current flows but the input reads zero."],
        links: [{ href: `${BASE}/scaling-calculation/`, label: "Scaling calculator" }] },
      { id: "marshalling", label: "Marshalling, fuse and barrier", x: 300, y: 306,
        role: "Terminates the field cable and may add a fuse, an isolator or an intrinsic-safety barrier in series, each with its own voltage drop.",
        measure: "Voltage across the fuse or barrier with the loop running; terminal condition.",
        faults: ["Blown fuse or disconnect terminal left open: 0 mA.", "Loose or oxidised terminals: intermittent signal.", "Barrier or isolator drop that leaves the transmitter short of voltage, or a failed barrier: 0 mA or a limited current.", "Polarity swapped after maintenance."] },
      { id: "cable", label: "Field cable and shield", x: 470, y: 112,
        role: "Carries power and signal on the same pair for a 2-wire transmitter. The same current flows in both conductors; the shield reduces interference.",
        measure: "Voltage at each end with the loop running. Continuity and insulation tests only when isolated and disconnected under procedure.",
        faults: ["Broken conductor: 0 mA.", "Water ingress or damaged insulation: leakage and drifting readings.", "Shield terminated differently from the approved installation drawings: possible noise or ground-loop currents.", "Run alongside power or VFD cables: induced noise."],
        links: [{ href: "/knowledge/field/wiring-grounding/", label: "Wiring and grounding" }] },
      { id: "jb", label: "Field junction box", x: 548, y: 304,
        role: "Joins the field cable to the instrument cable in series. Often the first place water and corrosion appear.",
        measure: "Visual inspection, terminal tightness and dryness; voltage across the terminals with the loop running.",
        faults: ["Moisture or corrosion on terminals: intermittent or drifting signal.", "Failed gland or missing cover seal.", "Loose terminal after vibration."] },
      { id: "transmitter", label: "2-wire transmitter", x: 742, y: 160,
        role: "Measures the process and regulates the loop current, normally 4–20 mA (3.8–20.5 mA including underrange and overrange). It can drive 3.6 mA or less, or 21 mA or more, to report a detected fault (configurable).",
        measure: "Loop current in series or at the test terminals, terminal voltage, and the local display or HART diagnostics.",
        faults: ["Output left fixed in loop-test or simulation mode.", "Process not reaching the sensor (closed valve), or a plugged impulse line freezing the reading at any value in the range.", "Wrong range configured.", "Current in a failure-signal region: read its diagnostics; supply, wiring or barrier faults can look similar."],
        links: [{ href: `${BASE}/troubleshooting/`, label: "Fault finder" }] }
    ]
  },

  /* ------------------------------------------------ calculators */
  "calc-scaling": {
    type: "calculator",
    id: "calc-scaling",
    kind: "scaling",
    title: "4–20 mA scaling calculator",
    intro: "Enter the transmitter range and any one value: current, percent or process value. The other two update as you type.",
    defaults: { lrv: 0, urv: 100, unit: "bar", from: "ma", value: 12 },
    notes: [
      "The current is linear with the transmitter's configured output variable. For DP flow that may be differential pressure (flow then needs square-root extraction, once) or calculated flow (already linear with flow). Enter the range of whichever variable the transmitter outputs.",
      "Signal regions follow the NAMUR NE 43 defaults: 3.8–20.5 mA measurement (including underrange and overrange), ≤3.6 and ≥21 mA failure signals, and transition regions in between. Your instruments and PLC/DCS may be configured differently, and a failure-region current is a symptom, not proof of a transmitter failure."
    ]
  },
  "calc-loop-voltage": {
    type: "calculator",
    id: "calc-loop-voltage",
    kind: "loop-voltage",
    title: "Loop voltage budget",
    intro: "Check that a 2-wire transmitter still has enough voltage at its terminals at the highest current it must drive.",
    defaults: { supply: 24, receiverOhm: 250, lengthM: 500, ohmPerKm: 18.1, otherDropV: 0, minTxV: 10.5, currentMa: 22 },
    notes: [
      "Check at the highest current the loop must carry: 20 mA, or the high alarm current (often 21–23 mA) if the transmitter is set to alarm high.",
      "Illustrative defaults: 10.5 V transmitter minimum and 18.1 Ω/km conductor resistance are example values only. Verify both against the actual transmitter and cable datasheets.",
      "Conductor resistance depends on size and temperature: roughly 18.1 Ω/km for 1.0 mm² and 12.1 Ω/km for 1.5 mm² copper at 20 °C, and higher when hot.",
      "Take the transmitter minimum terminal voltage from its datasheet; it can rise when HART or a display is used.",
      "Zero or negative margin is not a healthy design: leave margin for supply tolerance, temperature and ageing, as your design standard requires.",
      "Barriers, isolators and loop indicators each add a drop: enter their total from their datasheets."
    ]
  },

  /* ------------------------------------------------ simulator card */
  "sim-loop": {
    type: "sim-launch",
    id: "sim-loop",
    title: "Practise on the 4–20 mA loop simulator",
    text: "Change the range, inject a fault and watch every reading along the loop. Start with a fault already set:",
    href: SIM,
    presets: [
      { label: "Open loop", hash: "#fault=open" },
      { label: "Stuck output", hash: "#fault=stuck" },
      { label: "Wrong DCS scaling", hash: "#fault=scaling" }
    ]
  },

  /* ------------------------------------------------ case challenge */
  "case-stuck-4ma": {
    type: "case-challenge",
    id: "case-stuck-4ma",
    title: "Pump discharge pressure stuck at 4 mA",
    situation: [
      "Pressure transmitter on a pump discharge header.",
      "The DCS reading is fixed at 4.0 mA (0% of range).",
      "Operations assume zero pressure; maintenance is preparing a replacement transmitter."
    ],
    steps: [
      {
        prompt: "What do you do first?",
        options: [
          { label: "Replace the transmitter", correct: false, feedback: "Replacing hardware before measuring anything is the most expensive guess. A new transmitter could show the same 4 mA." },
          { label: "Measure the loop current in the field", correct: true, feedback: "Measuring first tells you whether the DCS is seeing what the transmitter sends." },
          { label: "Change the DCS scaling", correct: false, feedback: "4 mA is 0% whatever the scaling is, so scaling cannot explain a reading fixed at the bottom." },
          { label: "Reset the input card", correct: false, feedback: "Nothing points at the card yet. Measure before you change anything." }
        ]
      },
      {
        prompt: "What do you check next?",
        evidence: ["Loop current measured at the transmitter: 3.98 mA.", "Transmitter powered; no diagnostic alarm.", "A local gauge shows pressure in the header."],
        options: [
          { label: "Trim the transmitter zero", correct: false, feedback: "The transmitter is reporting what its sensor sees. Trimming would hide the real problem and create a calibration error." },
          { label: "Check the process connection: isolation valve and impulse line", correct: true, feedback: "The transmitter reads 0% while the local gauge shows pressure, so the pressure is probably not reaching the sensor. Also confirm the output is not fixed in test mode." },
          { label: "Check the loop supply voltage", correct: false, feedback: "The loop carries a steady current in the measuring range and the transmitter is powered, so the supply is an unlikely first suspect." },
          { label: "Check for a ground loop", correct: false, feedback: "A ground loop more often causes noise or offsets than a clean, steady 0% reading." }
        ]
      }
    ],
    outcome: {
      rootCause: "The impulse line was completely plugged. Pressure on the transmitter side of the blockage was at or near the lower range value, so the healthy transmitter correctly output 4 mA. A plugged line can also trap pressure and freeze the reading at any other value in the range.",
      actions: ["Impulse line flushed and cleaned.", "Isolation valves checked.", "Pressure restored to the sensing element.", "Loop verified in normal operation."],
      lesson: "A steady 4 mA is often a valid measurement at LRV or a process-connection problem, not a hardware failure. Measure the loop, compare with an independent reading and check the process connection before replacing equipment."
    }
  },

  /* ------------------------------------------------ assessments */
  "quiz-fundamentals": {
    type: "assessment",
    id: "quiz-fundamentals",
    title: "4–20 mA fundamentals: 5 quick questions",
    questions: [
      { q: "A transmitter is ranged 0–100 bar. What current corresponds to 50 bar?", options: ["10 mA", "12 mA", "8 mA", "16 mA"], answer: 1, why: "50% of the 16 mA span is 8 mA, plus the 4 mA live zero: 12 mA." },
      { q: "Why does the signal start at 4 mA instead of 0 mA?", options: ["To save power", "So that 0 mA can never be a valid reading and a 2-wire transmitter still has current to run on", "Because DCS cards cannot read below 4 mA", "To make the scaling easier"], answer: 1, why: "Live zero separates 'process at 0%' (4 mA) from 'no current flowing' (0 mA, which has several possible causes), and it leaves a loop-powered transmitter enough current to operate." },
      { q: "A loop reads 8 mA on a 0–100 bar transmitter. What is the pressure?", options: ["8 bar", "25 bar", "50 bar", "20 bar"], answer: 1, why: "(8 − 4) ÷ 16 × 100 = 25 bar." },
      { q: "What does '2-wire' (loop-powered) mean?", options: ["The transmitter has a separate power cable", "Power and signal share the same two wires", "It needs two input cards", "It sends two signals"], answer: 1, why: "A 2-wire transmitter takes its operating power from the same loop it regulates." },
      { q: "Under the NAMUR NE 43 defaults, how should you treat a steady 3.5 mA?", options: ["As the process at 0%", "As a failure-signal region current: check the transmitter diagnostics and the loop", "As a DCS scaling error", "As a normal measurement"], answer: 1, why: "3.6 mA or less is the NE 43 failure-signal region. The transmitter may be reporting a detected fault, but low supply voltage or a wiring problem can also cause it, so it is a symptom to investigate. 4 mA would be 0% of range." }
    ]
  },
  "quiz-troubleshooting": {
    type: "assessment",
    id: "quiz-troubleshooting",
    title: "Troubleshooting check: 4 questions",
    questions: [
      { q: "The DCS shows bad quality. What is the first thing to do in the field?", options: ["Replace the transmitter", "Measure the actual loop current", "Change the DCS range", "Restart the controller"], answer: 1, why: "The loop current is the fact everything else is judged against." },
      { q: "Loop supply is present but the loop current is 0 mA. What is the best next step?", options: ["Replace the transmitter", "Measure voltage along the energized loop to find where it stops", "Change the DCS scaling", "Increase the transmitter damping"], answer: 1, why: "0 mA with supply present can come from an open circuit, reversed polarity, a failed transmitter or a barrier or isolator fault. Voltage measurements along the series path narrow it down before anything is replaced." },
      { q: "The field current is right and the DCS raw input matches it, but the engineering value is wrong. Where is the fault?", options: ["Cable", "Transmitter sensor", "DCS scaling or configuration", "Loop supply"], answer: 2, why: "The signal arrives intact; only the conversion to engineering units can be wrong." },
      { q: "The error is the same at 0%, 50% and 100%. What kind of error is it?", options: ["Span error", "Zero shift", "Open loop", "Noise"], answer: 1, why: "A constant offset across the range is a zero error; an error that grows with the signal is a span error." }
    ]
  },

  /* ------------------------------------------------ next steps */
  "next-hub": { type: "next-step", id: "next-hub", cards: [
    { kind: "read", href: `${BASE}/420ma-basics/`, title: "4–20 mA basics", text: "How the current loop works." },
    { kind: "tool", href: `${BASE}/scaling-calculation/`, title: "Scaling calculator", text: "Current ↔ percent ↔ process value." },
    { kind: "try", href: `${BASE}/troubleshooting/`, title: "Fault finder", text: "Step-by-step loop diagnosis." }
  ] },
  "next-basics": { type: "next-step", id: "next-basics", cards: [
    { kind: "read", href: `${BASE}/live-zero/`, title: "Live zero and NAMUR NE 43", text: "Why 4 mA, and what 3.6 and 21 mA mean." },
    { kind: "tool", href: `${BASE}/scaling-calculation/`, title: "Scaling calculator", text: "Try any range and current." },
    { kind: "try", href: SIM, title: "Loop simulator", text: "Follow the signal to the DCS." }
  ] },
  "next-live-zero": { type: "next-step", id: "next-live-zero", cards: [
    { kind: "read", href: `${BASE}/scaling-calculation/`, title: "Scaling and calculation", text: "Convert current to engineering units." },
    { kind: "try", href: `${SIM}#fault=open`, title: "See an open loop", text: "0 mA against a valid 4 mA." },
    { kind: "check", href: `${BASE}/#check`, title: "Fundamentals quiz", text: "5 quick questions." }
  ] },
  "next-scaling": { type: "next-step", id: "next-scaling", cards: [
    { kind: "read", href: `${BASE}/loop-resistance/`, title: "Loop resistance and voltage", text: "Will the transmitter reach 20 mA?" },
    { kind: "try", href: `${SIM}#fault=scaling`, title: "Scaling fault in the simulator", text: "Spot a believable wrong value." },
    { kind: "read", href: `${BASE}/troubleshooting/`, title: "Fault finder", text: "When the reading is wrong." }
  ] },
  "next-loop-resistance": { type: "next-step", id: "next-loop-resistance", cards: [
    { kind: "read", href: `${BASE}/troubleshooting/`, title: "Fault finder", text: "Step-by-step loop diagnosis." },
    { kind: "read", href: `${BASE}/loop-wiring/`, title: "Loop wiring", text: "2-wire, 3-wire and 4-wire." },
    { kind: "try", href: SIM, title: "Loop simulator", text: "Inject faults and compare readings." }
  ] },
  "next-troubleshooting": { type: "next-step", id: "next-troubleshooting", cards: [
    { kind: "case", href: `${BASE}/case-study/`, title: "Case: stuck at 4 mA", text: "Would you have replaced the transmitter?" },
    { kind: "try", href: SIM, title: "Simulator challenge", text: "3 diagnostic scenarios." },
    { kind: "read", href: `${BASE}/diagnostics/`, title: "Diagnostics and faults", text: "Signal levels and what they mean." }
  ] },
  "next-diagnostics": { type: "next-step", id: "next-diagnostics", cards: [
    { kind: "try", href: `${BASE}/troubleshooting/`, title: "Fault finder", text: "Answer a few questions, get the likely cause." },
    { kind: "case", href: `${BASE}/case-study/`, title: "Case: stuck at 4 mA", text: "A healthy transmitter that looked dead." },
    { kind: "read", href: `${BASE}/calibration/`, title: "Calibration procedure", text: "Verify at several points." }
  ] },
  "next-case": { type: "next-step", id: "next-case", cards: [
    { kind: "read", href: "/knowledge/field/pressure/impulse-lines/", title: "Impulse lines", text: "Plugging, freezing and trapped fluid." },
    { kind: "try", href: `${BASE}/troubleshooting/`, title: "Fault finder", text: "Work through other loop faults." },
    { kind: "case", href: "/case-studies/", title: "More case studies", text: "Real failures, real fixes." }
  ] },
  "next-calibration": { type: "next-step", id: "next-calibration", cards: [
    { kind: "read", href: `${BASE}/loop-check-vs-bench-calibration/`, title: "Loop check vs bench calibration", text: "Which test proves what." },
    { kind: "try", href: "/simulations/pressure-transmitter-calibration/", title: "Calibration simulator", text: "Run a pressure transmitter calibration." },
    { kind: "tool", href: `${BASE}/scaling-calculation/`, title: "Scaling calculator", text: "Check your test points." }
  ] }
};

for (const item of Object.values(data)) Object.freeze(item);
export default Object.freeze(data);
