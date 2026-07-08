/* rs-inaccessible-theta.js — Interactive: locally inaccessible information in a
 * Bell pair (paper §2, eqs. 2.9–2.10). Rotate qubit a of a Bell pair by θ: the
 * descriptors carry θ openly (left), yet every local expectation value stays
 * exactly zero (right), and simulated measurement statistics stay 50/50.
 * Zero-library SVG + DOM.
 */
import { h, s, tex, meter, cssVar } from "./rs-common.js";
import { makeBadge } from "./kit.js";

export default function init(el) {
  const colInfo = cssVar("--locally-inaccessible-info", "#b48cff");
  const colQ1 = cssVar("--qubit-1", "#6fd3ff");
  const colEdge = cssVar("--edge-strong", "rgba(232,234,242,0.16)");
  const colInk = cssVar("--ink-muted", "#98a0b5");

  let theta = 0.9; // radians

  /* controls */
  const range = h("input", { type: "range", min: "0", max: "6.283", step: "0.01", value: String(theta),
    "aria-label": "Rotation angle theta in radians" });
  const val = h("span", { class: "rs-slider-val" });
  const btnSim = h("button", { class: "rs-btn", type: "button" }, "Measure 500 copies");
  const badge = makeBadge("θ present · locally inaccessible", "entangle");
  el.append(h("div", { class: "rs-controls" },
    h("label", { class: "rs-slider" }, "θ", range, val), btnSim, badge.el));

  /* left: descriptor dial */
  const SW = 250, SH = 230, CX = 115, CY = 108, R = 78;
  const svg = s("svg", { viewBox: `0 0 ${SW} ${SH}`, width: "100%", style: "max-width:270px",
    role: "img", "aria-label": "Dial showing the x and y descriptors of qubit a rotated by theta" });
  svg.append(s("circle", { cx: CX, cy: CY, r: R, fill: "none", stroke: colEdge, "stroke-width": 1 }));
  svg.append(s("line", { x1: CX - R - 8, y1: CY, x2: CX + R + 8, y2: CY, stroke: colEdge, "stroke-width": 0.6 }));
  svg.append(s("line", { x1: CX, y1: CY - R - 8, x2: CX, y2: CY + R + 8, stroke: colEdge, "stroke-width": 0.6 }));
  svg.append(s("text", { x: CX + R + 10, y: CY + 4, fill: colInk, "font-size": 10 }, "x"));
  svg.append(s("text", { x: CX - 3, y: CY - R - 12, fill: colInk, "font-size": 10 }, "y"));
  const glowStyle = `filter:drop-shadow(0 0 4px ${colInfo})`;
  const arrX = s("line", { x1: CX, y1: CY, x2: CX + R, y2: CY, stroke: colInfo, "stroke-width": 3, "stroke-linecap": "round", style: glowStyle });
  const arrY = s("line", { x1: CX, y1: CY, x2: CX, y2: CY - R, stroke: colInfo, "stroke-width": 3, "stroke-linecap": "round", opacity: 0.6, style: glowStyle });
  const arcTh = s("path", { fill: "none", stroke: cssVar("--accent", "#d9a441"), "stroke-width": 1.6 });
  svg.append(arcTh, arrX, arrY);
  svg.append(s("text", { x: CX, y: SH - 6, "text-anchor": "middle", fill: colInk, "font-size": 11 },
    "where the θ-information IS: in the descriptors"));

  const exprBox = h("div", { class: "rs-pict-expr" });
  const left = h("div", { class: "rs-col" },
    h("h4", {}, "The descriptors of qubit a (carry θ)"), svg, exprBox);

  /* right: local statistics */
  const mx = meter("\\langle\\hat q_{ax}\\rangle", colQ1);
  const my = meter("\\langle\\hat q_{ay}\\rangle", colQ1);
  const mz = meter("\\langle\\hat q_{az}\\rangle", colQ1);
  const histWrap = h("div", { style: "display:flex;gap:1.2rem;align-items:flex-end;height:5.4rem;margin-top:0.6rem" });
  const barP = h("div", { style: `width:2.6rem;background:${colQ1};border-radius:4px 4px 0 0;height:0%` });
  const barM = h("div", { style: `width:2.6rem;background:${cssVar("--qubit-2", "#ed6a9c")};border-radius:4px 4px 0 0;height:0%` });
  const cntP = h("div", { class: "rs-note", style: "text-align:center" }, "—");
  const cntM = h("div", { class: "rs-note", style: "text-align:center" }, "—");
  histWrap.append(
    h("div", { style: "display:flex;flex-direction:column;align-items:center;gap:0.2rem;height:100%;justify-content:flex-end" }, barP, cntP),
    h("div", { style: "display:flex;flex-direction:column;align-items:center;gap:0.2rem;height:100%;justify-content:flex-end" }, barM, cntM));
  const right = h("div", { class: "rs-col" },
    h("h4", {}, "What local measurements of qubit a see"),
    mx.row, my.row, mz.row,
    h("div", { class: "rs-note" }, "outcomes of measuring q̂az on repeated preparations:"),
    histWrap);

  el.append(h("div", { class: "rs-cols" }, left, right));

  const note = h("div", { class: "rs-readout" },
    "Slide θ: the x and y descriptors of qubit a rotate — eq. (2.9) — so the angle is physically present, located in this qubit. Yet all three local averages stay pinned at zero — eq. (2.10) — and the simulated measurement record stays 50/50 for every θ. The information is real, in the qubit, and locally inaccessible; only an interference experiment involving both qubits could reveal it.");
  el.append(note);

  function render() {
    val.textContent = theta.toFixed(2) + " rad";
    const xX = CX + R * Math.cos(theta), xY = CY - R * Math.sin(theta);
    arrX.setAttribute("x2", xX); arrX.setAttribute("y2", xY);
    const yX = CX + R * Math.cos(theta + Math.PI / 2), yY = CY - R * Math.sin(theta + Math.PI / 2);
    arrY.setAttribute("x2", yX); arrY.setAttribute("y2", yY);
    const a0 = 0, a1 = Math.min(theta, 6.28), rr = 30;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    arcTh.setAttribute("d",
      `M ${CX + rr} ${CY} A ${rr} ${rr} 0 ${large} 0 ${CX + rr * Math.cos(a1)} ${CY - rr * Math.sin(a1)}`);
    const c = Math.cos(theta).toFixed(2), sn = Math.sin(theta).toFixed(2);
    tex(exprBox,
      `\\hat{\\boldsymbol q}_a^{(t+1)} = (\\underbrace{${c}}_{\\cos\\theta}\\,\\hat q_{ax} - \\underbrace{${sn}}_{\\sin\\theta}\\,\\hat q_{ay},\\ \\ ${c}\\,\\hat q_{ay} + ${sn}\\,\\hat q_{ax},\\ \\ \\hat q_{az})`,
      true);
    mx.set(0); my.set(0); mz.set(0);
  }

  let simTimer = 0;
  btnSim.addEventListener("click", () => {
    clearInterval(simTimer);
    let p = 0, m = 0, n = 0;
    btnSim.disabled = true;
    simTimer = setInterval(() => {
      for (let i = 0; i < 25 && n < 500; i++, n++) {
        // Bell pair statistics: outcomes ±1 with probability 1/2 each, independent of θ.
        if (Math.random() < 0.5) p++; else m++;
      }
      const tot = Math.max(1, p + m);
      barP.style.height = (p / tot) * 90 + "%";
      barM.style.height = (m / tot) * 90 + "%";
      cntP.textContent = `+1: ${p}`;
      cntM.textContent = `−1: ${m}`;
      if (n >= 500) { clearInterval(simTimer); btnSim.disabled = false; }
    }, 40);
  });

  range.addEventListener("input", () => { theta = parseFloat(range.value); render(); });
  render();
}
