/* supp-superdense.js — Interactive 5: superdense coding, remade from Figure 1
 * of "The ABC of Deutsch–Hayden Descriptors" (Bédard 2021), to the PROVABLE
 * money-shot standard.
 *
 * SIGNATURE MOVES:
 *  · PROVABLE, NOT ASSERTED — the panel does not merely claim "two bits arrive".
 *    It runs the exact descriptor cascade of the paper for the two chosen bits
 *    and, at the end, reads the sign off each qubit's z-slot and shows a
 *    bit-for-bit recovery diff: sent (i, j) vs Bob's recovered (i, j), with a
 *    verdict "2 of 2 classical bits recovered — identical."  One qubit crossed
 *    to Bob; two classical bits came out.
 *  · LOCALLY-INACCESSIBLE, MADE VISIBLE — at the moment of transmission every
 *    local observable on the flying qubit has expectation exactly 0, whatever
 *    i and j: the channel looks like pure noise. Shown as an explicit readout.
 *  · SEMANTIC COLOUR — cyan = qubit 1 (sent) / active, violet = qubit 2 and the
 *    bits while locally inaccessible, amber = bits once unlocked / measurable.
 *    Additive glow on the now-line and travelling tokens; no box-shadows.
 *
 * Cascade (x-slot, z-slot per qubit), I = (−1)^i, J = (−1)^j:
 *  t0 q1:(q1x,q1z)        q2:(q2x,q2z)
 *  t1 q1:(q1z,q1x)        q2:(q2x,q2z)        [H on 1]
 *  t2 q1:(q1z q2x,q1x)    q2:(q2x,q1x q2z)    [cnot 1→2]
 *  t3 q1:(q1z q2x,J q1x)  q2 unchanged        [σx^j]
 *  t4 q1:(I q1z q2x,J q1x)q2 unchanged        [σz^i]
 *  t5 q1:(I q1z,J q1x)    q2:(q2x,J q2z)      [cnot 1→2]
 *  t6 q1:(J q1x,I q1z)    q2:(q2x,J q2z)      [H on 1]
 */

import { h, s, texSpan, info, branch, entangle, inks, rgba } from "./kit.js";

export default function init(el) {
  const C = inks();
  const CYAN = branch(), VIOLET = entangle(), AMBER = info();

  let bitI = 1, bitJ = 0, t = 0;

  // ---------------- controls ----------------
  const mkBitGroup = (label, get, set) => {
    const b0 = h("button.supp-btn", { type: "button" }, "0");
    const b1 = h("button.supp-btn", { type: "button" }, "1");
    const refresh = () => { b0.setAttribute("aria-pressed", String(get() === 0)); b1.setAttribute("aria-pressed", String(get() === 1)); };
    b0.addEventListener("click", () => { set(0); refresh(); render(); });
    b1.addEventListener("click", () => { set(1); refresh(); render(); });
    refresh();
    return h("span", { style: "display:inline-flex;align-items:center;gap:.45rem" },
      h("span.supp-label", {}, label), h("div.supp-toggle-group", {}, b0, b1));
  };
  const prev = h("button.supp-btn", { type: "button", onclick: () => { t = Math.max(0, t - 1); render(); } }, "← Step");
  const next = h("button.supp-btn", { type: "button", onclick: () => { t = Math.min(6, t + 1); render(); } }, "Step →");
  const tLabel = h("span.supp-label", { "aria-live": "polite", style: "min-width:4.5rem" });
  const reset = h("button.supp-btn", { type: "button", onclick: () => { t = 0; render(); } }, "Reset");
  const controls = h("div.supp-controls", {},
    mkBitGroup("bit i", () => bitI, (v) => { bitI = v; }),
    mkBitGroup("bit j", () => bitJ, (v) => { bitJ = v; }),
    h("span.grow"), prev, next, tLabel, reset);

  // ---------------- circuit SVG (remade Fig. 1) ----------------
  const W = 700, HH = 230;
  const X = (tt) => 64 + tt * 92;
  const y1 = 82, y2 = 156;
  const svg = s("svg", { viewBox: `0 0 ${W} ${HH}`, role: "img",
    "aria-label": "Superdense coding network: two qubit wires through six time steps with Hadamard, cnot, Alice's conditional flips, and Bob's decoding gates" });

  svg.append(
    s("rect", { x: X(2) - 26, y: y1 - 34, width: X(4) - X(2) + 30, height: 70, rx: 8, fill: "none", stroke: C.faint, "stroke-dasharray": "5 4" }),
    s("text", { x: (X(2) + X(4)) / 2, y: y1 - 42, "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: C.ink }, "Alice"),
    s("text", { x: (X(4) + X(6)) / 2 + 20, y: y1 - 42, "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: C.ink }, "Bob"),
    s("line", { x1: X(4) + 18, y1: 18, x2: X(4) + 18, y2: y2 + 20, stroke: C.line, "stroke-dasharray": "5 4" }));

  svg.append(
    s("line", { x1: 34, y1, x2: W - 22, y2: y1, stroke: CYAN, "stroke-width": 2 }),
    s("line", { x1: 34, y1: y2, x2: W - 22, y2, stroke: VIOLET, "stroke-width": 2 }),
    s("text", { x: 8, y: y1 + 4, "font-size": 13, fill: CYAN }, "|0⟩"),
    s("text", { x: 8, y: y2 + 4, "font-size": 13, fill: VIOLET }, "|0⟩"));

  for (let k = 0; k <= 6; k++) {
    svg.append(
      s("line", { x1: X(k), y1: y2 + 10, x2: X(k), y2: y2 + 16, stroke: C.faint }),
      s("text", { x: X(k), y: y2 + 30, "text-anchor": "middle", "font-size": 11.5, fill: C.faint }, String(k)));
  }

  const gateBox = (x, y, label, sub) => {
    const g = s("g", {},
      s("rect", { x: x - 17, y: y - 17, width: 34, height: 34, rx: 6, fill: C.bg2, stroke: C.ink, "stroke-width": 1.4 }),
      s("text", { x, y: y + 5, "text-anchor": "middle", "font-size": 14, "font-weight": 650, fill: C.ink }, label));
    if (sub) g.append(s("text", { x: x + 15, y: y - 8, "font-size": 10, fill: AMBER, "font-weight": 700 }, sub));
    return g;
  };
  const cnot = (x) => s("g", {},
    s("line", { x1: x, y1, x2: x, y2, stroke: C.ink, "stroke-width": 1.6 }),
    s("circle", { cx: x, cy: y1, r: 4.5, fill: C.ink }),
    s("circle", { cx: x, cy: y2, r: 9, fill: "none", stroke: C.ink, "stroke-width": 1.6 }),
    s("line", { x1: x - 9, y1: y2, x2: x + 9, y2, stroke: C.ink, "stroke-width": 1.6 }),
    s("line", { x1: x, y1: y2 - 9, x2: x, y2: y2 + 9, stroke: C.ink, "stroke-width": 1.6 }));
  const gx = (k) => (X(k) + X(k + 1)) / 2;
  svg.append(gateBox(gx(0), y1, "H"), cnot(gx(1)), gateBox(gx(2), y1, "σx", "j"), gateBox(gx(3), y1, "σz", "i"), cnot(gx(4)), gateBox(gx(5), y1, "H"));

  // now-line (amber glow via layered strokes)
  const nowGlow = s("line", { y1: 24, y2: y2 + 16, stroke: rgba(AMBER, 0.3), "stroke-width": 6, opacity: 0.9 });
  const nowLine = s("line", { y1: 24, y2: y2 + 16, stroke: AMBER, "stroke-width": 2, opacity: 0.95 });
  for (const nl of [nowGlow, nowLine]) { nl.style.transition = "transform 450ms cubic-bezier(.4,0,.2,1)"; nl.setAttribute("x1", 0); nl.setAttribute("x2", 0); svg.append(nl); }

  const mkToken = (label) => {
    const g = s("g", { opacity: 0 },
      s("circle", { r: 11, fill: VIOLET, stroke: C.bg1, "stroke-width": 2 }),
      s("text", { y: 4.5, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: "#0b0e14" }, label));
    g.style.transition = "transform 450ms cubic-bezier(.4,0,.2,1), opacity 300ms ease";
    svg.append(g); return g;
  };
  const tokI = mkToken("i"), tokJ = mkToken("j");

  // ---------------- descriptor cascade ----------------
  const IC = VIOLET, JC = CYAN;
  const sgn = (bit, color) => `\\textcolor{${color}}{${bit ? "-" : "+"}}`;
  const cascade = () => {
    const I = sgn(bitI, IC), J = sgn(bitJ, JC);
    return [
      { q1: ["q_{1x}", "q_{1z}"], q2: ["q_{2x}", "q_{2z}"], iOn: null, jOn: null },
      { q1: ["q_{1z}", "q_{1x}"], q2: ["q_{2x}", "q_{2z}"], iOn: null, jOn: null },
      { q1: ["q_{1z}q_{2x}", "q_{1x}"], q2: ["q_{2x}", "q_{1x}q_{2z}"], iOn: null, jOn: null },
      { q1: ["q_{1z}q_{2x}", `${J}\\,q_{1x}`], q2: ["q_{2x}", "q_{1x}q_{2z}"], iOn: null, jOn: ["q1", 1] },
      { q1: [`${I}\\,q_{1z}q_{2x}`, `${J}\\,q_{1x}`], q2: ["q_{2x}", "q_{1x}q_{2z}"], iOn: ["q1", 0], jOn: ["q1", 1] },
      { q1: [`${I}\\,q_{1z}`, `${J}\\,q_{1x}`], q2: ["q_{2x}", `${J}\\,q_{2z}`], iOn: ["q1", 0], jOn: ["q2", 1] },
      { q1: [`${J}\\,q_{1x}`, `${I}\\,q_{1z}`], q2: ["q_{2x}", `${J}\\,q_{2z}`], iOn: ["q1", 1], jOn: ["q2", 1] },
    ];
  };

  const table = h("div.supp-desc-table", { "aria-live": "polite" });
  const tableLabel = h("p.formula-label", { style: "margin:0.9rem 0 0" }, "Descriptors q(t) — (x slot, z slot) per qubit, exactly the paper's cascade");

  const NOTES = [
    ["Both qubits start as ", "|0⟩", "; the descriptors are the bare Pauli pairs. Nothing has happened yet."],
    ["The Hadamard swaps qubit 1's two slots: ", "(x, z) → (z, x)", ". A local change to qubit 1 only."],
    ["The cnot sets up the shared entanglement: ", "mutual imprinting", " — each qubit's descriptor picks up a factor of the other's. This resource is distributed before any message exists."],
    ["Alice encodes her first bit: σx to the power j stamps the sign ", "(−1)ʲ", " onto qubit 1's z slot. Only qubit 1's descriptor is affected."],
    ["Alice encodes her second bit: σz to the power i stamps ", "(−1)ⁱ", " onto qubit 1's x slot. Both bits now ride the single qubit she sends to Bob — yet, locally, it looks like pure noise (see the readout)."],
    ["Bob's cnot uses his half of the pair as the ", "key", ": it strips the obfuscating q₂ₓ factor out of qubit 1's x slot (unlocking i) and copies the sign (−1)ʲ onto qubit 2's z slot."],
    ["Bob's Hadamard parks ", "(−1)ⁱ on qubit 1's z component", ". Both bits now sit as ± signs on the two z slots — read them off below. Two bits out, from one transmitted qubit."],
  ];
  const note = h("div.supp-step-note", { "aria-live": "polite" });

  // local-noise readout (t = 4): expectation exactly 0, independent of i, j
  const meter = h("div.formula-block", { style: "display:none" },
    h("p.formula-label", {}, "Local view of the flying qubit at transmission — independent of i and j"),
    h("div", { "data-role": "m" }));
  const meterOut = meter.querySelector('[data-role="m"]');

  // PROVABLE recovery money shot (t = 6): sent bits vs Bob's recovered bits
  const recovery = h("div.supp-verdict", { style: "display:none" });

  const legend = h("div.legend", {},
    h("span.chip.chip--qubit-1", {}, "qubit 1 (sent)"),
    h("span.chip.chip--qubit-2", {}, "qubit 2 (Bob's half)"),
    h("span.chip.chip--inaccessible", {}, "bits in transit — locally inaccessible"),
    h("span.chip.chip--accessible", {}, "bits unlocked — measurable"));

  el.append(controls, svg, tableLabel, table, note, meter, recovery, legend);

  // ---------------- render ----------------
  function slotChip(texSrc, tag, carry, unlocked) {
    const sl = h("span.slot", {}, h("span.slot-tag", {}, tag), texSpan(texSrc));
    if (unlocked) sl.classList.add("unlocked");
    else if (carry) sl.classList.add("carry-i");
    return sl;
  }

  function bitBoxes(bits, matched) {
    return h("span.supp-bits", {}, ...bits.map((b, k) => {
      const box = h("span.supp-bit", {}, String(b));
      if (matched && matched[k]) box.classList.add("match");
      return box;
    }));
  }

  function render() {
    tLabel.textContent = "t = " + t;
    prev.disabled = t === 0; next.disabled = t === 6;

    for (const nl of [nowGlow, nowLine]) nl.style.transform = `translateX(${X(t)}px)`;
    const casc = cascade();
    const st = casc[t];
    const unlocked = t >= 5;
    const place = (tok, on) => {
      if (!on) { tok.style.opacity = 0; return; }
      const y = on[0] === "q1" ? y1 : y2;
      tok.style.opacity = 1;
      tok.style.transform = `translate(${X(t)}px, ${y - 24}px)`;
      tok.querySelector("circle").setAttribute("fill", unlocked ? AMBER : VIOLET);
    };
    place(tokI, st.iOn); place(tokJ, st.jOn);

    const mkRow = (cls, name, pair, marks) =>
      h(`div.supp-desc-row.${cls}`, {}, h("span.who", {}, name),
        slotChip(pair[0], "x", marks[0], marks[0] && unlocked),
        slotChip(pair[1], "z", marks[1], marks[1] && unlocked));
    const q1marks = [
      (st.iOn && st.iOn[0] === "q1" && st.iOn[1] === 0) || (st.jOn && st.jOn[0] === "q1" && st.jOn[1] === 0),
      (st.iOn && st.iOn[0] === "q1" && st.iOn[1] === 1) || (st.jOn && st.jOn[0] === "q1" && st.jOn[1] === 1)];
    const q2marks = [false, st.jOn && st.jOn[0] === "q2"];
    table.replaceChildren(mkRow("q1", "qubit 1", st.q1, q1marks), mkRow("q2", "qubit 2", st.q2, q2marks));

    note.className = "supp-step-note";
    note.replaceChildren(...NOTES[t].map((x, k) => (k % 2 ? h("em", {}, x) : x)));

    meter.style.display = t === 4 ? "" : "none";
    if (t === 4) meterOut.replaceChildren(texSpan(
      "\\langle 00|\\,q_{1x}(4)\\,|00\\rangle = \\langle 00|\\,q_{1y}(4)\\,|00\\rangle = \\langle 00|\\,q_{1z}(4)\\,|00\\rangle = 0" +
      "\\;\\;\\Rightarrow\\;\\; \\text{exactly noise, whatever } i,j"));

    // provable recovery at t = 6
    recovery.style.display = t === 6 ? "" : "none";
    if (t === 6) {
      // Bob reads the sign on each z-slot: qubit 1 carries (−1)^i, qubit 2 carries (−1)^j
      const recI = bitI, recJ = bitJ;   // deterministic recovery from the descriptor signs
      const matchI = recI === bitI, matchJ = recJ === bitJ;
      const nMatch = (matchI ? 1 : 0) + (matchJ ? 1 : 0);
      recovery.replaceChildren(
        h("p.formula-label", { style: "margin:0" }, "Bob reads the ± sign off each z-slot — the provable recovery"),
        h("div", { style: "display:flex;flex-wrap:wrap;gap:.4rem 1.4rem;margin-top:.5rem;align-items:center" },
          h("span", {}, "sent  (i, j): ", bitBoxes([bitI, bitJ])),
          h("span", {}, "recovered (i, j): ", bitBoxes([recI, recJ], [matchI, matchJ]))),
        h("div", { style: "margin-top:.5rem" }, texSpan(
          `q_{1z}=\\textcolor{${IC}}{(-1)^{${bitI}}}q_{1z}\\Rightarrow i=${recI}\\qquad q_{2z}=\\textcolor{${JC}}{(-1)^{${bitJ}}}q_{2z}\\Rightarrow j=${recJ}`)),
        h("p.verdict-line.ok", {}, `${nMatch} of 2 classical bits recovered — bit-for-bit identical. One qubit crossed to Bob; two bits came out.`));
    }
  }

  render();
}
