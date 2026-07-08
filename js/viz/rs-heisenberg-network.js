/* rs-heisenberg-network.js — Interactive: quantum computation in the Heisenberg
 * picture (paper §2–§3). The two-qubit network of the paper: Hadamard on S, then
 * cnot (S controls M), then a chooseable third gate. Step through time and watch
 * the DESCRIPTORS evolve — as symbolic expressions and as live 4×4 matrices —
 * while the Heisenberg state |Ψ⟩ = |1,1;0⟩ never changes.
 * Matrices are computed numerically (q(t) = U†(t) q(0) U(t)) and shown in the
 * fixed t=0 z-eigenbasis. Zero-library DOM + rs-common matrix toolkit.
 */
import {
  h, tex, texSpan, C, mmul, mscale, dagger, kron, ident,
  I2, SX, SY, SZ, HAD, expval, matrixGrid, updateMatrixGrid, matWrap, meter, cssVar,
} from "./rs-common.js";
import { makeBadge } from "./kit.js";

/* Qubit order: slot 1 = S, slot 2 = M (matches eq. 3.1). */
const qS = { x: kron(SX, I2), y: kron(SY, I2), z: kron(SZ, I2) };
const qM = { x: kron(I2, SX), y: kron(I2, SY), z: kron(I2, SZ) };
const I4 = ident(4);

/* Gate unitaries in the fixed matrix representation. */
const U_H_S = kron(HAD, I2);
/* cnot: control S (flips M when S holds −1). Basis order |S,M⟩: ++, +-, -+, -- */
const U_CNOT = [
  [C(1), C(0), C(0), C(0)],
  [C(0), C(1), C(0), C(0)],
  [C(0), C(0), C(0), C(1)],
  [C(0), C(0), C(1), C(0)],
];
const U_NOT_M = kron(I2, SX);

/* Heisenberg state |Ψ⟩ = |1,1;0⟩ (both z-observables sharp at 1 at t=0). */
const PSI = [C(1), C(0), C(0), C(0)];

/* Descriptor expression strings per time (from eqs. 3.2, 3.3, 3.6). */
const EXPR = {
  0: {
    S: "\\hat{\\boldsymbol q}_S^{(0)} = (\\hat q_{Sx},\\ \\hat q_{Sy},\\ \\hat q_{Sz})",
    M: "\\hat{\\boldsymbol q}_M^{(0)} = (\\hat q_{Mx},\\ \\hat q_{My},\\ \\hat q_{Mz})",
  },
  1: {
    S: "\\hat{\\boldsymbol q}_S^{(1)} = (\\hat q_{Sz},\\ -\\hat q_{Sy},\\ \\hat q_{Sx})",
    M: "\\hat{\\boldsymbol q}_M^{(1)} = (\\hat q_{Mx},\\ \\hat q_{My},\\ \\hat q_{Mz})",
  },
  2: {
    S: "\\hat{\\boldsymbol q}_S^{(2)} = (\\hat q_{Sz}\\hat q_{Mx},\\ -\\hat q_{Sy}\\hat q_{Mx},\\ \\hat q_{Sx})",
    M: "\\hat{\\boldsymbol q}_M^{(2)} = (\\hat q_{Mx},\\ \\hat q_{My}\\hat q_{Sx},\\ \\hat q_{Mz}\\hat q_{Sx})",
  },
};
const EXPR3 = {
  wire: {
    S: EXPR[2].S.replace("(2)", "(3)"),
    M: EXPR[2].M.replace("(2)", "(3)"),
  },
  notM: {
    S: EXPR[2].S.replace("(2)", "(3)"),
    M: "\\hat{\\boldsymbol q}_M^{(3)} = (\\hat q_{Mx},\\ -\\hat q_{My}\\hat q_{Sx},\\ -\\hat q_{Mz}\\hat q_{Sx})",
  },
  cnot2: {
    S: "\\hat{\\boldsymbol q}_S^{(3)} = (\\hat q_{Sz},\\ -\\hat q_{Sy},\\ \\hat q_{Sx})",
    M: "\\hat{\\boldsymbol q}_M^{(3)} = (\\hat q_{Mx},\\ \\hat q_{My},\\ \\hat q_{Mz})",
  },
};
const GATE3_U = { wire: I4, notM: U_NOT_M, cnot2: U_CNOT };

export default function init(el) {
  let t = 0;            // 0..3
  let gate3 = "wire";   // wire | notM | cnot2

  /* total circuit unitary up to time t */
  function Utot(time) {
    let U = I4;
    if (time >= 1) U = mmul(U_H_S, U);
    if (time >= 2) U = mmul(U_CNOT, U);
    if (time >= 3) U = mmul(GATE3_U[gate3], U);
    return U;
  }
  function descAt(time) {
    const U = Utot(time), Ud = dagger(U);
    const ev = (A) => mmul(Ud, mmul(A, U));
    return {
      Sz: ev(qS.z), Mz: ev(qM.z),
      MzSz: ev(mmul(qM.z, qS.z)),
    };
  }

  /* ----- controls: timeline ----- */
  const stepBtns = [0, 1, 2, 3].map((k) =>
    h("button", { class: "rs-btn", type: "button" }, `t = ${k}`));
  const gateSel = h("select", { class: "rs-btn", "aria-label": "Gate applied between t=2 and t=3" },
    h("option", { value: "wire" }, "unit wire (do nothing)"),
    h("option", { value: "notM" }, "not on M"),
    h("option", { value: "cnot2" }, "cnot again (undo!)"));
  el.append(h("div", { class: "rs-controls" },
    h("span", { class: "rs-group" }, "Time:", ...stepBtns),
    h("span", { class: "rs-group" }, "3rd-step gate:", gateSel)));

  /* self-labeling badges */
  const badgeSharp = makeBadge("S bit: sharp", "branch");
  const badgeEnt = makeBadge("no entanglement yet", "entangle");
  el.append(h("div", { class: "rs-badges" }, badgeSharp.el, badgeEnt.el));

  const gateLine = h("div", { class: "rs-note" });
  el.append(gateLine);

  /* ----- layout: descriptors (left) vs fixed state (right) ----- */
  const exprS = h("div", { class: "rs-pict-expr" });
  const exprM = h("div", { class: "rs-pict-expr" });
  const gridSz = matrixGrid(qS.z);
  const gridMz = matrixGrid(qM.z);
  const leftCol = h("div", { class: "rs-col" },
    h("h4", {}, "Descriptors — evolving"),
    exprS, exprM,
    h("div", { style: "display:flex;flex-wrap:wrap;gap:1rem;margin-top:0.4rem" },
      matWrap("\\hat q_{Sz}^{(t)}", gridSz),
      matWrap("\\hat q_{Mz}^{(t)}", gridMz)));

  const badgeMath = texSpan("|\\Psi\\rangle = |1,1;\\,t{=}0\\rangle");
  const badge = h("div", { class: "rs-state-badge" },
    h("span", { class: "rs-state-tag" }, "never changes"), badgeMath);
  const mSz = meter("\\langle\\hat q_{Sz}^{(t)}\\rangle", cssVar("--qubit-1", "#4fc1e9"));
  const mMz = meter("\\langle\\hat q_{Mz}^{(t)}\\rangle", cssVar("--qubit-2", "#ed6a9c"));
  const mCorr = meter("\\langle\\hat q_{Mz}^{(t)}\\hat q_{Sz}^{(t)}\\rangle", cssVar("--accessible-info", "#f2c14e"));
  const rightCol = h("div", { class: "rs-col" },
    h("h4", {}, "Heisenberg state — fixed"),
    badge,
    h("div", { style: "margin-top:0.9rem" },
      h("h4", {}, "Expectation values in that fixed state"),
      mSz.row, mMz.row, mCorr.row));

  el.append(h("div", { class: "rs-cols" }, leftCol, rightCol));

  const note = h("div", { class: "rs-readout" });
  el.append(note);

  const NOTES = {
    0: "At t = 0 every z observable is sharp with value 1: the network starts in its standard slate. All physical information lives in the descriptors on the left; the state on the right is a fixed constant carrying none.",
    1: "The Hadamard gate transformed the descriptors of S (x and z swapped, y flipped) — eq. (3.3). Now ⟨q̂_Sz⟩ = 0 and ⟨q̂_Sz²⟩ = 1, so the system's stored bit is no longer sharp: it holds different values in different universes. The state vector on the right did not move.",
    2: "The cnot gate — the perfect-measurement gate, eq. (3.5) — wove the two triples together: M's y and z descriptors picked up factors of S's observables. The record now matches the recorded: ⟨q̂_Mz q̂_Sz⟩ = 1 while each z alone averages 0. That correlation, carried by the descriptors, is the entanglement out of which the two universes are made.",
    "3wire": "The unit wire changes nothing: descriptors and expectation values all hold steady. Universes persist while the record persists.",
    "3notM": "A not on M flips the signs of its y and z descriptors — eq. (2.7) — but the record still matches: ⟨q̂_Mz q̂_Sz⟩ = −1 is sharp. The universes persist, with the record's convention inverted.",
    "3cnot2": "A second cnot undid the measurement: the descriptors returned exactly to their t = 1 form and the entanglement is gone. This is an interference experiment — the two universes merged back together, and no record remains.",
  };

  function render() {
    stepBtns.forEach((b, k) => b.classList.toggle("active", k === t));
    gateSel.disabled = false;
    const key = t === 3 ? gate3 : t;
    const ex = t === 3 ? EXPR3[gate3] : EXPR[t];
    tex(exprS, ex.S, true);
    tex(exprM, ex.M, true);
    const d = descAt(t);
    updateMatrixGrid(gridSz, d.Sz);
    updateMatrixGrid(gridMz, d.Mz);
    const vSz = expval(PSI, d.Sz), vCorr = expval(PSI, d.MzSz);
    mSz.set(vSz);
    mMz.set(expval(PSI, d.Mz));
    mCorr.set(vCorr);
    // badges track the live expectation values
    badgeSharp.set(Math.abs(Math.abs(vSz) - 1) < 1e-9 ? "S bit: sharp" : "S bit: no sharp value", "branch");
    const corrSharp = Math.abs(Math.abs(vCorr) - 1) < 1e-9;
    const entangled = corrSharp && Math.abs(vSz) < 1e-9;
    badgeEnt.set(
      entangled ? "entanglement: record ⇄ system" : (corrSharp ? "correlated record" : "no entanglement yet"),
      entangled ? "entangle" : "branch");
    const gateName = ["", "Hadamard on S", "cnot (S controls M)",
      { wire: "unit wire", notM: "not on M", cnot2: "cnot again" }[gate3]][t];
    gateLine.textContent = t === 0
      ? "Gate sequence: t0 —[H on S]→ t1 —[cnot]→ t2 —[your choice]→ t3"
      : `Last gate applied: ${gateName}. Matrices are shown in the fixed t = 0 z-eigenbasis; they change because the observables evolve, not the basis.`;
    note.textContent = NOTES[t === 3 ? `3${gate3}` : t];
  }

  stepBtns.forEach((b, k) => b.addEventListener("click", () => { t = k; render(); }));
  gateSel.addEventListener("change", () => { gate3 = gateSel.value; if (t === 3) render(); else { t = 3; render(); } });

  render();
}
