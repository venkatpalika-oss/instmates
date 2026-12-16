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
const WORK_SAFELY = "Follow your site's permit, isolation and hazardous-area rules. Measure loop current in series only with an approved method (test terminals, a series meter or a clamp-on mA meter), and never measure resistance on an energized loop.";

const data = {

  /* ------------------------------------------------ fault finder */
  "tree-troubleshoot": {
    type: "fault-finder",
    id: "tree-troubleshoot",
    title: "Find the fault in a 4–20 mA loop",
    intro: "Answer one question at a time. Start from what you actually measure in the loop, not from the DCS value.",
    safety: WORK_SAFELY,
    start: "current",
    nodes: {
      current: {
        q: "What loop current do you measure?",
        help: "Measure in series at the transmitter or marshalling terminals with a calibrated meter.",
        options: [
          { label: "About 0 mA", next: "zero-supply" },
          { label: "Steady at about 4 mA", next: "four-process" },
          { label: "Steady at about 20 mA", next: "twenty-process" },
          { label: "3.6 mA or lower (but not 0), or 21 mA or higher", next: "alarm-current" },
          { label: "Changes with the process, but jumps or drifts", next: "unstable" },
          { label: "Changes with the process and looks right, but the DCS value is wrong", next: "dcs-raw" },
          { label: "Follows the process, but with a constant or growing error", next: "offset-type" }
        ]
      },
      "zero-supply": {
        q: "Is loop supply voltage present at the supply output for this loop?",
        options: [
          { label: "No, or I can't confirm it", next: "out-supply" },
          { label: "Yes, the supply is healthy", next: "out-open" }
        ]
      },
      "out-supply": {
        outcome: true,
        title: "Loop supply lost",
        summary: "With no supply voltage the transmitter cannot drive any current, so the loop reads 0 mA and the DCS shows bad quality.",
        checks: [
          "Check the supply output, its fuse or breaker, and whether other loops on the same supply are also at 0 mA.",
          "If the analog input card powers the loop, check the card's loop-power status in the DCS diagnostics.",
          "Restore the supply under your site procedure, then confirm 4–20 mA at the transmitter."
        ],
        sim: { href: `${SIM}#fault=open`, label: "See 0 mA in the simulator" },
        links: [{ href: `${BASE}/loop-wiring/`, label: "Loop wiring" }]
      },
      "out-open": {
        outcome: true,
        title: "Open circuit in the series path",
        summary: "Supply present but no current means the loop is broken somewhere in series: a terminal, fuse, cable or connection.",
        checks: [
          "Work outward from the supply: marshalling fuse and terminals, barrier or isolator, field junction box, transmitter terminals.",
          "Measure voltage across each section with the loop energized: an open point shows the full supply voltage across it.",
          "Check continuity only with the loop isolated and disconnected under your site procedure.",
          "Confirm polarity after any maintenance; a reversed 2-wire transmitter usually passes no current."
        ],
        safety: WORK_SAFELY,
        sim: { href: `${SIM}#fault=open`, label: "Try the open-loop fault" },
        links: [{ href: `${BASE}/loop-wiring/`, label: "Loop wiring" }, { href: `${BASE}/diagnostics/`, label: "Diagnostics" }]
      },
      "four-process": {
        q: "Is the process really at or below the lower range value (LRV)?",
        help: "Compare with a local gauge or another independent measurement.",
        options: [
          { label: "Yes, the process is at or below LRV", next: "out-valid-lrv" },
          { label: "No, or not sure", next: "four-fixed" }
        ]
      },
      "out-valid-lrv": {
        outcome: true,
        title: "Valid 4 mA at the lower range value",
        summary: "4 mA is a live-zero signal: it means 0% of range, not a fault. The loop is working.",
        checks: [
          "Confirm the transmitter LRV matches what operations expect as 0%.",
          "If 0% should not be possible in normal operation, review the range with process engineering, not the loop."
        ],
        links: [{ href: `${BASE}/live-zero/`, label: "Live zero explained" }]
      },
      "four-fixed": {
        q: "Is the transmitter output fixed (loop test, simulation or fixed-current mode)?",
        help: "Check the local display or HART status. Change the process or apply a test input and see if the current moves.",
        options: [
          { label: "Yes, the output is fixed", next: "out-fixed" },
          { label: "No, the transmitter is in normal operation", next: "out-no-process" }
        ]
      },
      "out-fixed": {
        outcome: true,
        title: "Transmitter output is fixed",
        summary: "A transmitter left in loop-test or simulation mode holds a constant current whatever the process does.",
        checks: [
          "Return the output to normal (measurement) mode through the local interface or HART.",
          "Find out who placed it in test mode and close that work properly.",
          "Move the process or apply a test input and confirm the current now follows."
        ],
        sim: { href: `${SIM}#fault=stuck`, label: "Try the stuck-output fault" }
      },
      "out-no-process": {
        outcome: true,
        title: "Process not reaching the sensor",
        summary: "A healthy transmitter that sees no process input correctly outputs 4 mA. This is a classic cause of a 'dead' transmitter that is actually fine.",
        checks: [
          "Check the process isolation valve and manifold valve positions.",
          "On DP and pressure transmitters, check the impulse lines for plugging, freezing or trapped gas or liquid.",
          "Compare the transmitter's own reading of process value (local display or HART) with a local gauge.",
          "Only suspect the sensor after the process connection is proven clear."
        ],
        links: [{ href: `${BASE}/case-study/`, label: "Case: stuck at 4 mA" }, { href: "/knowledge/field/pressure/impulse-lines/", label: "Impulse lines" }]
      },
      "twenty-process": {
        q: "Is the process really at or above the upper range value (URV)?",
        options: [
          { label: "Yes, the process is at or above URV", next: "out-valid-urv" },
          { label: "No, or not sure", next: "twenty-fixed" }
        ]
      },
      "out-valid-urv": {
        outcome: true,
        title: "Valid signal at or above the upper range value",
        summary: "The transmitter is reporting 100% (or saturating slightly above 20 mA). The loop is not the problem.",
        checks: [
          "Confirm the URV is right for the operating range.",
          "If the process regularly exceeds URV, ask whether the range needs to change."
        ]
      },
      "twenty-fixed": {
        q: "Is the transmitter output fixed (loop test, simulation or fixed-current mode)?",
        options: [
          { label: "Yes, the output is fixed", next: "out-fixed" },
          { label: "No, it is in normal operation", next: "out-high-cause" }
        ]
      },
      "out-high-cause": {
        outcome: true,
        title: "High reading from range or process connection",
        summary: "A transmitter in normal mode at 20 mA while the process is lower is usually seeing a wrong range or a wrong pressure on its sensor.",
        checks: [
          "Compare the configured LRV/URV and units with the datasheet or loop sheet.",
          "On DP transmitters, check the low-pressure (reference) side: a blocked, empty or vented low-side impulse line can drive the reading high.",
          "Check manifold valve positions after maintenance (equalizing and isolation valves).",
          "Compare the transmitter's own process reading (local display or HART) with an independent gauge."
        ],
        links: [{ href: `${BASE}/scaling-calculation/`, label: "Scaling and range" }, { href: "/knowledge/field/pressure/manifold-valves/", label: "Manifold valves" }]
      },
      "alarm-current": {
        outcome: true,
        title: "The transmitter is signalling a fault",
        summary: "Currents of 3.6 mA or less, or 21 mA or more, are the NAMUR NE 43 failure-signal zones. Many transmitters drive one of them on an internal or sensor fault. The exact alarm levels are configurable, so check the instrument's setting.",
        checks: [
          "Read the transmitter diagnostics on the local display or through HART before touching the wiring or the DCS scaling.",
          "Check the sensor connection (for example RTD or thermocouple wiring into a temperature transmitter).",
          "Check the configured alarm direction (high or low) and levels against the loop sheet.",
          "If the current is well above the transmitter's alarm level (for example 25 mA or more), suspect a short between the field wires that bypasses the transmitter.",
          "If the current is only low at high process values, check the loop voltage budget: the transmitter may be short of voltage."
        ],
        safety: WORK_SAFELY,
        links: [{ href: `${BASE}/live-zero/`, label: "Live zero and NAMUR NE 43" }, { href: `${BASE}/loop-resistance/`, label: "Loop voltage calculator" }]
      },
      unstable: {
        q: "Does the process itself fluctuate the same way (check a local gauge or a second measurement)?",
        options: [
          { label: "Yes, the process really moves", next: "out-real-process" },
          { label: "No, the process is steady", next: "out-noise" }
        ]
      },
      "out-real-process": {
        outcome: true,
        title: "The signal is following real process variation",
        summary: "The loop is passing on what the process does. The fix is in the process or the measurement point, not the wiring.",
        checks: [
          "Check for pump pulsation, two-phase flow or turbulence near the tapping point.",
          "Consider transmitter damping or a snubber only after the cause is understood; heavy damping hides real changes and slows control."
        ]
      },
      "out-noise": {
        outcome: true,
        title: "Electrical noise or a poor connection",
        summary: "A steady process with a jumping signal points to the loop: connections, shielding or interference.",
        checks: [
          "Tighten and inspect terminals at the transmitter, junction box and marshalling; look for corrosion or moisture.",
          "Check the cable shield is earthed at one end only, as your site standard specifies (usually the control-room end).",
          "Check routing: keep the signal cable away from VFD output and power cables.",
          "Check supply ripple and whether other loops on the same supply also fluctuate.",
          "Look for a ground loop: a second earth connection on the loop (for example at an indicator or a 4-wire device)."
        ],
        safety: WORK_SAFELY,
        links: [{ href: "/knowledge/field/wiring-grounding/", label: "Wiring and grounding" }]
      },
      "dcs-raw": {
        q: "Does the raw input value in the DCS (mA, % or counts) match your field measurement?",
        help: "Open the channel diagnostics or input faceplate and compare it with the current you measured.",
        options: [
          { label: "Yes, raw input matches", next: "out-scaling" },
          { label: "No, the raw input is different", next: "out-input-path" }
        ]
      },
      "out-scaling": {
        outcome: true,
        title: "Scaling or configuration mismatch in the DCS",
        summary: "The current arrives correctly, so the conversion to engineering units is wrong.",
        checks: [
          "Compare the DCS 4 mA and 20 mA values with the transmitter LRV and URV.",
          "Check the units (for example bar against kPa) and the decimal places.",
          "Check that square-root extraction is applied once only (in the transmitter or in the DCS, not both) for DP flow.",
          "Check that the tag is mapped to the right channel."
        ],
        sim: { href: `${SIM}#fault=scaling`, label: "Try the scaling fault" },
        links: [{ href: `${BASE}/scaling-calculation/`, label: "Scaling calculator" }]
      },
      "out-input-path": {
        outcome: true,
        title: "Problem between the field and the input card",
        summary: "The current leaving the field is not the current the card measures.",
        checks: [
          "Check the channel type matches the device: a passive input for a loop-powered (2-wire) transmitter, or an active input wired correctly for a 4-wire device.",
          "Look for a leakage path or short across the input (for example a damaged marshalling cable or a terminal bridged to earth).",
          "Look for a second earth on the loop creating a ground loop between panels.",
          "Check the card and channel status in the DCS diagnostics."
        ],
        safety: WORK_SAFELY,
        sim: { href: `${SIM}#fault=short`, label: "Try the input-bypass fault" }
      },
      "offset-type": {
        q: "How does the error behave across the range?",
        help: "Compare at three points, for example 0%, 50% and 100%, against a trusted reference.",
        options: [
          { label: "Same error at every point", next: "out-zero" },
          { label: "Error grows towards the top of the range", next: "out-span" }
        ]
      },
      "out-zero": {
        outcome: true,
        title: "Zero shift",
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
        title: "Span (gain) error",
        summary: "An error that grows with the signal points to the span: wrong URV, a sensor trim problem or a mismatched range.",
        checks: [
          "Check the configured URV against the loop sheet.",
          "Verify at LRV, mid-range and URV against a trusted reference.",
          "Re-calibrate the span only under your calibration procedure."
        ],
        sim: { href: `${SIM}#fault=span`, label: "Try the span-error fault" },
        links: [{ href: `${BASE}/calibration/`, label: "Calibration procedure" }]
      }
    }
  },

  /* ------------------------------------------------ hotspot diagram */
  "loop-diagram": {
    type: "hotspots",
    id: "loop-diagram",
    title: "Explore a 2-wire 4–20 mA loop",
    intro: "Select a numbered point. Each part of the loop fails in its own way, and each has its own measurement.",
    viewBox: "0 0 800 320",
    caption: "Functional diagram of a loop-powered (2-wire) transmitter. Not a wiring schematic; follow your loop drawings and site standards.",
    svg: `
<g font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="14" fill="#0b3c5d">
  <rect x="30" y="30" width="190" height="110" rx="10" fill="#e8f0f7" stroke="#0b3c5d" stroke-width="2"/>
  <text x="125" y="58" text-anchor="middle" font-weight="700">PLC / DCS input</text>
  <rect x="95" y="78" width="60" height="22" rx="3" fill="#fff" stroke="#0b3c5d"/>
  <text x="125" y="94" text-anchor="middle" font-size="12">250 Ω</text>
  <text x="125" y="124" text-anchor="middle" font-size="12">current → 1–5 V → value</text>
  <rect x="30" y="200" width="190" height="80" rx="10" fill="#e8f0f7" stroke="#0b3c5d" stroke-width="2"/>
  <text x="125" y="236" text-anchor="middle" font-weight="700">Loop supply</text>
  <text x="125" y="258" text-anchor="middle" font-size="12">typically 24 V DC</text>
  <rect x="285" y="110" width="120" height="100" rx="10" fill="#fff" stroke="#0b3c5d" stroke-width="2" stroke-dasharray="6 4"/>
  <text x="345" y="150" text-anchor="middle" font-weight="700">Marshalling</text>
  <text x="345" y="170" text-anchor="middle" font-size="12">fuse · barrier</text>
  <text x="345" y="186" text-anchor="middle" font-size="12">(if fitted)</text>
  <rect x="500" y="120" width="80" height="80" rx="8" fill="#fff" stroke="#0b3c5d" stroke-width="2"/>
  <text x="540" y="165" text-anchor="middle" font-weight="700">JB</text>
  <circle cx="700" cy="160" r="62" fill="#fdf3df" stroke="#c98a10" stroke-width="3"/>
  <text x="700" y="156" text-anchor="middle" font-weight="700">2-wire</text>
  <text x="700" y="174" text-anchor="middle" font-weight="700">transmitter</text>
  <path d="M220 85 H260 V140 H285" fill="none" stroke="#c0392b" stroke-width="3"/>
  <path d="M220 240 H260 V180 H285" fill="none" stroke="#1d1d1d" stroke-width="3"/>
  <path d="M405 140 H500" fill="none" stroke="#c0392b" stroke-width="3"/>
  <path d="M405 180 H500" fill="none" stroke="#1d1d1d" stroke-width="3"/>
  <path d="M580 140 H640" fill="none" stroke="#c0392b" stroke-width="3"/>
  <path d="M580 180 H640" fill="none" stroke="#1d1d1d" stroke-width="3"/>
  <text x="452" y="128" text-anchor="middle" font-size="12">field cable</text>
  <path d="M10 300 H790" stroke="#9fb3c6" stroke-dasharray="4 6"/>
  <text x="125" y="312" text-anchor="middle" font-size="11" fill="#4a5a6a">control room</text>
  <text x="640" y="312" text-anchor="middle" font-size="11" fill="#4a5a6a">field</text>
</g>`,
    spots: [
      { id: "supply", label: "Loop supply", x: 30, y: 240,
        role: "Provides the DC voltage that powers the loop. The transmitter, not the supply, sets the current.",
        measure: "DC voltage at the supply output, then at the transmitter terminals with the loop running.",
        faults: ["Supply off, or its fuse or breaker open: every loop on it reads 0 mA.", "Voltage too low for the loop: the output cannot reach the top of the range.", "Ripple or a shared overloaded supply: unstable readings on several loops."],
        links: [{ href: `${BASE}/loop-resistance/`, label: "Loop voltage calculator" }] },
      { id: "input", label: "PLC/DCS analog input", x: 220, y: 90,
        role: "Measures the loop current, commonly as a voltage across a sense resistor (250 Ω gives 1–5 V), and scales it to engineering units.",
        measure: "Raw input value (mA, % or counts) in the channel diagnostics, compared with a field current measurement.",
        faults: ["Wrong LRV/URV or units in the configuration.", "Channel type does not match the device (active against passive input).", "Wrong channel mapping, or a failed channel.", "Sense resistor bypassed: loop current flows but the input reads zero."],
        links: [{ href: `${BASE}/scaling-calculation/`, label: "Scaling calculator" }] },
      { id: "marshalling", label: "Marshalling, fuse and barrier", x: 345, y: 110,
        role: "Terminates the field cable and may add a fuse, an isolator or an intrinsic-safety barrier, each with its own voltage drop.",
        measure: "Voltage across the fuse or barrier with the loop running; terminal condition.",
        faults: ["Blown fuse or disconnect terminal left open: 0 mA.", "Loose or oxidised terminals: intermittent signal.", "Barrier or isolator drop that leaves the transmitter short of voltage.", "Polarity swapped after maintenance."] },
      { id: "cable", label: "Field cable and shield", x: 452, y: 160,
        role: "Carries power and signal on the same pair for a 2-wire transmitter. The shield drains interference to earth.",
        measure: "Voltage at each end with the loop running. Continuity and insulation tests only when isolated and disconnected under procedure.",
        faults: ["Broken conductor: 0 mA.", "Water ingress or damaged insulation: leakage and drifting readings.", "Shield earthed at both ends: ground-loop noise.", "Run alongside power or VFD cables: induced noise."],
        links: [{ href: "/knowledge/field/wiring-grounding/", label: "Wiring and grounding" }] },
      { id: "jb", label: "Field junction box", x: 540, y: 200,
        role: "Joins the field cable to the instrument cable. Often the first place water and corrosion appear.",
        measure: "Visual inspection, terminal tightness and dryness; voltage across the terminals with the loop running.",
        faults: ["Moisture or corrosion on terminals: intermittent or drifting signal.", "Failed gland or missing cover seal.", "Loose terminal after vibration."] },
      { id: "transmitter", label: "2-wire transmitter", x: 700, y: 98,
        role: "Measures the process and regulates the loop current between 4 and 20 mA. It can drive 3.6 mA or less, or 21 mA or more, to signal a fault (configurable).",
        measure: "Loop current in series or at the test terminals, terminal voltage, and the local display or HART diagnostics.",
        faults: ["Output left fixed in loop-test or simulation mode.", "Process not reaching the sensor (closed valve, plugged impulse line): steady 4 mA.", "Wrong range configured.", "Failure-alarm current from an internal or sensor fault."],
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
      "Linear transmitters only. For DP flow with square-root extraction, the relation between flow and current is not linear.",
      "Signal bands follow the NAMUR NE 43 defaults (3.8–20.5 mA measuring, ≤3.6 and ≥21 mA failure). Your instruments may be configured differently."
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
      "Conductor resistance depends on size and temperature: about 18.1 Ω/km for 1.0 mm² and 12.1 Ω/km for 1.5 mm² copper at 20 °C. Use your cable datasheet.",
      "Take the transmitter minimum terminal voltage from its datasheet; it can rise when HART or a display is used.",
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
          { label: "Check the process connection: isolation valve and impulse line", correct: true, feedback: "The transmitter reads 0% while pressure exists, so the pressure is probably not reaching the sensor." },
          { label: "Check the loop supply voltage", correct: false, feedback: "The loop carries a valid 4 mA and the transmitter is powered. The supply is not the issue." },
          { label: "Check for a ground loop", correct: false, feedback: "A ground loop causes noise or offsets, not a clean, steady 0% reading." }
        ]
      }
    ],
    outcome: {
      rootCause: "The impulse line was completely plugged. Pressure never reached the sensing element, so the healthy transmitter correctly output its lower range value (4 mA).",
      actions: ["Impulse line flushed and cleaned.", "Isolation valves checked.", "Pressure restored to the sensing element.", "Loop verified in normal operation."],
      lesson: "A steady 4 mA is usually a valid measurement at LRV, not a hardware failure. Measure the loop and check the process connection before replacing equipment."
    }
  },

  /* ------------------------------------------------ assessments */
  "quiz-fundamentals": {
    type: "assessment",
    id: "quiz-fundamentals",
    title: "4–20 mA fundamentals: 5 quick questions",
    questions: [
      { q: "A transmitter is ranged 0–100 bar. What current corresponds to 50 bar?", options: ["10 mA", "12 mA", "8 mA", "16 mA"], answer: 1, why: "50% of the 16 mA span is 8 mA, plus the 4 mA live zero: 12 mA." },
      { q: "Why does the signal start at 4 mA instead of 0 mA?", options: ["To save power", "So that 0 mA can reveal a broken loop and a 2-wire transmitter still has current to run on", "Because DCS cards cannot read below 4 mA", "To make the scaling easier"], answer: 1, why: "Live zero separates 'process at 0%' (4 mA) from 'loop broken' (0 mA), and it leaves a loop-powered transmitter enough current to operate." },
      { q: "A loop reads 8 mA on a 0–100 bar transmitter. What is the pressure?", options: ["8 bar", "25 bar", "50 bar", "20 bar"], answer: 1, why: "(8 − 4) ÷ 16 × 100 = 25 bar." },
      { q: "What does '2-wire' (loop-powered) mean?", options: ["The transmitter has a separate power cable", "Power and signal share the same two wires", "It needs two input cards", "It sends two signals"], answer: 1, why: "A 2-wire transmitter takes its operating power from the same loop it regulates." },
      { q: "Under the NAMUR NE 43 default, what does a steady 3.5 mA most likely mean?", options: ["Process at 0%", "The transmitter is signalling a failure", "Scaling error", "Normal measurement"], answer: 1, why: "3.6 mA or less is the NE 43 failure-signal zone. 4 mA would be 0% of range." }
    ]
  },
  "quiz-troubleshooting": {
    type: "assessment",
    id: "quiz-troubleshooting",
    title: "Troubleshooting check: 4 questions",
    questions: [
      { q: "The DCS shows bad quality. What is the first thing to do in the field?", options: ["Replace the transmitter", "Measure the actual loop current", "Change the DCS range", "Restart the controller"], answer: 1, why: "The loop current is the fact everything else is judged against." },
      { q: "Loop supply is present but the loop current is 0 mA. What is the most likely cause?", options: ["Wrong scaling", "An open circuit in the series path", "Electrical noise", "A zero shift"], answer: 1, why: "No current with supply present means the series path is broken somewhere." },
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
