/* rs-quasiclassical.js — Interactive: quasi-classical universes (paper §5,
 * eqs. 5.1–5.4). A 2n-qubit network split into a memory side M and a reference
 * side S. The collective descriptor b̂_M carries binary place values, so its
 * eigenvalues are the memory states 0 … 2^n−1 of a classical computer. Because
 * the product b̂_M b̂_S is sharp (memory and reference perfectly correlated),
 * b̂_M foliates into relative descriptors b̂_{M,j}, one per reference value j —
 * the parallel classical universes. Choose a reversible classical function and
 * step: each universe runs its own history, autonomously (eq. 5.4). Toggle the
 * quantum remainder to see that the fully multiversal memory holds more than
 * the classical ensemble (locally inaccessible information). Zero-library DOM.
 */
import { h, tex } from "./rs-common.js";
import { makeBadge } from "./kit.js";

/* reversible bijections on Z_{2^n} — each is a valid reversible classical step */
const FUNCS = {
  inc:  { tex: "j \\mapsto (j+1)\\bmod 2^{n}",      label: "increment  (+1)",  f: (j, N) => (j + 1) % N },
  add3: { tex: "j \\mapsto (j+3)\\bmod 2^{n}",      label: "step  (+3)",       f: (j, N) => (j + 3) % N },
  rev:  { tex: "j \\mapsto \\text{reverse the } n \\text{ bits of } j", label: "reverse bits", f: (j, N, n) => revBits(j, n) },
  rot:  { tex: "j \\mapsto \\text{rotate the } n \\text{ bits of } j",  label: "rotate bits ↺", f: (j, N, n) => rotBits(j, n) },
};
function revBits(j, n) { let r = 0; for (let i = 0; i < n; i++) r |= ((j >> i) & 1) << (n - 1 - i); return r; }
function rotBits(j, n) { const N = 1 << n; return ((j << 1) & (N - 1)) | ((j >> (n - 1)) & 1); }

/* All universes are cyan-family — "one cyan structure, re-sliced 2ⁿ ways".
 * Violet stays reserved for the quantum remainder (entanglement/inaccessible). */
const UCOLORS = ["#6fd3ff", "#4aa8e0", "#a5e8ff", "#3fa4e6", "#8fd0ff", "#2e86c9", "#bfeaff", "#5bbef0"];

export default function init(el) {
  el.classList.add("rs-quasiclassical");

  let n = 2;            // qubits per side  → 2^n universes
  let fkey = "inc";
  let showQuantum = false;
  let histories = [];   // histories[j] = [j, f(j), f(f(j)), …]

  const N = () => 1 << n;
  const bits = (v) => v.toString(2).padStart(n, "0");

  function reset() {
    histories = Array.from({ length: N() }, (_, j) => [j]);
  }
  reset();

  /* ---------- controls ---------- */
  const nSel = h("select", { class: "rs-btn", "aria-label": "Qubits per side" },
    h("option", { value: "2" }, "n = 2  (4 universes)"),
    h("option", { value: "3" }, "n = 3  (8 universes)"));
  const fSel = h("select", { class: "rs-btn", "aria-label": "Reversible classical function" },
    ...Object.entries(FUNCS).map(([k, v]) => h("option", { value: k }, v.label)));
  const btnStep = h("button", { class: "rs-btn", type: "button" }, "Step  ▶");
  const btnReset = h("button", { class: "rs-btn", type: "button" }, "Reset");
  const btnQ = h("button", { class: "rs-btn", type: "button", "aria-pressed": "false" }, "Reveal quantum remainder");
  el.append(h("div", { class: "rs-controls" },
    h("span", { class: "rs-group" }, "Network:", nSel),
    h("span", { class: "rs-group" }, "Classical step  fₜ:", fSel),
    btnStep, btnReset, btnQ));

  /* ---------- self-labeling badges ---------- */
  const badgeAuto = makeBadge("autonomous · each runs its own history", "branch");
  const badgeQ = makeBadge("classical layer only", "entangle");
  el.append(h("div", { class: "rs-badges" }, badgeAuto.el, badgeQ.el));

  /* ---------- live descriptor math ---------- */
  const mathBox = h("div", { class: "rs-readout" });
  const mCollective = h("div");
  const mRel = h("div");
  const mStep = h("div");
  mathBox.append(mCollective, mRel, mStep);
  el.append(mathBox);

  /* ---------- the ensemble of classical universes ---------- */
  const ensemble = h("div", { class: "rs-ensemble" });
  el.append(ensemble);

  const note = h("div", { class: "rs-note" });
  el.append(note);

  function collectiveTex() {
    // 2^{n-1} P_-1(q_nz) + … + 2 P_-1(q_2z) + P_-1(q_1z)
    const terms = [];
    for (let k = n; k >= 1; k--) {
      const w = k === 1 ? "" : (k === 2 ? "2\\," : `2^{${k - 1}}\\,`);
      terms.push(`${w}\\hat P_{-1}\\!\\left(\\hat q_{${k}z}^{(t)}\\right)`);
    }
    return `\\hat b_M^{(t)} \\;\\overset{\\text{def}}{=}\\; ${terms.join(" + ")}`;
  }

  function render() {
    nSel.value = String(n);
    fSel.value = fkey;
    btnQ.setAttribute("aria-pressed", String(showQuantum));
    btnQ.classList.toggle("active", showQuantum);
    ensemble.classList.toggle("rs-show-quantum", showQuantum);
    badgeQ.set(showQuantum ? "quantum remainder revealed" : "classical layer only", "entangle");

    tex(mCollective, collectiveTex(), true);
    tex(mRel,
      `\\hat b_{M,j}^{(t)} \\;\\overset{\\text{def}}{=}\\; \\hat b_M^{(t)}\\,\\hat P_j\\!\\left(\\hat b_S^{(t)}\\right)
       \\qquad (j \\in \\mathbb Z_{2^{n}})`, true);
    tex(mStep,
      `\\hat b_{M,j}^{(t+1)} = f_t\\!\\left(\\hat b_{M,j}^{(t)}\\right)
       \\qquad f_t:\\ ${FUNCS[fkey].tex}`, true);

    ensemble.textContent = "";
    const steps = histories[0].length;
    for (let j = 0; j < N(); j++) {
      const col = UCOLORS[j % UCOLORS.length];
      const row = h("div", { class: "rs-universe", style: `--uc:${col}` });
      const label = h("span", { class: "rs-u-label" });
      tex(label, `\\hat b_{M,${j}}`);
      const histBox = h("div", { class: "rs-u-history" });
      const hist = histories[j];
      // show at most the last 6 registers to keep rows compact
      const start = Math.max(0, hist.length - 6);
      if (start > 0) histBox.append(h("span", { class: "rs-u-arrow" }, "…"));
      hist.slice(start).forEach((v, idx, arr) => {
        const isNow = start + idx === hist.length - 1;
        histBox.append(h("span", { class: "rs-u-reg" + (isNow ? " rs-u-now" : "") }, bits(v)));
        if (idx < arr.length - 1) histBox.append(h("span", { class: "rs-u-arrow" }, "→"));
      });
      const quantum = h("span", { class: "rs-u-quantum", "aria-hidden": "true" });
      row.append(quantum, label, histBox);
      ensemble.append(row);
    }

    const tNow = steps - 1;
    if (showQuantum) {
      note.innerHTML =
        "The hatched layer is the <em>quantum remainder</em>: the memory side's non-z descriptors, which can hold locally inaccessible information absent from the collective descriptor (eq. 5.1). So the fully multiversal memory is <strong>larger</strong> than the ensemble of classical computers its collective descriptor represents — the classical worlds are one layer inside a bigger quantum reality.";
    } else {
      note.innerHTML =
        `t = ${tNow}. Each row is one relative descriptor <span class="rs-inline-code">b̂<sub>M,j</sub></span> — a simultaneously existing classical computer, running the very same reversible law <em>${FUNCS[fkey].label}</em> on its own register, its future depending only on its own present (eq. 5.4). No universe reads another; there they all are, the parallel classical computations, derived rather than postulated.`;
    }
  }

  btnStep.addEventListener("click", () => {
    const fn = FUNCS[fkey].f, Nn = N();
    for (let j = 0; j < histories.length; j++) {
      const cur = histories[j][histories[j].length - 1];
      histories[j].push(fn(cur, Nn, n));
    }
    render();
  });
  btnReset.addEventListener("click", () => { reset(); render(); });
  btnQ.addEventListener("click", () => { showQuantum = !showQuantum; render(); });
  nSel.addEventListener("change", () => { n = parseInt(nSel.value, 10); reset(); render(); });
  fSel.addEventListener("change", () => { fkey = fSel.value; reset(); render(); });

  render();
}
