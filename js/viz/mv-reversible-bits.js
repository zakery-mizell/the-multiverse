/* mv-reversible-bits.js — Interactive aid (a): a reversible classical network's
 * history at the level of individual bits, and a PROOF that it erases nothing.
 *
 * Four bits pass through NOT / CNOT / Toffoli gates. Step forwards and back
 * through time; because every gate is its own inverse, running the network
 * backwards from the final state reconstructs the input bit-for-bit. We don't
 * assert this — we COMPUTE the backward pass live and diff the reconstruction
 * against the original input in the DOM (kit.diffChars): "Bit-for-bit
 * identical: 0 of N bits differ." Click the input bits to change them and the
 * whole history — and the proof — recomputes deterministically.
 *
 * Signature moves: (1) provable, not asserted — the live backward-recovery
 * diff; (3) emergent — gates are actually applied both ways, never canned;
 * (5) semantic colour — cyan = active bit / branch, amber = information riding
 * a gate, plus a self-labelling "NO INFORMATION ERASED" badge.
 */

import {
  COLORS, svgEl, svgText, glowFilterDefs, controlsBar, ctlGroup, button, el, mulberry32, buildViz,
} from "./mv-common.js";
import { glowDot, makeBadge, diffChars, rgba } from "./kit.js";

const NB = 4;                    // bits B1..B4
const STEPS = 6;                 // computational steps
const W = 680, H = 250;
const M = { l: 58, r: 26, t: 34, b: 44 };

const PROGRAM = [
  [{ type: "NOT", bits: [2] }],
  [{ type: "CNOT", bits: [0, 1] }],
  [{ type: "TOFFOLI", bits: [0, 1, 3] }],
  [{ type: "CNOT", bits: [3, 2] }],
  [{ type: "NOT", bits: [0] }, { type: "CNOT", bits: [2, 3] }],
  [{ type: "TOFFOLI", bits: [1, 2, 0] }],
];

function applyGates(state, gates) {
  const s = state.slice();
  for (const g of gates) {
    const b = g.bits;
    if (g.type === "NOT") s[b[0]] ^= 1;
    else if (g.type === "CNOT") s[b[1]] ^= s[b[0]];
    else if (g.type === "TOFFOLI") s[b[2]] ^= s[b[0]] & s[b[1]];
  }
  return s;
}
/* every gate here is self-inverse, so a step is undone by re-applying it. */
const undoStep = (state, gates) => applyGates(state, gates);

export default function init(host, harness) {
  const rm = harness?.reducedMotion;
  let input = [1, 0, 1, 0];
  let cursor = 0; // current tick 0..STEPS
  let states = [];

  const api = buildViz(host, {
    ariaLabel: "Four bits pass through reversible NOT, CNOT and Toffoli gates; the network is run backwards from the final state to recover the input exactly.",
    hint: "Toggle the input bits at t = 0, then step to the end and read the proof.",
    caption: "<strong>The history of a classical computation, bit by bit.</strong> Every gate is invertible, so information is only ever moved, never erased — running the network backwards from any state reconstructs the input <strong>exactly</strong>. Cyan marks a set bit; amber highlights the bits an information-carrying gate acts on.",
    fallback: "A reversible 4-bit circuit of NOT, CNOT and Toffoli gates. Stepping backwards from the output recovers the input bit-for-bit, demonstrating that no information is erased.",
  });

  const X = (tick) => M.l + (tick / STEPS) * (W - M.l - M.r);
  const Y = (bit) => M.t + ((bit + 0.5) / NB) * (H - M.t - M.b);

  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}` });
  svg.append(glowFilterDefs("mvrb-glow", 2.2));
  api.stage.append(svg);

  // wires
  for (let b = 0; b < NB; b++) {
    svg.append(svgEl("line", { x1: X(0), y1: Y(b), x2: X(STEPS), y2: Y(b), stroke: COLORS.edgeStrong(), "stroke-width": 1 }));
    svg.append(svgText(M.l - 34, Y(b) + 4, `B${b + 1}`, "tick-label", { "font-size": 12 }));
  }
  for (let tk = 0; tk <= STEPS; tk++) {
    svg.append(svgText(X(tk), H - M.b + 30, `t=${tk}`, "tick-label", { "text-anchor": "middle" }));
  }

  // gates
  const gateG = svgEl("g");
  PROGRAM.forEach((gates, s) => {
    const gx = (X(s) + X(s + 1)) / 2;
    gates.forEach((g) => {
      const grp = svgEl("g", { class: "gate", "data-step": s });
      const ys = g.bits.map(Y);
      const lo = Math.min(...ys), hi = Math.max(...ys);
      if (g.bits.length > 1) grp.append(svgEl("line", { x1: gx, y1: lo, x2: gx, y2: hi, stroke: COLORS.inkMuted(), "stroke-width": 1.5 }));
      const tgt = g.bits[g.bits.length - 1];
      g.bits.slice(0, -1).forEach((c) => grp.append(svgEl("circle", { cx: gx, cy: Y(c), r: 3.5, fill: COLORS.inkMuted() })));
      const r = 8;
      grp.append(svgEl("circle", { cx: gx, cy: Y(tgt), r, fill: "none", stroke: COLORS.inkMuted(), "stroke-width": 1.5 }));
      grp.append(svgEl("line", { x1: gx - r, y1: Y(tgt), x2: gx + r, y2: Y(tgt), stroke: COLORS.inkMuted(), "stroke-width": 1.5 }));
      grp.append(svgEl("line", { x1: gx, y1: Y(tgt) - r, x2: gx, y2: Y(tgt) + r, stroke: COLORS.inkMuted(), "stroke-width": 1.5 }));
      const title = svgEl("title");
      title.textContent = `${g.type} gate — information moves only through this gate, with the bits that carry it`;
      grp.append(title);
      grp.addEventListener("pointerenter", () => hl(g, gx, true));
      grp.addEventListener("pointerleave", () => hl(g, gx, false));
      gateG.append(grp);
    });
  });
  svg.append(gateG);

  const hlG = svgEl("g");
  svg.append(hlG);
  function hl(g, gx, on) {
    hlG.replaceChildren();
    if (!on) return;
    for (const b of g.bits) {
      // amber = the information carried through the gate
      hlG.append(svgEl("line", {
        x1: gx - 26, y1: Y(b), x2: gx + 26, y2: Y(b),
        stroke: COLORS.amber(), "stroke-width": 3, "stroke-opacity": 0.7,
        "stroke-linecap": "round", filter: "url(#mvrb-glow)",
      }));
    }
  }

  const cellG = svgEl("g");
  svg.append(cellG);
  const cursorRect = svgEl("rect", {
    y: M.t - 16, height: H - M.t - M.b + 26, width: 26, rx: 7,
    fill: COLORS.amber(), "fill-opacity": 0.08, stroke: COLORS.amber(), "stroke-opacity": 0.5, "stroke-dasharray": "3 3",
  });
  svg.append(cursorRect);

  // --- controls + badge + proof panel ---
  const badge = makeBadge("REVERSIBLE · NO INFORMATION ERASED", "info");
  const stateRead = el("span", { class: "viz-readout", "aria-live": "off" }, "");
  const backBtn = button("◀ step back", () => { if (cursor > 0) { cursor--; render(); flash("Ran the step backwards — the earlier state is recovered exactly. Nothing was erased."); } });
  const fwdBtn = button("step forward ▶", () => { if (cursor < STEPS) { cursor++; render(); flash(cursor === STEPS ? "Output reached. The proof below runs the whole network backwards from here." : ""); } });
  const rndBtn = button("randomise input", () => {
    const r = mulberry32(Math.floor(Math.random() * 1e9));
    input = input.map(() => (r() > 0.5 ? 1 : 0));
    recompute(); render();
    flash("New input — the same gates now carry a different history, still perfectly recoverable.");
  });
  api.controls.append(
    controlsBar(ctlGroup(backBtn, fwdBtn, rndBtn), ctlGroup(stateRead), ctlGroup(badge.el)),
  );
  const note = el("p", { class: "viz-note", "aria-live": "polite" });
  api.controls.append(note);

  // the provable money shot: a live before/after of input vs backward-reconstruction
  const proofSlot = el("div");
  api.controls.append(proofSlot);

  function flash(msg) {
    note.textContent = msg || "Click the bits at t=0 to set the input. The whole history follows deterministically.";
  }

  function recompute() {
    states = [input.slice()];
    for (let s = 0; s < STEPS; s++) states.push(applyGates(states[s], PROGRAM[s]));
  }

  // run the network BACKWARD from the final state; this is the honest proof.
  function reconstructInput() {
    let s = states[STEPS].slice();
    for (let k = STEPS - 1; k >= 0; k--) s = undoStep(s, PROGRAM[k]);
    return s;
  }

  function bitStr(arr) { return arr.slice().reverse().join(""); }

  function renderProof() {
    const recovered = reconstructInput();
    const { el: diffEl } = diffChars(bitStr(input), bitStr(recovered), { label: "bits" });
    const wrap = el("div");
    const cap = el("p", { class: "viz-note" });
    cap.innerHTML = "<strong>Proof:</strong> run the whole network backwards from the output. Original input B4B3B2B1 vs. reconstruction:";
    wrap.append(cap, diffEl);
    proofSlot.replaceChildren(wrap);
  }

  function render() {
    cellG.replaceChildren();
    for (let tk = 0; tk <= STEPS; tk++) {
      for (let b = 0; b < NB; b++) {
        const v = states[tk][b];
        const beyond = tk > cursor;
        // additive glow behind a set (cyan) bit
        if (v && !beyond) {
          const gd = svgEl("circle", { cx: X(tk), cy: Y(b), r: 10, fill: rgba(COLORS.cyan(), 0.5), filter: "url(#mvrb-glow)" });
          cellG.append(gd);
        }
        const c = svgEl("circle", {
          cx: X(tk), cy: Y(b), r: 7.5,
          fill: v ? COLORS.cyan() : COLORS.inset(),
          "fill-opacity": beyond ? 0.22 : 1,
          stroke: v ? COLORS.cyan() : COLORS.edgeStrong(),
          "stroke-opacity": beyond ? 0.3 : 1,
          "stroke-width": 1.4,
          style: tk === 0 ? "cursor:pointer" : "",
        });
        if (tk === 0) {
          c.addEventListener("click", () => { input[b] ^= 1; recompute(); render(); flash(""); });
          const title = svgEl("title");
          title.textContent = `toggle input bit B${b + 1}`;
          c.append(title);
        }
        cellG.append(c);
        const lbl = svgText(X(tk), Y(b) + 3.4, String(v), "tick-label", { "text-anchor": "middle", "font-size": 9 });
        lbl.setAttribute("fill", v ? COLORS.inset() : COLORS.inkFaint());
        lbl.setAttribute("opacity", beyond ? 0.3 : 1);
        lbl.style.pointerEvents = "none";
        cellG.append(lbl);
      }
    }
    cursorRect.setAttribute("x", X(cursor) - 13);
    stateRead.textContent = `t = ${cursor}   b(t) = ${bitStr(states[cursor])}`;
    backBtn.disabled = cursor === 0;
    fwdBtn.disabled = cursor === STEPS;
    renderProof();
    void rm;
  }

  recompute();
  render();
  flash("");
}
