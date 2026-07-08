/* rs-schrodinger-relative.js — Interactive: Everett's relative-state
 * construction in the Schrödinger picture (paper §1, eqs. 1.1–1.3).
 * Run the model measurement; then apply a projector of the PVM to the full
 * post-measurement state vector and watch it extract (and renormalise) the
 * relative state for that outcome. Zero-library DOM/CSS.
 */
import { h, tex, REDUCED } from "./rs-common.js";
import { makeBadge, makeReadout } from "./kit.js";

const INV_SQRT2 = "1/\\sqrt{2}";
const OVERLAP_MAX = 3.0e-3;   /* residual overlap just after the split */
const OVERLAP_MIN = 2.0e-6;   /* asymptotic floor — visibly never zero */

export default function init(el, harness) {
  el.classList.add("rs-schro-rel");
  const rm = (harness && harness.reducedMotion) || REDUCED;

  /* ----- controls ----- */
  const btnMeasure = h("button", { class: "rs-btn", type: "button" }, "Run the measurement");
  const btnP1 = h("button", { class: "rs-btn rs-btn--a", type: "button", disabled: "" });
  tex(btnP1, "\\text{apply } \\hat P_1(\\hat q_z)");
  const btnPm1 = h("button", { class: "rs-btn rs-btn--b", type: "button", disabled: "" });
  tex(btnPm1, "\\text{apply } \\hat P_{-1}(\\hat q_z)");
  const btnReset = h("button", { class: "rs-btn", type: "button" }, "Reset");
  el.append(h("div", { class: "rs-controls" },
    btnMeasure, btnP1, btnPm1, btnReset));

  /* ----- self-labeling badges ----- */
  const badge = makeBadge("one system, superposed", "branch");
  el.append(h("div", { class: "rs-badges" }, badge.el));

  /* ----- component rows ----- */
  const rows = h("div", { class: "rs-rows" });
  el.append(rows);

  /* ----- never-exactly-zero residual-overlap readout ----- */
  let overlap = OVERLAP_MAX;
  const overlapReadout = makeReadout({ label: "⟨branch A₁ | branch A₂⟩ ≈", floor: OVERLAP_MIN });
  const overlapWrap = h("div", { class: "rs-badges", style: "margin-top:0.2rem" },
    overlapReadout.el, h("span", { class: "rs-live-floor", style: "color:var(--ink-faint);font-size:0.78rem" }, "never exactly 0"));
  overlapWrap.style.display = "none";
  overlapReadout.el.querySelector(".readout-value").style.color = "var(--violet)";
  overlapReadout.set(overlap);
  el.append(overlapWrap);

  function ketRow(ketTex, ampFrac, ampLabel, branch) {
    const ket = h("span", { class: "rs-ket" });
    tex(ket, ketTex);
    const fill = h("i", { style: `width:${ampFrac * 100}%` });
    const bar = h("span", { class: "rs-ampbar" }, fill);
    const amp = h("span", { class: "rs-amp" }, ampLabel);
    const row = h("div", { class: "rs-ketrow" + (branch ? ` rs-ketrow--${branch}` : "") },
      ket, bar, amp);
    row._set = (frac, label) => {
      fill.style.width = frac * 100 + "%";
      amp.textContent = label;
    };
    row._ket = ket;
    return row;
  }

  /* ----- live state readout ----- */
  const readout = h("div", { class: "rs-readout" });
  const readoutMath = h("div");
  const readoutNote = h("div", { class: "rs-note" });
  readout.append(readoutMath, readoutNote);
  el.append(readout);

  let state = "before"; // before | after | picked1 | pickedm1

  function render() {
    rows.textContent = "";
    // badge + overlap visibility track the state
    if (state === "before") { badge.set("one system, superposed", "branch"); overlapWrap.style.display = "none"; }
    else if (state === "picked1") { badge.set("inhabiting branch A₁ (record 1)", "branch"); overlapWrap.style.display = ""; }
    else if (state === "pickedm1") { badge.set("inhabiting branch A₂ (record −1)", "branch"); overlapWrap.style.display = ""; }
    else { badge.set("entangled → two relative states", "entangle"); overlapWrap.style.display = ""; }
    if (state === "before") {
      const r = ketRow(
        `|M\\rangle\\otimes${INV_SQRT2}\\,(|1\\rangle + |{-1}\\rangle)`,
        1, "amp 1", null);
      rows.append(r);
      tex(readoutMath,
        `|\\Psi(t)\\rangle = ${INV_SQRT2}\\,|M\\rangle\\,(|1\\rangle + |{-1}\\rangle)`, true);
      readoutNote.textContent =
        "Before the measurement: one component. The measurer is ready in state M; the qubit holds the balanced blend of the two values of its z observable.";
      btnMeasure.disabled = false;
      btnP1.disabled = btnPm1.disabled = true;
    } else {
      const r1 = ketRow("|M_1\\rangle\\,|1\\rangle",
        state === "picked1" ? 1 : Math.SQRT1_2,
        state === "picked1" ? "amp 1" : "amp 1/√2", "a");
      const r2 = ketRow("|M_{-1}\\rangle\\,|{-1}\\rangle",
        state === "pickedm1" ? 1 : Math.SQRT1_2,
        state === "pickedm1" ? "amp 1" : "amp 1/√2", "b");
      rows.append(r1, r2);
      if (state === "picked1") {
        r2.classList.add("rs-dim");
        r1.classList.add("rs-picked");
        tex(readoutMath,
          `\\frac{\\hat P_1(\\hat q_z)\\,|\\Psi(t{+}1)\\rangle}{\\bigl|\\hat P_1(\\hat q_z)\\,|\\Psi(t{+}1)\\rangle\\bigr|} = |M_1\\rangle\\,|1\\rangle`, true);
        readoutNote.textContent =
          "The projector for the value 1, applied to the full state vector and rescaled to unit length, yields exactly the relative state in which the record says 1 — eq. (1.3). The other universe is still there; the projector merely selects which one we are describing.";
      } else if (state === "pickedm1") {
        r1.classList.add("rs-dim");
        r2.classList.add("rs-picked");
        tex(readoutMath,
          `\\frac{\\hat P_{-1}(\\hat q_z)\\,|\\Psi(t{+}1)\\rangle}{\\bigl|\\hat P_{-1}(\\hat q_z)\\,|\\Psi(t{+}1)\\rangle\\bigr|} = |M_{-1}\\rangle\\,|{-1}\\rangle`, true);
        readoutNote.textContent =
          "The projector for the value −1 extracts the other relative state: the instance of measurer-plus-qubit in which the record says −1. Both instances exist; each evolves independently from here on.";
      } else {
        tex(readoutMath,
          `|\\Psi(t{+}1)\\rangle = ${INV_SQRT2}\\,\\bigl(|M_1\\rangle|1\\rangle + |M_{-1}\\rangle|{-1}\\rangle\\bigr)`, true);
        readoutNote.textContent =
          "After the unitary measurement — eq. (1.1): two components, one per outcome, each a product of a record state of the measurer and the matching eigenstate of the qubit. Now apply a projector of the PVM (1.2) to extract a relative state.";
      }
      btnMeasure.disabled = true;
      btnP1.disabled = btnPm1.disabled = false;
      btnP1.setAttribute("aria-pressed", state === "picked1");
      btnPm1.setAttribute("aria-pressed", state === "pickedm1");
    }
  }

  btnMeasure.addEventListener("click", () => {
    state = "after";
    overlap = OVERLAP_MAX;
    overlapReadout.set(overlap);
    render();
    if (!REDUCED) {
      // brief entangling flash: rows fade in
      rows.querySelectorAll(".rs-ketrow").forEach((r, i) => {
        r.style.opacity = "0";
        r.style.transition = "opacity 450ms ease";
        setTimeout(() => { r.style.opacity = "1"; }, 40 + i * 130);
      });
    }
  });
  btnP1.addEventListener("click", () => { state = state === "picked1" ? "after" : "picked1"; render(); });
  btnPm1.addEventListener("click", () => { state = state === "pickedm1" ? "after" : "pickedm1"; render(); });
  btnReset.addEventListener("click", () => { state = "before"; overlap = OVERLAP_MAX; overlapReadout.set(overlap); render(); });

  /* Residual-overlap decay: the split into universes is never mathematically
     exact (the paper's "approximative multiplicity"). The overlap decays toward
     an honest floor but is never allowed to reach exactly zero. */
  if (harness && harness.register) {
    let last = 0;
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (state !== "before") {
        overlap = Math.max(OVERLAP_MIN, overlap * Math.pow(0.5, dt * 1.1));
        overlapReadout.set(overlap);
      }
      if (running) raf = requestAnimationFrame(frame);
    };
    let running = false, raf = 0;
    harness.register(el, {
      start() { running = true; last = performance.now(); raf = requestAnimationFrame(frame); },
      stop() { running = false; cancelAnimationFrame(raf); },
    });
  }
  if (rm) overlapReadout.set(1.2e-4);

  render();
}
