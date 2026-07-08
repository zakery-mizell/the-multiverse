/* supp-qubit.js — Interactive 1: a qubit state on the x–z great circle of the
 * Bloch sphere, draggable, with live expectation values and probabilities.
 *
 * DNA: cyan = z-basis observable ⟨σz⟩, violet = x-basis observable ⟨σx⟩,
 * amber = the extracted statistics (probabilities / the state you set).
 * Glow is layered translucent strokes (no box-shadows). The claim it makes
 * good on: knowing ⟨σx⟩ and ⟨σz⟩ pins the state — the observables ARE a
 * complete description, shown live with tabular-nums readouts. */

import { h, s, texSpan, info, branch, entangle, inks } from "./kit.js";

export default function init(el) {
  const C = inks();
  const CYAN = branch(), VIOLET = entangle(), AMBER = info();
  const W = 690, H = 340;
  const cx = 170, cy = 170, R = 130;

  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, role: "img",
    "aria-label": "Bloch great circle with a draggable state arrow and bars showing expectation values and probabilities" });

  svg.append(
    s("circle", { cx, cy, r: R, fill: "none", stroke: C.line, "stroke-width": 1.5 }),
    s("line", { x1: cx, y1: cy - R - 14, x2: cx, y2: cy + R + 14, stroke: C.line, "stroke-dasharray": "3 4" }),
    s("line", { x1: cx - R - 14, y1: cy, x2: cx + R + 14, y2: cy, stroke: C.line, "stroke-dasharray": "3 4" }));

  const mark = (x, y, label, color) => svg.append(
    s("circle", { cx: x, cy: y, r: 3, fill: color }),
    s("text", { x: x + 7, y: y + 4, "font-size": 13, fill: color }, label));
  mark(cx, cy - R, "|0⟩", CYAN);
  mark(cx, cy + R, "|1⟩", CYAN);
  mark(cx + R, cy, "|+⟩", VIOLET);
  mark(cx - R, cy, "|−⟩", VIOLET);
  svg.append(
    s("text", { x: cx + 6, y: cy - R - 20, "font-size": 12, fill: CYAN }, "z axis  ⟨σz⟩"),
    s("text", { x: cx + R - 40, y: cy + 26, "font-size": 12, fill: VIOLET }, "x axis  ⟨σx⟩"));

  const guideZ = s("line", { stroke: CYAN, "stroke-width": 1.2, "stroke-dasharray": "4 3", opacity: 0.8 });
  const guideX = s("line", { stroke: VIOLET, "stroke-width": 1.2, "stroke-dasharray": "4 3", opacity: 0.8 });
  const arrowGlow = s("line", { x1: cx, y1: cy, stroke: AMBER, "stroke-width": 8, "stroke-linecap": "round", opacity: 0.22 });
  const arrow = s("line", { x1: cx, y1: cy, stroke: AMBER, "stroke-width": 3, "stroke-linecap": "round" });
  const knobHalo = s("circle", { r: 18, fill: AMBER, opacity: 0.14 });
  const knob = s("circle", { r: 9, fill: AMBER, stroke: C.bg1, "stroke-width": 2, cursor: "grab" });
  const thetaArc = s("path", { fill: "none", stroke: C.faint, "stroke-width": 1.2 });
  const thetaLabel = s("text", { "font-size": 12, fill: C.ink }, "θ");
  svg.append(guideZ, guideX, thetaArc, thetaLabel, arrowGlow, arrow, knobHalo, knob);

  // bars (right side)
  const bx = 400, bw = 200;
  const bars = [];
  const barDefs = [
    { label: "⟨σx⟩ = sin θ", color: VIOLET, range: [-1, 1] },
    { label: "⟨σz⟩ = cos θ", color: CYAN, range: [-1, 1] },
    { label: "Pr(0) = cos²(θ/2)", color: AMBER, range: [0, 1] },
    { label: "Pr(1) = sin²(θ/2)", color: AMBER, range: [0, 1] },
  ];
  barDefs.forEach((d, k) => {
    const y = 78 + k * 58;
    svg.append(s("text", { x: bx, y: y - 10, "font-size": 12.5, fill: C.dim }, d.label));
    svg.append(s("rect", { x: bx, y, width: bw, height: 12, rx: 6, fill: C.bg1, stroke: C.line }));
    if (d.range[0] < 0) svg.append(s("line", { x1: bx + bw / 2, y1: y - 3, x2: bx + bw / 2, y2: y + 15, stroke: C.line }));
    const fill = s("rect", { y: y + 2, height: 8, rx: 4, fill: d.color });
    const num = s("text", { x: bx + bw + 8, y: y + 11, "font-size": 12.5, fill: C.ink, "font-weight": 600, style: "font-variant-numeric:tabular-nums" });
    svg.append(fill, num);
    bars.push({ ...d, fill, num, y });
  });

  const formula = h("div.supp-readout", {},
    h("span", {}, texSpan("|\\psi\\rangle = "), h("span.val", { "data-role": "amp0" }), texSpan("\\,|0\\rangle + "), h("span.val", { "data-role": "amp1" }), texSpan("\\,|1\\rangle")),
    h("span", { style: "margin-left:auto" }, "θ = ", h("span.val.val--amber", { "data-role": "theta" })));
  const amp0 = formula.querySelector('[data-role="amp0"]');
  const amp1 = formula.querySelector('[data-role="amp1"]');
  const thetaOut = formula.querySelector('[data-role="theta"]');

  const slider = h("input.supp-range", { type: "range", min: 0, max: 360, step: 1, value: 60, "aria-label": "State angle theta in degrees" });
  const controls = h("div.supp-controls", {}, h("span.supp-label", {}, "State angle"), slider, h("span.grow"), h("span", {}, "drag the arrow, or slide"));

  el.append(controls, svg, formula);

  let theta = Math.PI / 3;

  function render() {
    const px = cx + R * Math.sin(theta), py = cy - R * Math.cos(theta);
    for (const a of [arrow, arrowGlow]) { a.setAttribute("x2", px); a.setAttribute("y2", py); }
    for (const k of [knob, knobHalo]) { k.setAttribute("cx", px); k.setAttribute("cy", py); }
    guideZ.setAttribute("x1", px); guideZ.setAttribute("y1", py); guideZ.setAttribute("x2", cx); guideZ.setAttribute("y2", py);
    guideX.setAttribute("x1", px); guideX.setAttribute("y1", py); guideX.setAttribute("x2", px); guideX.setAttribute("y2", cy);

    const r0 = 34, large = theta > Math.PI ? 1 : 0;
    const ax = cx + r0 * Math.sin(theta), ay = cy - r0 * Math.cos(theta);
    thetaArc.setAttribute("d", `M ${cx} ${cy - r0} A ${r0} ${r0} 0 ${large} 1 ${ax} ${ay}`);
    const mid = theta / 2;
    thetaLabel.setAttribute("x", cx + (r0 + 12) * Math.sin(mid) - 4);
    thetaLabel.setAttribute("y", cy - (r0 + 12) * Math.cos(mid) + 4);

    const vals = [Math.sin(theta), Math.cos(theta), Math.cos(theta / 2) ** 2, Math.sin(theta / 2) ** 2];
    bars.forEach((b, k) => {
      const v = vals[k];
      if (b.range[0] < 0) {
        const half = bw / 2, w = Math.abs(v) * half;
        b.fill.setAttribute("x", v >= 0 ? bx + half : bx + half - w);
        b.fill.setAttribute("width", Math.max(0.5, w));
      } else { b.fill.setAttribute("x", bx); b.fill.setAttribute("width", Math.max(0.5, v * bw)); }
      b.num.textContent = (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2);
    });

    amp0.textContent = Math.cos(theta / 2).toFixed(2);
    amp1.textContent = Math.sin(theta / 2).toFixed(2);
    thetaOut.textContent = Math.round((theta * 180) / Math.PI) + "°";
    slider.value = Math.round((theta * 180) / Math.PI);
  }

  slider.addEventListener("input", () => { theta = (slider.valueAsNumber * Math.PI) / 180; render(); });

  let dragging = false;
  const toTheta = (ev) => {
    const rect = svg.getBoundingClientRect();
    const x = (ev.clientX - rect.left) * (W / rect.width) - cx;
    const y = (ev.clientY - rect.top) * (H / rect.height) - cy;
    let tt = Math.atan2(x, -y); if (tt < 0) tt += Math.PI * 2; return tt;
  };
  svg.addEventListener("pointerdown", (ev) => { dragging = true; svg.setPointerCapture(ev.pointerId); theta = toTheta(ev); render(); });
  svg.addEventListener("pointermove", (ev) => { if (dragging) { theta = toTheta(ev); render(); } });
  svg.addEventListener("pointerup", () => { dragging = false; });
  svg.addEventListener("pointercancel", () => { dragging = false; });
  svg.style.touchAction = "none";
  svg.style.cursor = "crosshair";

  render();
}
