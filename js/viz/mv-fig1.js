/* mv-fig1.js — Figure 1 of the paper, remade: "History of a classical
 * computation". A graph of the state b (one large binary number) against time
 * t, with shaded bands during the computational steps f0, f1, f2. The history
 * is COMPUTED LIVE from the shared law of motion (mv-common F) — the very same
 * f0,f1,f2 that Figures 2 and 3 re-slice — so this is signature move #4: one
 * structure, re-sliced. Play/scrub through time, and choose a different initial
 * state to watch the same law carry it along a different history.
 */

import {
  N_STATES, INPUTS, F, history, toBin, COLORS,
  svgEl, svgText, glowFilterDefs, staircasePath, staircaseAt,
  controlsBar, ctlGroup, button, slider, readout, makePlayer, el, buildViz,
} from "./mv-common.js";
import { makeBadge } from "./kit.js";

const W = 680, H = 430;
const M = { l: 78, r: 138, t: 26, b: 46 };
const T0 = 0, T1 = 3;

export default function init(host) {
  let beta = INPUTS.beta;
  let hist = history(beta);
  let t = 0;

  const api = buildViz(host, {
    ariaLabel: "History of a classical computation: the state b hops to a new value at each computational step f0, f1, f2.",
    hint: "Press play, or drag the initial-state slider to launch a different history through the same gates.",
    caption: "<strong>Figure 1 — the history of one classical computation.</strong> The whole machine is a single number b(t) that hops to <em>f<sub>t</sub>(b)</em> at each step. This is the same law of motion Figures 2 and 3 re-slice; here it carries one input. The in-between arcs are drawn only to suggest smooth physical motion — they have no computational meaning.",
    fallback: "A staircase graph of state b versus time t. At each of three computational steps the state jumps to a new value under an invertible function, tracing one classical history.",
  });

  const X = (tt) => M.l + ((tt - T0) / (T1 - T0)) * (W - M.l - M.r);
  const Y = (b) => H - M.b - ((b + 0.5) / N_STATES) * (H - M.t - M.b);

  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}` });
  svg.append(glowFilterDefs("mvf1-glow", 3));
  api.stage.append(svg);

  const defs = svgEl("defs");
  const grad = svgEl("linearGradient", { id: "mvf1-band", x1: 0, y1: 0, x2: 0, y2: 1 });
  grad.append(
    svgEl("stop", { offset: "0%", "stop-color": COLORS.edgeStrong(), "stop-opacity": 0.08 }),
    svgEl("stop", { offset: "100%", "stop-color": COLORS.edgeStrong(), "stop-opacity": 0.42 }),
  );
  defs.append(grad);
  svg.append(defs);

  for (let k = 0; k < 3; k++) {
    svg.append(svgEl("rect", {
      x: X(k + 0.3), y: M.t, width: X(k + 0.7) - X(k + 0.3), height: H - M.t - M.b,
      fill: "url(#mvf1-band)",
    }));
    svg.append(svgText((X(k + 0.3) + X(k + 0.7)) / 2, H - M.b + 16, `f${k}`, "band-label", { "text-anchor": "middle" }));
  }

  const axis = svgEl("g", { stroke: COLORS.edgeStrong(), "stroke-width": 1 });
  axis.append(svgEl("line", { x1: M.l, y1: M.t - 8, x2: M.l, y2: H - M.b }));
  axis.append(svgEl("line", { x1: M.l, y1: H - M.b, x2: W - M.r + 40, y2: H - M.b }));
  svg.append(axis);
  svg.append(svgText(M.l - 14, M.t - 10, "b", "axis-label"));
  svg.append(svgText(W - M.r + 52, H - M.b + 4, "t", "axis-label"));
  for (let k = 0; k <= 3; k++) {
    svg.append(svgEl("line", { x1: X(k), y1: H - M.b, x2: X(k), y2: H - M.b + 5, stroke: COLORS.edgeStrong() }));
    svg.append(svgText(X(k), H - M.b + 17, String(k), "tick-label", { "text-anchor": "middle" }));
  }
  const labels = svgEl("g");
  for (let b = 0; b < N_STATES; b++) {
    labels.append(svgText(M.l - 5, Y(b) + 2.2, toBin(b), "bin-label", { "text-anchor": "end", "data-b": b }));
    labels.append(svgEl("line", { x1: M.l, y1: Y(b), x2: M.l + 3, y2: Y(b), stroke: COLORS.edge() }));
  }
  svg.append(labels);
  for (let b = 0; b < N_STATES; b++) {
    svg.append(svgEl("line", { x1: M.l, y1: Y(b), x2: W - M.r + 30, y2: Y(b), stroke: COLORS.edge(), "stroke-opacity": 0.25, "stroke-width": 0.5 }));
  }

  // history path — cyan, with a soft additive glow halo underneath
  const pathGlow = svgEl("path", { fill: "none", stroke: COLORS.cyan(), "stroke-width": 5, "stroke-opacity": 0.28, "stroke-linecap": "round", filter: "url(#mvf1-glow)" });
  const pathEl = svgEl("path", { fill: "none", stroke: COLORS.cyan(), "stroke-width": 2.4, "stroke-linecap": "round" });
  svg.append(pathGlow, pathEl);

  const startLabel = svgText(0, 0, "β", "band-label", { "text-anchor": "end", "font-size": 14 });
  startLabel.setAttribute("fill", COLORS.cyan());
  const endLabel = svgText(0, 0, "f₂(f₁(f₀(β)))", "band-label", { "font-size": 12 });
  endLabel.setAttribute("fill", COLORS.cyan());
  svg.append(startLabel, endLabel);

  const cursorLine = svgEl("line", { y1: M.t, y2: H - M.b, stroke: COLORS.amber(), "stroke-width": 1, "stroke-dasharray": "3 3", "stroke-opacity": 0.8 });
  const markerGlow = svgEl("circle", { r: 9, fill: COLORS.amber(), "fill-opacity": 0.5, filter: "url(#mvf1-glow)" });
  const marker = svgEl("circle", { r: 5, fill: COLORS.amber(), stroke: COLORS.panel(), "stroke-width": 2 });
  svg.append(cursorLine, markerGlow, marker);

  const tRead = readout("t = 0.00");
  const bRead = readout("");
  const playBtn = button("▶ play", () => { player.toggle(); syncPlayBtn(); }, "play or pause the history");
  const betaSlider = slider(0, N_STATES - 1, 1, beta, (v) => { setBeta(v); }, "initial state β");
  const betaRead = readout("");
  const badge = makeBadge("DETERMINISTIC · INVERTIBLE", "branch");
  api.controls.append(controlsBar(
    ctlGroup(playBtn, slider(T0, T1, 0.01, 0, (v) => { setT(v); player.stop(); syncPlayBtn(); }, "time t"), tRead, bRead),
    ctlGroup(el("span", { class: "ctl-label" }, "initial state β:"), betaSlider, betaRead),
    ctlGroup(badge.el),
  ));
  const tSlider = api.controls.querySelectorAll(".viz-slider")[0];

  const labelByB = new Map();
  labels.querySelectorAll("text").forEach((tl) => labelByB.set(+tl.dataset.b, tl));
  function highlightLabels(currentB) {
    labelByB.forEach((tl, b) => {
      let fill = "", weight = "";
      if (b === currentB) { fill = COLORS.amber(); weight = "700"; }
      else if (b === hist[0]) { fill = COLORS.cyan(); weight = "700"; }
      tl.style.fill = fill;
      tl.style.fontWeight = weight;
    });
  }

  function currentState(v) {
    if (v >= T1) return hist[hist.length - 1];
    const idx = Math.floor(v), frac = v - idx;
    if (frac <= 0.3) return hist[idx];
    if (frac >= 0.7) return hist[idx + 1];
    return null;
  }

  function redrawPath() {
    const d = staircasePath(hist, T0, X, Y);
    pathEl.setAttribute("d", d);
    pathGlow.setAttribute("d", d);
    startLabel.setAttribute("x", M.l - 26);
    startLabel.setAttribute("y", Y(hist[0]) + 4);
    endLabel.setAttribute("x", X(3) + 8);
    endLabel.setAttribute("y", Y(hist[3]) + 4);
    betaRead.textContent = `β = ${toBin(beta)}`;
  }
  function setT(v) {
    t = Math.max(T0, Math.min(T1, v));
    const bv = staircaseAt(hist, T0, t);
    cursorLine.setAttribute("x1", X(t));
    cursorLine.setAttribute("x2", X(t));
    marker.setAttribute("cx", X(t)); marker.setAttribute("cy", Y(bv));
    markerGlow.setAttribute("cx", X(t)); markerGlow.setAttribute("cy", Y(bv));
    tRead.textContent = `t = ${t.toFixed(2)}`;
    const cur = currentState(t);
    bRead.textContent = cur === null ? "b(t) = — (mid-step)" : `b(t) = ${toBin(cur)}`;
    highlightLabels(cur);
    tSlider && (tSlider.value = String(t));
  }
  function setBeta(v) { beta = v; hist = history(beta); redrawPath(); setT(t); }

  const player = makePlayer(host, (dt) => {
    let nt = t + dt * 0.45;
    if (nt > T1) nt = T0;
    setT(nt);
  });
  function syncPlayBtn() {
    playBtn.textContent = player.playing ? "❚❚ pause" : "▶ play";
    playBtn.setAttribute("aria-pressed", player.playing ? "true" : "false");
  }

  redrawPath();
  setT(0);
  void F;
}
