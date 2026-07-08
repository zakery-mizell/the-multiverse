/* mv-fig2.js — Figure 2 of the paper, remade: "History of an ensemble of
 * reversible classical computations". Twelve computers in four universes
 * (α×2, β×4, γ×1, δ×5) march through the same steps f0, f1, f2 as Fig. 1.
 * Scrub time to watch every universe hop while its multiplicity stays fixed;
 * the histogram is the multiplicity list {μ_b(t)} COMPUTED LIVE at the current
 * instant (signature move #3 — the ensemble measure is actually divided, not
 * canned) and it is conserved for all time. Toggle between the twelve-computer
 * view and the four-universe view (signature move #4 — one structure,
 * re-sliced). Universes are four shades of the one cyan "universe" colour.
 */

import {
  N_STATES, BRANCH_KEYS, INPUTS, MULT, GREEK, history, toBin, COLORS, branchColor,
  svgEl, svgText, glowFilterDefs, staircasePath, staircaseAt,
  controlsBar, ctlGroup, button, slider, readout, makePlayer, el, buildViz,
} from "./mv-common.js";
import { makeBadge } from "./kit.js";

const W = 680, H = 470;
const M = { l: 152, r: 128, t: 26, b: 46 };
const HIST_W = 60;
const T0 = 0, T1 = 3;

export default function init(host) {
  const branches = BRANCH_KEYS.map((k) => ({
    key: k, mult: MULT[k], hist: history(INPUTS[k]), color: branchColor(k),
  }));
  let t = 0;
  let asComputers = false;

  const api = buildViz(host, {
    ariaLabel: "Ensemble of twelve computers in four universes evolving through f0, f1, f2; a histogram shows the live multiplicity of each state.",
    hint: "Play the ensemble and watch the multiplicity histogram on the left — it never changes total.",
    caption: "<strong>Figure 2 — the history of an ensemble.</strong> Four universes (line width ∝ multiplicity 2, 4, 1, 5) run the same computation. The left histogram is the multiplicity list μ<sub>b</sub>(t), recomputed at every instant; the universes never split, never join, never affect each other, and the multiplicities are conserved.",
    fallback: "Four world-lines of thickness 2, 4, 1 and 5 hop through three computational steps. A live histogram gives the multiplicity of each occupied state; the total is conserved.",
  });

  const X = (tt) => M.l + ((tt - T0) / (T1 - T0)) * (W - M.l - M.r);
  const Y = (b) => H - M.b - ((b + 0.5) / N_STATES) * (H - M.t - M.b);

  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}` });
  svg.append(glowFilterDefs("mvf2-glow", 3));
  api.stage.append(svg);

  const defs = svgEl("defs");
  const grad = svgEl("linearGradient", { id: "mvf2-band", x1: 0, y1: 0, x2: 0, y2: 1 });
  grad.append(
    svgEl("stop", { offset: "0%", "stop-color": COLORS.edgeStrong(), "stop-opacity": 0.08 }),
    svgEl("stop", { offset: "100%", "stop-color": COLORS.edgeStrong(), "stop-opacity": 0.42 }),
  );
  defs.append(grad);
  svg.append(defs);

  for (let k = 0; k < 3; k++) {
    svg.append(svgEl("rect", {
      x: X(k + 0.3), y: M.t, width: X(k + 0.7) - X(k + 0.3), height: H - M.t - M.b, fill: "url(#mvf2-band)",
    }));
    svg.append(svgText((X(k + 0.3) + X(k + 0.7)) / 2, H - M.b + 16, `f${k}`, "band-label", { "text-anchor": "middle" }));
  }

  svg.append(svgEl("line", { x1: M.l, y1: M.t - 8, x2: M.l, y2: H - M.b, stroke: COLORS.edgeStrong() }));
  svg.append(svgEl("line", { x1: M.l - HIST_W - 26, y1: H - M.b, x2: W - M.r + 40, y2: H - M.b, stroke: COLORS.edgeStrong() }));
  svg.append(svgText(M.l - 14, M.t - 10, "b", "axis-label"));
  svg.append(svgText(W - M.r + 52, H - M.b + 4, "t", "axis-label"));
  svg.append(svgText(M.l - HIST_W - 24, M.t - 10, "μb(t)", "axis-label"));
  for (let k = 0; k <= 3; k++) {
    svg.append(svgEl("line", { x1: X(k), y1: H - M.b, x2: X(k), y2: H - M.b + 5, stroke: COLORS.edgeStrong() }));
    svg.append(svgText(X(k), H - M.b + 17, String(k), "tick-label", { "text-anchor": "middle" }));
  }
  for (let b = 0; b < N_STATES; b++) {
    svg.append(svgText(M.l - 5, Y(b) + 2.2, toBin(b), "bin-label", { "text-anchor": "end" }));
    svg.append(svgEl("line", { x1: M.l, y1: Y(b), x2: W - M.r + 30, y2: Y(b), stroke: COLORS.edge(), "stroke-opacity": 0.22, "stroke-width": 0.5 }));
  }

  const histG = svgEl("g");
  svg.append(histG);
  const trackGlowG = svgEl("g");
  const trackG = svgEl("g");
  svg.append(trackGlowG, trackG);

  const cursorLine = svgEl("line", { y1: M.t, y2: H - M.b, stroke: COLORS.amber(), "stroke-width": 1, "stroke-dasharray": "3 3", "stroke-opacity": 0.8 });
  svg.append(cursorLine);
  const markerG = svgEl("g");
  svg.append(markerG);

  const tRead = readout("t = 0.00");
  const muRead = readout("Σμ = 12");
  const playBtn = button("▶ play", () => { player.toggle(); syncPlayBtn(); });
  const viewBtn = button("show the 12 computers", () => {
    asComputers = !asComputers;
    viewBtn.textContent = asComputers ? "show the 4 universes" : "show the 12 computers";
    viewBtn.setAttribute("aria-pressed", asComputers ? "true" : "false");
    note.innerHTML = asComputers
      ? "Twelve separate lines — but the offsets are a drawing fiction. Computers in the same universe are <strong>fungible</strong>: reality contains one computation with a multiplicity, not several that happen to agree."
      : "Four universes, width ∝ multiplicity (2, 4, 1, 5). Universes never split, never join, never affect each other.";
    drawTracks();
  });
  const badge = makeBadge("MULTIPLICITY CONSERVED", "branch");
  const tSlider = slider(T0, T1, 0.01, 0, (v) => { setT(v); player.stop(); syncPlayBtn(); }, "time t");
  api.controls.append(controlsBar(
    ctlGroup(playBtn, tSlider, tRead, muRead),
    ctlGroup(viewBtn),
    ctlGroup(badge.el),
  ));
  const note = el("p", { class: "viz-note", "aria-live": "polite" },
    "Hover a track to identify its universe. The four multiplicities are conserved for all time.");
  api.controls.append(note);

  function drawTracks() {
    trackG.replaceChildren();
    trackGlowG.replaceChildren();
    for (const br of branches) {
      if (!asComputers) {
        const w = 1.6 + br.mult * 1.5;
        trackGlowG.append(svgEl("path", {
          d: staircasePath(br.hist, T0, X, Y),
          fill: "none", stroke: br.color, "stroke-width": w + 3, "stroke-opacity": 0.22,
          "stroke-linecap": "round", filter: "url(#mvf2-glow)",
        }));
        const p = svgEl("path", {
          d: staircasePath(br.hist, T0, X, Y),
          fill: "none", stroke: br.color, "stroke-width": w,
          "stroke-linecap": "round", "stroke-opacity": 0.92,
        });
        attachHover(p, br);
        trackG.append(p);
      } else {
        for (let i = 0; i < br.mult; i++) {
          const off = (i - (br.mult - 1) / 2) * 3.4;
          const Yoff = (b) => Y(b) + off;
          const p = svgEl("path", {
            d: staircasePath(br.hist, T0, X, Yoff),
            fill: "none", stroke: br.color, "stroke-width": 1.4, "stroke-opacity": 0.85,
          });
          attachHover(p, br);
          trackG.append(p);
        }
      }
      const lbl = svgText(X(3) + 8, Y(br.hist[3]) + 4, `f₂(f₁(f₀(${GREEK[br.key]})))`, "band-label", { "font-size": 11 });
      lbl.setAttribute("fill", br.color);
      trackG.append(lbl);
      const sl = svgText(M.l - HIST_W - 6, Y(br.hist[0]) + 4, GREEK[br.key], "band-label", { "font-size": 13, "text-anchor": "end" });
      sl.setAttribute("fill", br.color);
      trackG.append(sl);
    }
  }
  function attachHover(p, br) {
    const title = svgEl("title");
    title.textContent = `universe ${GREEK[br.key]} — multiplicity ${br.mult}: ${br.mult === 1 ? "one computer" : br.mult + " fungible computers"}, one computation`;
    p.append(title);
    p.addEventListener("pointerenter", () => { p.setAttribute("stroke-opacity", "1"); p.setAttribute("filter", "url(#mvf2-glow)"); });
    p.addEventListener("pointerleave", () => { p.setAttribute("stroke-opacity", asComputers ? "0.85" : "0.92"); p.removeAttribute("filter"); });
  }

  function setT(v) {
    t = Math.max(T0, Math.min(T1, v));
    cursorLine.setAttribute("x1", X(t));
    cursorLine.setAttribute("x2", X(t));
    tRead.textContent = `t = ${t.toFixed(2)}`;
    tSlider.value = String(t);
    markerG.replaceChildren();
    histG.replaceChildren();
    const nearestTick = Math.round(t);
    let total = 0;
    for (const br of branches) {
      const bv = staircaseAt(br.hist, T0, t);
      markerG.append(svgEl("circle", { cx: X(t), cy: Y(bv), r: 4, fill: br.color, stroke: COLORS.panel(), "stroke-width": 1.5 }));
      const bState = br.hist[nearestTick];
      const barLen = (br.mult / 5) * HIST_W;
      histG.append(svgEl("rect", {
        x: M.l - 26 - barLen, y: Y(bState) - 3.4, width: barLen, height: 6.8, rx: 2,
        fill: br.color, "fill-opacity": 0.9,
      }));
      histG.append(svgText(M.l - 30 - barLen, Y(bState) + 3, String(br.mult), "tick-label", { "text-anchor": "end" }));
      total += br.mult;
    }
    muRead.textContent = `Σμ = ${total}`;
  }

  const player = makePlayer(host, (dt) => {
    let nt = t + dt * 0.45;
    if (nt > T1) nt = T0;
    setT(nt);
  });
  function syncPlayBtn() {
    playBtn.textContent = player.playing ? "❚❚ pause" : "▶ play";
    playBtn.setAttribute("aria-pressed", player.playing ? "true" : "false");
  }

  drawTracks();
  setT(0);
}
