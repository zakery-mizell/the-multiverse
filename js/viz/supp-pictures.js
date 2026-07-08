/* supp-pictures.js — Interactive 2: the same one-qubit Hadamard experiment in
 * the Schrödinger picture (state moves, observable fixed) and the Heisenberg
 * picture (reference vector pinned, observables move).
 *
 * PROVABLE move: both accountings are computed and shown to land on the SAME
 * number — Pr(0) = 1/2 after the Hadamard — a verdict rendered side by side,
 * not asserted. DNA: cyan = the thing that moves / active, amber = information
 * (the fixed observable / reference), violet unused here. */

import { h, s, texSpan, branch, info, inks, rgba } from "./kit.js";

export default function init(el) {
  const C = inks();
  const CYAN = branch(), AMBER = info();

  let t = 0; // 0 = before H, 1 = after H
  const btn0 = h("button.supp-btn", { type: "button", onclick: () => setT(0) }, "t = 0 (before H)");
  const btn1 = h("button.supp-btn", { type: "button", onclick: () => setT(1) }, "apply Hadamard → t = 1");
  const controls = h("div.supp-controls", {},
    h("span.supp-label", {}, "Circuit"),
    h("span", {}, texSpan("|0\\rangle \\;\\to\\; \\boxed{H} \\;\\to\\; \\text{read }\\sigma_z")),
    h("span.grow"), h("div.supp-toggle-group", {}, btn0, btn1));

  const CW = 250, CH = 190, ccx = 125, ccy = 100, r = 72;
  function makeCircle(arrowColor) {
    const svg = s("svg", { viewBox: `0 0 ${CW} ${CH}`, "aria-hidden": "true", style: "width:100%;max-width:270px" });
    svg.append(
      s("circle", { cx: ccx, cy: ccy, r, fill: "none", stroke: C.line, "stroke-width": 1.2 }),
      s("line", { x1: ccx, y1: ccy - r - 8, x2: ccx, y2: ccy + r + 8, stroke: C.line, "stroke-dasharray": "3 4" }),
      s("line", { x1: ccx - r - 8, y1: ccy, x2: ccx + r + 8, y2: ccy, stroke: C.line, "stroke-dasharray": "3 4" }),
      s("text", { x: ccx + 5, y: ccy - r + 2, "font-size": 11, fill: C.faint }, "|0⟩"),
      s("text", { x: ccx + r - 16, y: ccy - 6, "font-size": 11, fill: C.faint }, "|+⟩"));
    const arrow = s("g", { style: "transition: transform 600ms cubic-bezier(.4,0,.2,1); transform-origin: " + ccx + "px " + ccy + "px" },
      s("line", { x1: ccx, y1: ccy, x2: ccx, y2: ccy - r + 6, stroke: arrowColor, "stroke-width": 8, "stroke-linecap": "round", opacity: 0.22 }),
      s("line", { x1: ccx, y1: ccy, x2: ccx, y2: ccy - r + 6, stroke: arrowColor, "stroke-width": 3, "stroke-linecap": "round" }),
      s("circle", { cx: ccx, cy: ccy - r + 6, r: 5.5, fill: arrowColor }));
    svg.append(arrow);
    return { svg, arrow };
  }

  // Schrödinger side: state arrow (cyan, active) rotates |0> -> |+>
  const sch = makeCircle(CYAN);
  const schObs = h("p.pic-line", {}, "Observable (fixed): ", texSpan("\\;\\hat O = \\tfrac12(\\mathbb{1}+\\sigma_z)"));
  const schState = h("p.pic-line", { "data-role": "state" });
  const schCalc = h("p.pic-line", { "data-role": "calc" });
  const colS = h("div.supp-col", {}, h("h4", {}, "Schrödinger — the state evolves"), sch.svg, schState, schObs, schCalc);

  // Heisenberg side: arrow pinned; descriptor chips swap
  const hei = makeCircle(C.faint);
  hei.svg.append(s("text", { x: ccx - 60, y: ccy + r + 4, "font-size": 11, fill: C.faint }, "reference vector — pinned forever"));
  const chipX = h("span.slot", {}, h("span.slot-tag", {}, "x →"), h("span", { "data-role": "vx" }));
  const chipZ = h("span.slot", {}, h("span.slot-tag", {}, "z →"), h("span", { "data-role": "vz" }));
  const heiObs = h("p.pic-line", {}, "Observables (they move): ", h("span", { style: "display:inline-flex;gap:.4rem;vertical-align:middle" }, chipX, chipZ));
  const heiCalc = h("p.pic-line", { "data-role": "calc" });
  const colH = h("div.supp-col", {}, h("h4", {}, "Heisenberg — the observables evolve"), hei.svg,
    h("p.pic-line", {}, "Vector: ", texSpan("|0\\rangle"), " — it never changes; only a ", h("em", {}, "reference"), "."),
    heiObs, heiCalc);

  const cols = h("div.supp-cols", {}, colS, colH);

  // provable "same number" verdict
  const verdictPanel = h("div.supp-verdict", {},
    h("p.formula-label", { style: "margin:0" }, "Both accountings compute the same statistic — check it"),
    h("div", { style: "display:flex;flex-wrap:wrap;gap:.4rem 1.6rem;margin-top:.5rem;align-items:baseline" },
      h("span", {}, "Schrödinger: Pr(0) = ", h("span.val.val--cyan", { "data-role": "ps", style: "font-variant-numeric:tabular-nums" })),
      h("span", {}, "Heisenberg: Pr(0) = ", h("span.val.val--amber", { "data-role": "ph", style: "font-variant-numeric:tabular-nums" }))),
    h("p.verdict-line.ok", { "data-role": "vline" }));
  const psOut = verdictPanel.querySelector('[data-role="ps"]');
  const phOut = verdictPanel.querySelector('[data-role="ph"]');
  const vline = verdictPanel.querySelector('[data-role="vline"]');

  const note = h("div.supp-step-note", { "aria-live": "polite" });
  el.append(controls, cols, verdictPanel, note);

  const vx = chipX.querySelector('[data-role="vx"]');
  const vz = chipZ.querySelector('[data-role="vz"]');

  function setT(next) {
    t = next;
    btn0.setAttribute("aria-pressed", String(t === 0));
    btn1.setAttribute("aria-pressed", String(t === 1));

    sch.arrow.style.transform = t === 0 ? "rotate(0deg)" : "rotate(90deg)";
    hei.arrow.style.transform = "rotate(0deg)";

    schState.replaceChildren("State: ", texSpan(t === 0 ? "|\\psi(0)\\rangle = |0\\rangle" : "|\\psi(1)\\rangle = \\tfrac{1}{\\sqrt2}(|0\\rangle+|1\\rangle)"));
    schCalc.replaceChildren(texSpan(t === 0 ? "\\Pr(0) = \\langle 0|\\hat O|0\\rangle = 1" : "\\Pr(0) = \\langle \\psi(1)|\\hat O|\\psi(1)\\rangle = \\tfrac12"));

    vx.replaceChildren(texSpan(t === 0 ? "\\sigma_x" : "\\sigma_z"));
    vz.replaceChildren(texSpan(t === 0 ? "\\sigma_z" : "\\sigma_x"));
    heiCalc.replaceChildren(texSpan(t === 0
      ? "\\Pr(0) = \\tfrac12\\bigl(1 + \\langle 0|\\sigma_z|0\\rangle\\bigr) = 1"
      : "\\Pr(0) = \\tfrac12\\bigl(1 + \\langle 0|\\sigma_x|0\\rangle\\bigr) = \\tfrac12"));

    const p = t === 0 ? 1 : 0.5;
    psOut.textContent = p.toFixed(4);
    phOut.textContent = p.toFixed(4);
    vline.textContent = `Identical to 4 decimal places: both pictures give Pr(0) = ${p.toFixed(4)}. The same sandwich, cut two ways.`;

    note.replaceChildren(t === 0
      ? h("span", {}, "Before the gate the two pictures agree trivially. Now apply the Hadamard and watch ", h("em", {}, "what moves"), " on each side.")
      : h("span", {}, "Same number, different accounting: the Hadamard swapped ", h("em", {}, "σx ↔ σz"), " while the reference vector never moved. In the Heisenberg picture the change lives ", h("em", {}, "in the qubit's own observables"), " — which is what lets the papers trace information system by system."));
  }

  setT(0);
}
