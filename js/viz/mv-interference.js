/* mv-interference.js — Interactive aid (d): genuinely quantum computation.
 * Branches interfere and re-fuse — exactly what a mere collection of parallel
 * classical worlds could never do.
 *
 * Two branches carry equal amplitude (cyan). A classical, notional ensemble
 * would just ADD their probabilities — a fixed number, no matter what. But the
 * branches are quantum amplitudes: re-fused, they add as vectors in the complex
 * plane, so their relative phase φ swings the joint outcome from full
 * reinforcement to total cancellation. We COMPUTE the phasor sum live and show
 * the re-fused amplitude |A+B| in a never-exactly-zero readout with an honest
 * floor: sweep φ and watch it verifiably vanish at φ = π and return — a
 * provable interference, not an asserted one. The classical "parallel worlds"
 * value sits frozen; the branches demonstrably push on each other, and what is
 * merely notional cannot push.
 *
 * Signature moves: (1) provable — the amplitude visibly vanishes/returns;
 * (2) never-exactly-zero readout with an honest floor; (3) emergent — the
 * phasor sum is actually computed; (5) semantic colour (cyan branches, violet
 * interference curve, amber re-fused record) + an interpretation callout.
 */

import {
  COLORS, svgEl, svgText, glowFilterDefs, controlsBar, ctlGroup, button, slider, makePlayer, el, buildViz,
} from "./mv-common.js";
import { makeReadout, makeCallout, makeBadge, rgba } from "./kit.js";

const W = 680, H = 340;
const AMP = 0.7;
const PMAX = (2 * AMP) ** 2;

export default function init(host) {
  let phi = Math.PI;

  const api = buildViz(host, {
    ariaLabel: "Two equal branch amplitudes added as phasors; their relative phase tunes the re-fused outcome from full reinforcement to total cancellation, while the classical sum stays constant.",
    hint: "Sweep φ to π and watch the re-fused amplitude collapse toward zero — then return. The classical value never moves.",
    caption: "<strong>Interference — branches that push on each other.</strong> Re-fused, the two branch amplitudes (cyan) add as vectors; the resultant (amber) is the measurable outcome. Its magnitude swings with the relative phase φ, vanishing at φ = π and reviving — a real effect the frozen classical &lsquo;parallel worlds&rsquo; value (dashed) can never reproduce.",
    fallback: "A phasor diagram and a plot of outcome probability against relative phase. The quantum result oscillates between 0 and maximum; the classical result is a constant. That gap is interference.",
  });

  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}` });
  svg.append(glowFilterDefs("mvint-glow", 2.6));
  api.stage.append(svg);

  // ---- left: complex-plane phasor sum ----
  const cx = 150, cy = 165, R = 78;
  svg.append(svgText(cx, 34, "amplitudes re-fusing (complex plane)", "region-sub", { "text-anchor": "middle" }));
  svg.append(svgEl("circle", { cx, cy, r: R, fill: "none", stroke: COLORS.edge(), "stroke-dasharray": "2 3" }));
  svg.append(svgEl("line", { x1: cx - R - 12, y1: cy, x2: cx + R + 12, y2: cy, stroke: COLORS.edgeStrong(), "stroke-width": 1 }));
  svg.append(svgEl("line", { x1: cx, y1: cy - R - 12, x2: cx, y2: cy + R + 12, stroke: COLORS.edgeStrong(), "stroke-width": 1 }));

  const scale = R / (2 * AMP);
  function arrow(x1, y1, x2, y2, color, w, glow) {
    const g = svgEl("g");
    if (glow) g.append(svgEl("line", { x1, y1, x2, y2, stroke: rgba(color, 0.5), "stroke-width": w + 4, "stroke-linecap": "round", filter: "url(#mvint-glow)" }));
    g.append(svgEl("line", { x1, y1, x2, y2, stroke: color, "stroke-width": w, "stroke-linecap": "round" }));
    const ang = Math.atan2(y2 - y1, x2 - x1), hh = 8;
    g.append(svgEl("path", {
      d: `M ${x2} ${y2} L ${x2 - hh * Math.cos(ang - 0.4)} ${y2 - hh * Math.sin(ang - 0.4)} L ${x2 - hh * Math.cos(ang + 0.4)} ${y2 - hh * Math.sin(ang + 0.4)} Z`,
      fill: color,
    }));
    return g;
  }
  const phasorG = svgEl("g");
  svg.append(phasorG);
  svg.append(svgText(cx, cy + R + 30, "branch A + branch B → resultant", "region-sub", { "text-anchor": "middle" }));

  // ---- right: P(φ) plot ----
  const px = 330, pw = 320, pyTop = 60, pyBot = 250, phgt = pyBot - pyTop;
  const PX = (f) => px + (f / (2 * Math.PI)) * pw;
  const PY = (p) => pyBot - (p / PMAX) * phgt;
  svg.append(svgText(px + pw / 2, 34, "outcome probability vs. relative phase φ", "region-sub", { "text-anchor": "middle" }));
  svg.append(svgEl("line", { x1: px, y1: pyBot, x2: px + pw + 8, y2: pyBot, stroke: COLORS.edgeStrong() }));
  svg.append(svgEl("line", { x1: px, y1: pyTop - 8, x2: px, y2: pyBot, stroke: COLORS.edgeStrong() }));
  svg.append(svgText(px + pw + 16, pyBot + 4, "φ", "axis-label"));
  svg.append(svgText(px - 6, pyTop - 12, "P", "axis-label", { "text-anchor": "end" }));
  for (const [f, lab] of [[0, "0"], [Math.PI, "π"], [2 * Math.PI, "2π"]]) {
    svg.append(svgEl("line", { x1: PX(f), y1: pyBot, x2: PX(f), y2: pyBot + 5, stroke: COLORS.edgeStrong() }));
    svg.append(svgText(PX(f), pyBot + 17, lab, "tick-label", { "text-anchor": "middle" }));
  }

  // quantum (coherent) curve — violet (interference), with a glow halo
  let d = "";
  for (let i = 0; i <= 120; i++) {
    const f = (i / 120) * 2 * Math.PI;
    const p = 2 * AMP * AMP + 2 * AMP * AMP * Math.cos(f);
    d += (i === 0 ? "M" : "L") + ` ${PX(f)} ${PY(p)}`;
  }
  svg.append(svgEl("path", { d, fill: "none", stroke: rgba(COLORS.violet(), 0.35), "stroke-width": 6, filter: "url(#mvint-glow)" }));
  svg.append(svgEl("path", { d, fill: "none", stroke: COLORS.violet(), "stroke-width": 2.2 }));
  // classical (incoherent) line — frozen, ink-faint dashed
  const pClass = 2 * AMP * AMP;
  svg.append(svgEl("line", { x1: PX(0), y1: PY(pClass), x2: PX(2 * Math.PI), y2: PY(pClass), stroke: COLORS.inkFaint(), "stroke-width": 2, "stroke-dasharray": "6 4" }));
  svg.append(svgText(px + pw, PY(pClass) - 8, "parallel worlds (classical) — frozen", "region-sub", { "text-anchor": "end", fill: COLORS.inkFaint() }));
  svg.append(svgText(PX(0.15), PY(PMAX) + 4, "quantum", "region-sub", { fill: COLORS.violet() }));

  const dot = svgEl("circle", { r: 5, fill: COLORS.amber(), stroke: COLORS.panel(), "stroke-width": 2 });
  const dotClass = svgEl("circle", { r: 4, fill: COLORS.inkFaint(), stroke: COLORS.panel(), "stroke-width": 1.5 });
  svg.append(dot, dotClass);

  // ---- controls ----
  const phiRead = el("span", { class: "viz-readout" }, "");
  const ampRead = makeReadout({ label: "|A+B| =", floor: 2e-6, minWidth: "8ch" });
  const badge = makeBadge("QUANTUM · BRANCHES INTERACT", "entangle");
  const playBtn = button("▶ sweep φ", () => { player.toggle(); syncBtn(); });
  const phiSlider = slider(0, 2 * Math.PI, 0.01, phi, (v) => { phi = v; render(); player.stop(); syncBtn(); }, "relative phase φ");
  api.controls.append(controlsBar(
    ctlGroup(playBtn, phiSlider, phiRead),
    ctlGroup(ampRead.el),
    ctlGroup(badge.el),
  ));
  const note = el("p", { class: "viz-note", "aria-live": "polite" });
  api.controls.append(note);
  api.controls.append(makeCallout("WHY IT MATTERS",
    "A collection of truly parallel classical worlds could never do this — they never meet, so nothing could make an outcome's probability move, let alone vanish. The moving amplitude is proof the branches are one interacting quantum structure.",
    "entangle"));

  function render() {
    const ax = cx + AMP * scale, ay = cy;
    const bx = ax + AMP * scale * Math.cos(-phi), by = ay + AMP * scale * Math.sin(-phi);
    phasorG.replaceChildren(
      arrow(cx, cy, ax, ay, COLORS.cyan(), 3, false),
      arrow(ax, ay, bx, by, COLORS.gamma(), 3, false),
      arrow(cx, cy, bx, by, COLORS.amber(), 2.6, true),   // resultant record
    );
    // live phasor-sum magnitude and probability (actually computed)
    const rx = bx - cx, ry = by - cy;
    const ampMag = Math.hypot(rx, ry) / scale;         // |A+B| in amplitude units
    const pQ = 2 * AMP * AMP + 2 * AMP * AMP * Math.cos(phi);
    dot.setAttribute("cx", PX(phi)); dot.setAttribute("cy", PY(Math.max(0, pQ)));
    dotClass.setAttribute("cx", PX(phi)); dotClass.setAttribute("cy", PY(pClass));
    phiRead.textContent = `φ = ${phi.toFixed(2)} rad   ·   P_q = ${(Math.max(0, pQ) / PMAX).toFixed(2)}   ·   P_cl = ${(pClass / PMAX).toFixed(2)}`;
    ampRead.set(ampMag);
    phiSlider.value = String(phi);
    const r = Math.max(0, pQ) / PMAX;
    if (r < 0.05) note.innerHTML = "<strong>Destructive interference.</strong> The branches re-fuse and cancel: the re-fused amplitude has collapsed to its floor — the outcome a classical parallel world would give with certainty is now <span class='bad'>impossible</span>. The branches demonstrably affected each other.";
    else if (r > 0.94) note.innerHTML = "<strong>Constructive interference.</strong> The branches reinforce, doubling the classical probability. No notional, one-real-world bookkeeping can produce this.";
    else note.innerHTML = "The re-fused amplitude depends on φ. The classical &lsquo;parallel worlds&rsquo; value (dashed) never moves; the real quantum outcome (amber) does. That gap is interference.";
  }

  const player = makePlayer(host, (dt) => { phi = (phi + dt * 1.1) % (2 * Math.PI); render(); });
  function syncBtn() {
    playBtn.textContent = player.playing ? "❚❚ pause" : "▶ sweep φ";
    playBtn.setAttribute("aria-pressed", player.playing ? "true" : "false");
  }

  render();
}
