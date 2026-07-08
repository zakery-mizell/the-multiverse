/* rs-relative-descriptors.js — Interactive: THE Heisenberg relative-state
 * construction (paper §3, eqs. 3.9–3.12). Take the measurer's descriptors at
 * t = 2 and multiply them by a projector of the measured observable's PVM to
 * obtain the relative descriptors — the instance of the measurer living in one
 * universe. Live 4×4 matrices (computed numerically, displayed in the
 * instantaneous eigenbasis of the measured observable so the two universes
 * appear as blocks), the relative-algebra check (square = the projector), and
 * the conditional expectation values (3.12). Zero-library DOM.
 */
import {
  h, tex, texSpan, C, mmul, madd, mscale, kron, ident,
  I2, SX, SY, SZ, HAD, expval, matrixGrid, updateMatrixGrid, matWrap, cssVar,
  matEqualCount, verdictLine,
} from "./rs-common.js";
import { makeBadge, makeCallout } from "./kit.js";

/* Time-0 representation, slot order (S, M) as in eq. (3.1). */
const q = {
  Sx: kron(SX, I2), Sy: kron(SY, I2), Sz: kron(SZ, I2),
  Mx: kron(I2, SX), My: kron(I2, SY), Mz: kron(I2, SZ),
};
const I4 = ident(4);

/* Descriptors at t = 2 (eq. 3.6), in terms of time-0 operators:
 * q_M^(2) = ( q_Mx, q_My q_Sx, q_Mz q_Sx ); measured observable q_Sz^(2) = q_Sx. */
const M2 = { x: q.Mx, y: mmul(q.My, q.Sx), z: mmul(q.Mz, q.Sx) };
const QSZ2 = q.Sx;
const P1 = mscale(madd(I4, QSZ2), 0.5);
const Pm1 = mscale(madd(I4, mscale(QSZ2, -1)), 0.5);

/* Display-basis change: eigenbasis of q_Sz^(2) = Hadamard on the S slot.
 * B is its own inverse, so display(A) = B A B. */
const B = kron(HAD, I2);
const disp = (A) => mmul(B, mmul(A, B));

/* Heisenberg state |1,1;0⟩ in the display basis: B|00⟩. */
const PSI_DISP = [C(Math.SQRT1_2), C(0), C(Math.SQRT1_2), C(0)];

const COMP_TEX = { x: "\\hat q_{Mx}^{(2)}", y: "\\hat q_{My}^{(2)}", z: "\\hat q_{Mz}^{(2)}" };

export default function init(el) {
  let comp = "z";        // which component of the measurer's triple
  let proj = "1";        // "1" | "-1" | null (no projector yet)
  let showSquare = false;

  /* ----- controls ----- */
  const compBtns = ["x", "y", "z"].map((c) =>
    h("button", { class: "rs-btn", type: "button" }, `${c} component`));
  const btnP1 = h("button", { class: "rs-btn rs-btn--a", type: "button" });
  tex(btnP1, "\\times\\ \\hat P_{1}(\\hat q_{Sz}^{(2)})");
  const btnPm1 = h("button", { class: "rs-btn rs-btn--b", type: "button" });
  tex(btnPm1, "\\times\\ \\hat P_{-1}(\\hat q_{Sz}^{(2)})");
  const btnNone = h("button", { class: "rs-btn", type: "button" }, "no projector");
  const btnSq = h("button", { class: "rs-btn", type: "button" }, "square it");
  el.append(h("div", { class: "rs-controls" },
    h("span", { class: "rs-group" }, "Measurer descriptor:", ...compBtns),
    h("span", { class: "rs-group" }, "Condition on the record:", btnNone, btnP1, btnPm1),
    btnSq));

  /* ----- self-labeling badges ----- */
  const badgeEnt = makeBadge("entanglement: record ⇄ system", "entangle");
  const badgeUni = makeBadge("multiversal — both universes", "branch");
  el.append(h("div", { class: "rs-badges" }, badgeEnt.el, badgeUni.el));

  /* ----- matrices row ----- */
  const gridFull = matrixGrid(disp(M2.z));
  const gridProj = matrixGrid(disp(P1));
  const gridRel = matrixGrid(disp(mmul(M2.z, P1)));
  const wrapFull = matWrap("\\hat q_{Mz}^{(2)}", gridFull);
  const wrapProj = matWrap("\\hat P_{1}(\\hat q_{Sz}^{(2)})", gridProj);
  const wrapRel = matWrap("\\hat q_{(M,1)z}^{(2)}", gridRel);
  const times = h("div", { style: "align-self:center;font-size:1.3rem;color:var(--ink-faint)" }, "×");
  const equals = h("div", { style: "align-self:center;font-size:1.3rem;color:var(--ink-faint)" }, "=");
  el.append(h("div", { style: "display:flex;flex-wrap:wrap;gap:0.9rem;justify-content:center;margin:0.4rem 0" },
    wrapFull, times, wrapProj, equals, wrapRel));

  const legend = h("div", { class: "legend" },
    h("span", { class: "chip chip--branch-a" }, "universe where the record says 1"),
    h("span", { class: "chip chip--branch-b" }, "universe where the record says −1"));
  el.append(legend);

  /* ----- conditional expectation readout ----- */
  const condBox = h("div", { class: "rs-readout" });
  const condMath = h("div");
  const verdictSlot = h("div");
  const condNote = h("div", { class: "rs-note" });
  condBox.append(condMath, verdictSlot, condNote);
  el.append(condBox);

  el.append(makeCallout("Within-universe fact",
    "Definite outcomes are not built into the state — they are recovered, live, by multiplying a descriptor by a projector. The projector screens away the block belonging to the other record; what remains is a full qubit that saw one definite value. Nothing was collapsed; the other universe is still in the matrix, merely not in this description.",
    "branch"));

  /* block classifier in the display basis: rows/cols 0,1 = universe(+1 leaf),
   * rows/cols 2,3 = universe(−1 leaf). */
  function blockClass(active) {
    return (i, j) => {
      const iA = i < 2, jA = j < 2;
      if (iA && jA) return active === "-1" ? "rs-blk-dead" : "rs-blk-a";
      if (!iA && !jA) return active === "1" ? "rs-blk-dead" : "rs-blk-b";
      return null;
    };
  }

  function render() {
    compBtns.forEach((b) => b.classList.toggle("active", b.textContent.startsWith(comp)));
    btnP1.classList.toggle("active", proj === "1");
    btnPm1.classList.toggle("active", proj === "-1");
    btnNone.classList.toggle("active", proj === null);
    btnSq.classList.toggle("active", showSquare);
    btnSq.disabled = proj === null;

    const full = M2[comp];
    const P = proj === "1" ? P1 : proj === "-1" ? Pm1 : null;
    const sub = proj === "1" ? "(M,1)" : "(M,-1)";
    const compTex = COMP_TEX[comp];

    updateMatrixGrid(gridFull, disp(full), blockClass(null));
    tex(wrapFull.querySelector(".rs-mat-label"), compTex);

    if (P === null) {
      times.style.visibility = "hidden";
      wrapProj.style.display = "none";
      wrapRel.classList.remove("rs-mat-glow");
      updateMatrixGrid(gridRel, disp(full), blockClass(null));
      tex(wrapRel.querySelector(".rs-mat-label"), compTex + "\\ \\text{(absolute)}");
      tex(condMath,
        `\\langle ${compTex} \\rangle = ${fmtNum(expval(PSI_DISP, disp(full)))}
         \\qquad\\text{(multiversal average — not sharp for } z\\text{)}`, true);
      verdictSlot.textContent = "";
      badgeUni.set("multiversal — both universes", "branch");
      condNote.textContent =
        "This is the whole, multiversal measurer: both universes at once. Its z observable averages 0 because the two records, 1 and −1, both exist. Now condition on one record: multiply by a projector of the PVM.";
      return;
    }

    times.style.visibility = "visible";
    wrapProj.style.display = "";
    wrapRel.classList.add("rs-mat-glow");
    badgeUni.set(proj === "1" ? "inhabiting universe: record +1" : "inhabiting universe: record −1", "branch");
    updateMatrixGrid(gridProj, disp(P), blockClass(proj));
    tex(wrapProj.querySelector(".rs-mat-label"),
      proj === "1" ? "\\hat P_{1}(\\hat q_{Sz}^{(2)})" : "\\hat P_{-1}(\\hat q_{Sz}^{(2)})");

    const rel = mmul(full, P);
    if (!showSquare) {
      updateMatrixGrid(gridRel, disp(rel), blockClass(proj));
      tex(wrapRel.querySelector(".rs-mat-label"),
        `\\hat q_{${sub}${comp}}^{(2)} \\;\\overset{\\text{def}}{=}\\; ${compTex}\\,\\hat P_{${proj}}(\\hat q_{Sz}^{(2)})`);
    } else {
      const sq = mmul(rel, rel);
      updateMatrixGrid(gridRel, disp(sq), blockClass(proj));
      tex(wrapRel.querySelector(".rs-mat-label"),
        `\\bigl(\\hat q_{${sub}${comp}}^{(2)}\\bigr)^2 = \\hat P_{${proj}}(\\hat q_{Sz}^{(2)}) = \\hat 1_{${sub}}`);
    }

    // Provable money-shot: is (q̂rel)² literally the projector, entry for entry?
    if (showSquare) {
      const { equal, total } = matEqualCount(mmul(rel, rel), P);
      verdictSlot.textContent = "";
      verdictSlot.append(verdictLine(equal === total,
        equal === total
          ? `Relative unit verified: ${equal} of ${total} matrix entries equal P̂ exactly — the square of the relative descriptor IS the projector.`
          : `${total - equal} of ${total} entries differ.`));
    } else {
      verdictSlot.textContent = "";
    }

    const num = expval(PSI_DISP, disp(mmul(full, P)));
    const den = expval(PSI_DISP, disp(P));
    const cond = num / den;
    tex(condMath,
      `\\Bigl\\langle ${compTex} \\Bigr\\rangle_{M,${proj}}
       \\;\\overset{\\text{def}}{=}\\;
       \\frac{\\bigl\\langle ${compTex}\\,\\hat P_{${proj}}(\\hat q_{Sz}^{(2)})\\bigr\\rangle}
            {\\bigl\\langle \\hat P_{${proj}}(\\hat q_{Sz}^{(2)})\\bigr\\rangle}
       = \\frac{${fmtNum(num)}}{${fmtNum(den)}} = ${fmtNum(cond)}`, true);
    if (showSquare) {
      condNote.textContent =
        "The square of the relative descriptor is not the identity of the full two-qubit algebra — it is the projector itself. And the projector multiplies the relative descriptor back to itself unchanged. Those are exactly the properties of a unit element: the projector is the unit observable of this instance's own algebra. The instance is a fully-fledged qubit — quantum theory holds in full inside this universe.";
    } else if (comp === "z") {
      condNote.textContent =
        `Conditioned on the record ${proj === "1" ? "1" : "−1"}, the measurer's z observable is perfectly sharp at ${proj === "1" ? "1" : "−1"} — even though the multiversal average is 0. Definite outcomes are within-universe facts. The other universe's block of the matrix has been screened to zero: this is the instance that saw ${proj === "1" ? "1" : "−1"}, described by eq. (3.9).`;
    } else {
      condNote.textContent =
        "The projector screens the measurer's observables through the yes-or-no question that picks out one universe: the block belonging to the other record is zeroed, and the conditional statistics (eq. 3.12) are those of this instance alone. Note the conditioning is on the SYSTEM's measured observable — the projector and the measurer's descriptors commute, so the order of the product is irrelevant and the result is Hermitian.";
    }
  }

  function fmtNum(v) {
    const r = Math.round(v * 100) / 100;
    return Object.is(r, -0) ? "0" : String(r);
  }

  compBtns.forEach((b, i) => b.addEventListener("click", () => { comp = "xyz"[i]; render(); }));
  btnP1.addEventListener("click", () => { proj = "1"; render(); });
  btnPm1.addEventListener("click", () => { proj = "-1"; render(); });
  btnNone.addEventListener("click", () => { proj = null; showSquare = false; render(); });
  btnSq.addEventListener("click", () => { showSquare = !showSquare; render(); });

  render();
}
