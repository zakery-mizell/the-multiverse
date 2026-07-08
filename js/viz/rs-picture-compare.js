/* rs-picture-compare.js — Interactive: the SAME branching experiment (Hadamard
 * then cnot, paper §3) narrated simultaneously in the two pictures. Left panel:
 * Schrödinger — the state vector moves and branches, observables fixed. Right
 * panel: Heisenberg — the descriptors move, the state fixed, and the split is
 * carried by descriptors of S and M only (local). Shared time stepper.
 * Zero-library DOM/SVG.
 */
import {
  h, s, tex, cssVar, REDUCED,
  C, mmul, dagger, kron, ident, I2, SX, SZ, HAD, expval,
} from "./rs-common.js";
import { makeBadge } from "./kit.js";

/* --- the two-qubit branching experiment, computed both ways --- */
/* Slot order (S, M): kron(A_S, B_M). State |Ψ(0)⟩ = |1,1⟩ = |00⟩. */
const qSz = kron(SZ, I2), qMz = kron(I2, SZ);
const qSz2 = mmul(qSz, qSz);          // = identity, ⟨·⟩ = 1 always
const qMzSz = mmul(qMz, qSz);         // record ⇄ system correlation
const U_H = kron(HAD, I2);
const U_CNOT = [                       // control S flips M
  [C(1), C(0), C(0), C(0)],
  [C(0), C(1), C(0), C(0)],
  [C(0), C(0), C(0), C(1)],
  [C(0), C(0), C(1), C(0)],
];
const I4 = ident(4);
function Utot(t) {
  let U = I4;
  if (t >= 1) U = mmul(U_H, U);
  if (t >= 2) U = mmul(U_CNOT, U);
  return U;
}
const PSI0 = [C(1), C(0), C(0), C(0)];
const OBS = [
  { tex: "\\langle\\hat q_{Sz}\\rangle", A: qSz },
  { tex: "\\langle\\hat q_{Sz}^{2}\\rangle", A: qSz2 },
  { tex: "\\langle\\hat q_{Mz}\\rangle", A: qMz },
  { tex: "\\langle\\hat q_{Mz}\\hat q_{Sz}\\rangle", A: qMzSz },
];
/* Schrödinger: state moves, operator fixed. Heisenberg: state fixed, operator moves. */
function PSI0col(U) {           // U|Ψ0⟩ as a state vector
  const v = [];
  for (let i = 0; i < 4; i++) { let s = [0, 0]; for (let j = 0; j < 4; j++) { const p = U[i][j], q = PSI0[j]; s = [s[0] + p[0] * q[0] - p[1] * q[1], s[1] + p[0] * q[1] + p[1] * q[0]]; } v.push(s); }
  return v;
}
function predictSchro(t, A) { return expval(PSI0col(Utot(t)), A); }
function predictHeis(t, A) { const U = Utot(t), Ud = dagger(U); return expval(PSI0, mmul(Ud, mmul(A, U))); }
const fmt = (v) => { const r = Math.round(v * 1000) / 1000; return Object.is(r, -0) ? "0" : r.toFixed(3).replace(/\.?0+$/, "") || "0"; };

export default function init(el) {
  const colA = cssVar("--branch-a", "#6fd3ff");
  const colB = cssVar("--branch-b", "#4aa8e0");
  const colEdge = cssVar("--edge-strong", "#34405a");
  const colInk = cssVar("--ink-muted", "#98a0b5");
  const colAcc = cssVar("--accent", "#ffc36b");

  let t = 0;

  /* stepper */
  const btns = [0, 1, 2].map((k) => h("button", { class: "rs-btn", type: "button" }, `t = ${k}`));
  const gateTag = h("span", { class: "rs-note" });
  el.append(h("div", { class: "rs-controls" }, h("span", { class: "rs-group" }, "Time:", ...btns), gateTag));

  /* --- left: Schrödinger --- */
  const sExpr = h("div", { class: "rs-pict-expr" });
  const sSvg = s("svg", { viewBox: "0 0 300 120", width: "100%", role: "img",
    "aria-label": "State vector branching diagram" });
  const sDiagram = s("g");
  sSvg.append(sDiagram);
  const sPanel = h("div", { class: "rs-pict" },
    h("h4", {}, "Schrödinger picture"),
    h("div", {},
      h("span", { class: "rs-fixed-tag rs-fixed-tag--moving" }, "state: moves"), " ",
      h("span", { class: "rs-fixed-tag rs-fixed-tag--fixed" }, "observables: fixed")),
    sExpr, sSvg,
    h("div", { class: "rs-note" }, "One state vector for everything; branching is a global fact about it."));

  /* --- right: Heisenberg --- */
  const hExprS = h("div", { class: "rs-pict-expr" });
  const hExprM = h("div", { class: "rs-pict-expr" });
  const hState = h("div", { class: "rs-pict-expr" });
  const hNote = h("div", { class: "rs-note" });
  const hPanel = h("div", { class: "rs-pict" },
    h("h4", {}, "Heisenberg picture"),
    h("div", {},
      h("span", { class: "rs-fixed-tag rs-fixed-tag--fixed" }, "state: fixed"), " ",
      h("span", { class: "rs-fixed-tag rs-fixed-tag--moving" }, "descriptors: move")),
    hState, hExprS, hExprM, hNote);

  el.append(h("div", { class: "rs-cols" }, sPanel, hPanel));

  /* ----- provable identical-predictions ledger ----- */
  const predBadge = makeBadge("predictions identical", "branch");
  const predHead = h("div", { class: "rs-badges", style: "margin-top:0.6rem" },
    h("span", { class: "rs-col", style: "min-width:0" },
      h("h4", { style: "margin:0" }, "Same numbers, computed two ways")),
    predBadge.el);
  const predTable = h("table", { class: "rs-predtable" });
  const predVerdictSlot = h("div");
  el.append(h("div", { class: "rs-readout" }, predHead, predTable, predVerdictSlot));

  function renderLedger() {
    predTable.textContent = "";
    predTable.append(h("tr", {},
      h("th", {}, "observable"),
      h("th", {}, "Schrödinger"),
      h("th", {}, "Heisenberg"),
      h("th", {}, "match")));
    let agree = 0;
    for (const o of OBS) {
      const vs = predictSchro(t, o.A), vh = predictHeis(t, o.A);
      const ok = Math.abs(vs - vh) < 1e-9;
      if (ok) agree++;
      const obsCell = h("td", { class: "rs-obs" });
      tex(obsCell, o.tex);
      predTable.append(h("tr", {},
        obsCell,
        h("td", { class: "rs-num rs-num--s" }, fmt(vs)),
        h("td", { class: "rs-num rs-num--h" }, fmt(vh)),
        h("td", { class: "rs-match" }, ok ? "✓" : "≠")));
    }
    predVerdictSlot.textContent = "";
    const all = agree === OBS.length;
    predVerdictSlot.append(h("div", { class: "rs-verdict " + (all ? "rs-ok" : "rs-bad") },
      all
        ? `Predictions identical: ${agree} of ${OBS.length} observables agree to 1×10⁻⁹. The state moved on the left and the observables moved on the right — every measurable number is the same.`
        : `${OBS.length - agree} of ${OBS.length} observables differ.`));
    predBadge.set(all ? "predictions identical" : "MISMATCH", all ? "branch" : "entangle");
  }

  const note = h("div", { class: "rs-readout" });
  el.append(note);

  const S_EXPR = [
    "|\\Psi(0)\\rangle = |1\\rangle_M|1\\rangle_S",
    "|\\Psi(1)\\rangle = \\tfrac{1}{\\sqrt2}\\,|1\\rangle_M(|1\\rangle_S + |{-1}\\rangle_S)",
    "|\\Psi(2)\\rangle = \\tfrac{1}{\\sqrt2}(\\textcolor{" + colA + "}{|1\\rangle_M|1\\rangle_S} + \\textcolor{" + colB + "}{|{-1}\\rangle_M|{-1}\\rangle_S})",
  ];
  const H_S = [
    "\\hat{\\boldsymbol q}_S^{(0)} = (\\hat q_{Sx},\\ \\hat q_{Sy},\\ \\hat q_{Sz})",
    "\\hat{\\boldsymbol q}_S^{(1)} = (\\hat q_{Sz},\\ -\\hat q_{Sy},\\ \\hat q_{Sx})",
    "\\hat{\\boldsymbol q}_S^{(2)} = (\\hat q_{Sz}\\hat q_{Mx},\\ -\\hat q_{Sy}\\hat q_{Mx},\\ \\hat q_{Sx})",
  ];
  const H_M = [
    "\\hat{\\boldsymbol q}_M^{(0)} = (\\hat q_{Mx},\\ \\hat q_{My},\\ \\hat q_{Mz})",
    "\\hat{\\boldsymbol q}_M^{(1)} = (\\hat q_{Mx},\\ \\hat q_{My},\\ \\hat q_{Mz})",
    "\\hat{\\boldsymbol q}_M^{(2)} = (\\hat q_{Mx},\\ \\hat q_{My}\\hat q_{Sx},\\ \\hat q_{Mz}\\hat q_{Sx})",
  ];
  const H_NOTE = [
    "Both descriptors in their pristine slot form (3.1); z observables sharp at 1.",
    "The Hadamard changed the descriptors of S alone. M's descriptors untouched: nothing about M happened.",
    "The cnot wove M's descriptors together with S's. Split into relative descriptors with the projectors P̂±1(q̂_Sz⁽²⁾): the split resides in S and M — no other system's descriptors changed.",
  ];
  const GATES = ["initial slate", "after the Hadamard on S", "after the cnot (the measurement)"];
  const NOTES = [
    "Same experiment, two descriptions. In the Schrödinger picture the arena is the moving state vector; in the Heisenberg picture the arena is the moving observables of each individual system, against a state that never budges.",
    "The superposition exists in both pictures: on the left as two components of the state; on the right as the fact that q̂_Sz⁽¹⁾ = q̂_Sx has no sharp value in the fixed state. Notice the Heisenberg description says exactly where the change happened: in S's descriptors.",
    "Branching, in both pictures. Left: two components of the universal state vector — but to extract a universe, a projector must act on the state of everything. Right: the same two universes appear as relative descriptors of S and of M individually — the foliation is local, and the rest of the world never enters the definition.",
  ];

  function drawSDiagram() {
    sDiagram.textContent = "";
    // worldline of the state vector: single line that forks at the cnot
    const y0 = 60;
    sDiagram.append(s("text", { x: 8, y: 14, fill: colInk, "font-size": 10 }, "|Ψ⟩"));
    if (t === 0) {
      sDiagram.append(s("circle", { cx: 40, cy: y0, r: 7, fill: colAcc }));
      sDiagram.append(s("line", { x1: 47, y1: y0, x2: 280, y2: y0, stroke: colEdge, "stroke-dasharray": "3 4" }));
    } else if (t === 1) {
      sDiagram.append(s("line", { x1: 40, y1: y0, x2: 150, y2: y0, stroke: colAcc, "stroke-width": 2 }));
      sDiagram.append(s("circle", { cx: 150, cy: y0, r: 7, fill: colAcc }));
      sDiagram.append(s("line", { x1: 157, y1: y0, x2: 280, y2: y0, stroke: colEdge, "stroke-dasharray": "3 4" }));
      sDiagram.append(s("text", { x: 88, y: y0 - 10, fill: colInk, "font-size": 10 }, "H"));
    } else {
      sDiagram.append(s("line", { x1: 40, y1: y0, x2: 150, y2: y0, stroke: colAcc, "stroke-width": 2 }));
      sDiagram.append(s("path", { d: `M 150 ${y0} C 190 ${y0}, 200 ${y0 - 28}, 265 ${y0 - 28}`, stroke: colA, "stroke-width": 2, fill: "none" }));
      sDiagram.append(s("path", { d: `M 150 ${y0} C 190 ${y0}, 200 ${y0 + 28}, 265 ${y0 + 28}`, stroke: colB, "stroke-width": 2, fill: "none" }));
      sDiagram.append(s("circle", { cx: 265, cy: y0 - 28, r: 6, fill: colA }));
      sDiagram.append(s("circle", { cx: 265, cy: y0 + 28, r: 6, fill: colB }));
      sDiagram.append(s("text", { x: 190, y: 18, fill: colInk, "font-size": 10 }, "cnot"));
    }
  }

  function render() {
    btns.forEach((b, k) => b.classList.toggle("active", k === t));
    gateTag.textContent = GATES[t];
    tex(sExpr, S_EXPR[t], true);
    drawSDiagram();
    tex(hState, "|\\Psi\\rangle = |1,1;\\,t{=}0\\rangle \\quad\\text{(fixed, forever)}", true);
    tex(hExprS, H_S[t], true);
    tex(hExprM, H_M[t], true);
    hNote.textContent = H_NOTE[t];
    note.textContent = NOTES[t];
    renderLedger();
  }

  btns.forEach((b, k) => b.addEventListener("click", () => { t = k; render(); }));
  render();
}
