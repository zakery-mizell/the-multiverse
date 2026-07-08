/* supp-relative-state.js — Interactive 3: Everett's measurement chain.
 * Step through system → apparatus → observer entanglement; then select a branch
 * to read off the relative state. No collapse anywhere — every term survives.
 *
 * SIGNATURE MOVE: a NEVER-EXACTLY-ZERO live readout. Real measurement records
 * are never perfectly orthogonal, so the overlap between the two branches
 * decays as the record spreads to more systems but is floored above zero —
 * ⟨branch overlap⟩ ≈ X, shown in violet with honest scientific notation. This
 * is the physical subtlety the reference relative-states chapter foregrounds.
 * DNA: cyan = system / observer / active branch, amber = apparatus record,
 * violet = entanglement links / overlap. */

import { h, s, texSpan, branch, info, entangle, inks, rgba, makeReadout, fmtSci } from "./kit.js";

export default function init(el) {
  const C = inks();
  const CYAN = branch(), AMBER = info(), VIOLET = entangle();

  const STEPS = [
    { label: "0 · Prepared",
      state: "\\underbrace{\\tfrac{1}{\\sqrt2}\\bigl(|0\\rangle+|1\\rangle\\bigr)}_{S}\\;\\otimes\\;|\\text{ready}\\rangle_A\\;\\otimes\\;|\\text{ready}\\rangle_O",
      note: ["The qubit ", "S", " is in superposition; apparatus and observer stand ready. One global state, fully unitary."], links: 0 },
    { label: "1 · A measures S",
      state: "\\tfrac{1}{\\sqrt2}\\Bigl(|0\\rangle\\,|\\text{``0''}\\rangle_A + |1\\rangle\\,|\\text{``1''}\\rangle_A\\Bigr)\\otimes|\\text{ready}\\rangle_O",
      note: ["The measurement is an ordinary interaction (a perfect cnot): the pointer correlates with the qubit. ", "Both terms survive", " — nothing collapsed."], links: 1 },
    { label: "2 · O reads A",
      state: "\\tfrac{1}{\\sqrt2}\\Bigl(|0\\rangle\\,|\\text{``0''}\\rangle_A\\,|\\text{saw }0\\rangle_O + |1\\rangle\\,|\\text{``1''}\\rangle_A\\,|\\text{saw }1\\rangle_O\\Bigr)",
      note: ["The observer's memory joins the correlation. Two observer configurations now exist, each with a definite, self-consistent record. ", "All outcomes are realized."], links: 2 },
    { label: "3 · Relative states",
      state: "\\tfrac{1}{\\sqrt2}\\Bigl(|0\\rangle\\,|\\text{``0''}\\rangle_A\\,|\\text{saw }0\\rangle_O + |1\\rangle\\,|\\text{``1''}\\rangle_A\\,|\\text{saw }1\\rangle_O\\Bigr)",
      note: ["Select a branch below to extract the state of S ", "relative to", " that observer record. Each copy of the observer sees one definite outcome; neither is the 'real' one — both are."], links: 2 },
  ];

  let step = 0, selected = null;

  const prev = h("button.supp-btn", { type: "button", onclick: () => go(step - 1) }, "← Back");
  const next = h("button.supp-btn", { type: "button", onclick: () => go(step + 1) }, "Next →");
  const stepLabel = h("span.supp-label", { "aria-live": "polite" });
  // honest, floored overlap readout (violet = interference/entanglement)
  const overlap = makeReadout({ label: "⟨branch overlap⟩ ≈", floor: 2e-6, format: (v) => fmtSci(v, 1), minWidth: "8ch" });
  overlap.el.style.color = "var(--violet)";
  const controls = h("div.supp-controls", {}, prev, next, h("span.grow"), overlap.el, stepLabel);

  // diagram
  const W = 640, DH = 158;
  const svg = s("svg", { viewBox: `0 0 ${W} ${DH}`, role: "img",
    "aria-label": "System, apparatus and observer boxes joined by correlation links; the global state stays unitary as each correlation forms" });
  const boxes = [
    { x: 60, label: "S", sub: "qubit", color: CYAN },
    { x: 270, label: "A", sub: "apparatus", color: AMBER },
    { x: 480, label: "O", sub: "observer", color: CYAN },
  ];
  const wave = (x1, x2, y) => {
    let d = `M ${x1} ${y}`; const n = 8, dx = (x2 - x1) / n;
    for (let k = 0; k < n; k++) d += ` q ${dx / 2} ${k % 2 ? 10 : -10} ${dx} 0`;
    return d;
  };
  const mkLink = (x1, x2) => {
    const g = s("g", { opacity: 0, style: "transition:opacity 500ms ease" });
    // violet entanglement waves, layered for additive-glow feel
    g.append(
      s("path", { d: wave(x1, x2, 75), fill: "none", stroke: rgba(VIOLET, 0.28), "stroke-width": 6 }),
      s("path", { d: wave(x1, x2, 75), fill: "none", stroke: VIOLET, "stroke-width": 2 }));
    return g;
  };
  const linkSA = mkLink(160, 270), linkAO = mkLink(370, 480);
  svg.append(linkSA, linkAO);
  for (const b of boxes) {
    svg.append(
      s("rect", { x: b.x, y: 40, width: 100, height: 70, rx: 12, fill: C.bg1, stroke: b.color, "stroke-width": 1.6 }),
      s("text", { x: b.x + 50, y: 76, "text-anchor": "middle", "font-size": 24, "font-weight": 700, fill: b.color }, b.label),
      s("text", { x: b.x + 50, y: 98, "text-anchor": "middle", "font-size": 12, fill: C.dim }, b.sub));
  }
  svg.append(
    s("text", { x: 215, y: 132, "text-anchor": "middle", "font-size": 11, fill: C.faint }, "measurement = unitary interaction"),
    s("text", { x: 425, y: 132, "text-anchor": "middle", "font-size": 11, fill: C.faint }, "reading = another one"));

  const stateLine = h("div.formula-block", { style: "margin-top:0.75rem" },
    h("p.formula-label", {}, "The global state — watch that no term ever disappears"),
    h("div", { "data-role": "state", style: "overflow-x:auto" }));
  const stateOut = stateLine.querySelector('[data-role="state"]');

  const mkBranch = (which) => {
    const cls = which === 0 ? "branch-a" : "branch-b";
    return h(`button.supp-branch.${cls}`, { type: "button", onclick: () => pick(which) },
      h("span.b-dot"), h("span", {}, `Branch ${which === 0 ? "A" : "B"}: the observer who saw ${which}`),
      h("span", { style: "margin-left:auto" }, texSpan(`\\text{relative state of } S = |${which}\\rangle`)));
  };
  const branchA = mkBranch(0), branchB = mkBranch(1);
  const branchWrap = h("div", { style: "display:none" }, branchA, branchB);
  const note = h("div.supp-step-note.note--branch", { "aria-live": "polite" });

  el.append(controls, svg, stateLine, branchWrap, note);

  // overlap model: each correlated system multiplies distinguishability by a
  // near-orthogonal factor; overlap ~ base^(links) — decays, never exactly 0.
  function overlapValue() {
    const base = 0.031;
    const v = step === 0 ? 0.5 : Math.pow(base, STEPS[step].links);
    overlap.set(v);
  }

  function pick(which) {
    selected = selected === which ? null : which;
    renderBranches();
    if (selected !== null) {
      const other = selected === 0 ? 1 : 0;
      note.replaceChildren(h("span", {},
        `Relative to the record "saw ${selected}", S is in `, texSpan(`|${selected}\\rangle`),
        ` and the apparatus reads "${selected}" — a completely consistent world. `,
        h("em", {}, `The branch with outcome ${other} is just as real`),
        "; its observer would say exactly the same thing. What looks like a random single outcome is what one branch looks like from inside."));
    } else {
      note.replaceChildren(...STEPS[3].note.map((tx, i) => (i % 2 ? h("em", {}, tx) : tx)));
    }
  }

  function renderBranches() {
    for (const [b, which] of [[branchA, 0], [branchB, 1]]) {
      b.classList.toggle("selected", selected === which);
      b.classList.toggle("dimmed", selected !== null && selected !== which);
    }
  }

  function go(n) {
    step = Math.max(0, Math.min(STEPS.length - 1, n));
    selected = null; renderBranches();
    const st = STEPS[step];
    prev.disabled = step === 0; next.disabled = step === STEPS.length - 1;
    stepLabel.textContent = st.label;
    stateOut.replaceChildren(texSpan(st.state));
    linkSA.style.opacity = st.links >= 1 ? 1 : 0;
    linkAO.style.opacity = st.links >= 2 ? 1 : 0;
    branchWrap.style.display = step === 3 ? "block" : "none";
    note.replaceChildren(...st.note.map((tx, i) => (i % 2 ? h("em", {}, tx) : tx)));
    overlapValue();
  }

  go(0);
}
