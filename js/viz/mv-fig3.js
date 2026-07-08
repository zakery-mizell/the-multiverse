/* mv-fig3.js — Figure 3 of the paper, remade: "History of a quantum
 * computation". A graph of the projector expectation values ⟨P̂_b(t)⟩ against
 * state b and time t. A typical quantum algorithm runs
 *
 *     |β⟩ --U--> (no branches) --f0 f1 f2--> (four branches) --U⁻¹--> |g(β)⟩
 *
 * so the multiverse condenses OUT OF an episode of quantum motion into a clean
 * four-branch classical ensemble (the same object as Figure 2 — signature move
 * #4, one structure re-sliced), then dissolves BACK INTO quantum motion that
 * re-fuses the branches into a single definite answer. Scrub or play the time
 * cursor: a live phase badge names the current regime and how many branches, if
 * any, currently have an identity. During the two unitary periods there are
 * none — the dots cannot be joined across time. That is the whole point, and
 * it is why the multiverse is not a mere heap of classical worlds.
 *
 * Colour law: violet = quantum motion / interference (the U and U⁻¹ fans),
 * cyan family = the four classical universes, amber = the definite output
 * record |g(β)⟩.
 */

import {
  N_STATES, BRANCH_KEYS, INPUTS, MULT, GREEK, history, toBin, COLORS, branchColor,
  svgEl, svgText, glowFilterDefs, staircasePath, staircaseAt,
  controlsBar, ctlGroup, button, slider, readout, makePlayer, el, buildViz,
} from "./mv-common.js";
import { makeBadge } from "./kit.js";

const W = 700, H = 470;
const M = { l: 120, r: 120, t: 30, b: 48 };
const T0 = -1, T1 = 4;
const OUT_STATE = 3;

export default function init(host) {
  const branches = BRANCH_KEYS.map((k) => ({
    key: k, mult: MULT[k], hist: history(INPUTS[k]), color: branchColor(k),
  }));
  const beta = INPUTS.beta;
  let t = -1;

  const api = buildViz(host, {
    ariaLabel: "History of a quantum computation: a single input is spread by a unitary into a superposition with no branches, condenses into a four-branch classical ensemble, then re-fuses under the inverse unitary into a single output.",
    hint: "Play through: watch four universes condense out of quantum motion, then re-fuse into one answer.",
    caption: "<strong>Figure 3 — the history of a quantum computation.</strong> A <span style=\"color:var(--violet)\">unitary U</span> spreads |β⟩ with no branches; the four <span style=\"color:var(--cyan)\">classical universes</span> of Figure 2 condense out; then <span style=\"color:var(--violet)\">U⁻¹</span> re-fuses them into one definite <span style=\"color:var(--amber)\">answer</span> |g(β)⟩. In the violet regions the branches have no identity — a mere heap of classical worlds could never dissolve and re-form like this.",
    fallback: "A graph in which one input fans into a superposition (no branches), becomes four classical world-lines, then fans back into a single output. The branches exist only in the classical middle.",
  });

  const X = (tt) => M.l + ((tt - T0) / (T1 - T0)) * (W - M.l - M.r);
  const Y = (b) => H - M.b - ((b + 0.5) / N_STATES) * (H - M.t - M.b);

  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}` });
  svg.append(glowFilterDefs("mvf3-glow", 3));
  api.stage.append(svg);

  const defs = svgEl("defs");
  const cGrad = svgEl("linearGradient", { id: "mvf3-band", x1: 0, y1: 0, x2: 0, y2: 1 });
  cGrad.append(
    svgEl("stop", { offset: "0%", "stop-color": COLORS.edgeStrong(), "stop-opacity": 0.08 }),
    svgEl("stop", { offset: "100%", "stop-color": COLORS.edgeStrong(), "stop-opacity": 0.4 }),
  );
  const qGrad = svgEl("linearGradient", { id: "mvf3-qband", x1: 0, y1: 0, x2: 0, y2: 1 });
  qGrad.append(
    svgEl("stop", { offset: "0%", "stop-color": COLORS.violet(), "stop-opacity": 0.05 }),
    svgEl("stop", { offset: "100%", "stop-color": COLORS.violet(), "stop-opacity": 0.2 }),
  );
  defs.append(cGrad, qGrad);
  svg.append(defs);

  const PHASES = [
    { lo: -1, hi: 0, kind: "q", label: "U" },
    { lo: 0.3, hi: 0.7, kind: "c", label: "f0" },
    { lo: 1.3, hi: 1.7, kind: "c", label: "f1" },
    { lo: 2.3, hi: 2.7, kind: "c", label: "f2" },
    { lo: 3, hi: 4, kind: "q", label: "U⁻¹" },
  ];
  for (const p of PHASES) {
    svg.append(svgEl("rect", {
      x: X(p.lo), y: M.t, width: X(p.hi) - X(p.lo), height: H - M.t - M.b,
      fill: p.kind === "q" ? "url(#mvf3-qband)" : "url(#mvf3-band)",
    }));
    svg.append(svgText((X(p.lo) + X(p.hi)) / 2, H - M.b + 16, p.label, "band-label", { "text-anchor": "middle" }));
  }

  svg.append(svgEl("line", { x1: M.l, y1: M.t - 8, x2: M.l, y2: H - M.b, stroke: COLORS.edgeStrong() }));
  svg.append(svgEl("line", { x1: M.l - 46, y1: H - M.b, x2: W - M.r + 40, y2: H - M.b, stroke: COLORS.edgeStrong() }));
  svg.append(svgText(M.l - 14, M.t - 12, "b", "axis-label"));
  svg.append(svgText(W - M.r + 52, H - M.b + 4, "t", "axis-label"));
  svg.append(svgText(M.l - 46, M.t - 12, "⟨P̂b(t)⟩", "axis-label"));
  for (let k = -1; k <= 4; k++) {
    svg.append(svgEl("line", { x1: X(k), y1: H - M.b, x2: X(k), y2: H - M.b + 5, stroke: COLORS.edgeStrong() }));
    svg.append(svgText(X(k), H - M.b + 17, String(k), "tick-label", { "text-anchor": "middle" }));
  }
  for (let b = 0; b < N_STATES; b++) {
    svg.append(svgText(M.l - 5, Y(b) + 2.2, toBin(b), "bin-label", { "text-anchor": "end" }));
    svg.append(svgEl("line", { x1: M.l, y1: Y(b), x2: W - M.r + 30, y2: Y(b), stroke: COLORS.edge(), "stroke-opacity": 0.2, "stroke-width": 0.5 }));
  }

  // ----- quantum "fans" (violet — no branch identity) -----
  function fan(fromT, fromB, toList) {
    const g = svgEl("g", { class: "mvf3-fan" });
    for (const { b, w } of toList) {
      const x0 = X(fromT), y0 = Y(fromB), x1 = X(fromT === -1 ? 0 : 4), y1 = Y(b);
      const mx = (x0 + x1) / 2;
      const dd = `M ${x0} ${y0} C ${mx} ${y0}, ${mx} ${y1}, ${x1} ${y1}`;
      g.append(svgEl("path", { d: dd, fill: "none", stroke: COLORS.violet(), "stroke-width": (1 + w * 0.5) + 3, "stroke-opacity": 0.18, "stroke-linecap": "round", filter: "url(#mvf3-glow)" }));
      g.append(svgEl("path", { d: dd, fill: "none", stroke: COLORS.violet(), "stroke-width": 1 + w * 0.5, "stroke-opacity": 0.6, "stroke-linecap": "round" }));
    }
    return g;
  }
  const uFan = fan(-1, beta, branches.map((br) => ({ b: br.hist[0], w: br.mult })));
  const uInvFan = fan(4, OUT_STATE, branches.map((br) => ({ b: br.hist[3], w: br.mult })));
  svg.append(uFan, uInvFan);

  // ----- classical branch tracks in [0,3] (cyan family, glow) -----
  const trackGlowG = svgEl("g");
  const trackG = svgEl("g");
  for (const br of branches) {
    const w = 1.6 + br.mult * 1.4;
    trackGlowG.append(svgEl("path", {
      d: staircasePath(br.hist, 0, X, Y),
      fill: "none", stroke: br.color, "stroke-width": w + 3, "stroke-opacity": 0.2,
      "stroke-linecap": "round", filter: "url(#mvf3-glow)",
    }));
    const p = svgEl("path", {
      d: staircasePath(br.hist, 0, X, Y),
      fill: "none", stroke: br.color, "stroke-width": w,
      "stroke-linecap": "round", "stroke-opacity": 0.92,
    });
    p.dataset.branch = br.key;
    trackG.append(p);
    const lbl = svgText(X(0) - 8, Y(br.hist[0]) + 4, GREEK[br.key], "band-label", { "font-size": 12, "text-anchor": "end" });
    lbl.setAttribute("fill", br.color);
    trackG.append(lbl);
  }
  svg.append(trackGlowG, trackG);

  const inMark = svgEl("circle", { cx: X(-1), cy: Y(beta), r: 5.5, fill: COLORS.cyan(), stroke: COLORS.panel(), "stroke-width": 2 });
  svg.append(inMark, svgText(X(-1), Y(beta) - 10, "|β⟩", "band-label", { "text-anchor": "middle", "font-size": 12 }));
  const outGlow = svgEl("circle", { cx: X(4), cy: Y(OUT_STATE), r: 10, fill: COLORS.amber(), "fill-opacity": 0.5, filter: "url(#mvf3-glow)" });
  const outMark = svgEl("circle", { cx: X(4), cy: Y(OUT_STATE), r: 5.5, fill: COLORS.amber(), stroke: COLORS.panel(), "stroke-width": 2 });
  svg.append(outGlow, outMark, svgText(X(4) + 22, Y(OUT_STATE) + 4, "|g(β)⟩", "band-label", { "font-size": 12 }));

  const cursorLine = svgEl("line", { y1: M.t, y2: H - M.b, stroke: COLORS.amber(), "stroke-width": 1, "stroke-dasharray": "3 3", "stroke-opacity": 0.85 });
  svg.append(cursorLine);
  const markerG = svgEl("g");
  svg.append(markerG);

  const tRead = readout("t = -1.00");
  const badge = makeBadge("QUANTUM U · NO BRANCHES", "entangle");
  const playBtn = button("▶ play", () => { player.toggle(); syncPlayBtn(); });
  const tSlider = slider(T0, T1, 0.01, -1, (v) => { setT(v); player.stop(); syncPlayBtn(); }, "time t");
  api.controls.append(controlsBar(ctlGroup(playBtn, tSlider, tRead), ctlGroup(badge.el)));
  const note = el("p", { class: "viz-note", "aria-live": "polite" });
  api.controls.append(note);

  function phaseOf(v) {
    if (v < 0) return { kind: "q", badge: ["QUANTUM U · NO BRANCHES", "entangle"] };
    if (v > 3) return { kind: "q", badge: ["QUANTUM U⁻¹ · RE-FUSING", "entangle"] };
    return { kind: "c", badge: ["CLASSICAL · 4 BRANCHES", "branch"] };
  }

  function setT(v) {
    t = Math.max(T0, Math.min(T1, v));
    cursorLine.setAttribute("x1", X(t));
    cursorLine.setAttribute("x2", X(t));
    tRead.textContent = `t = ${t.toFixed(2)}`;
    tSlider.value = String(t);
    const ph = phaseOf(t);
    badge.set(ph.badge[0], ph.badge[1]);

    const inClassical = ph.kind === "c";
    trackG.querySelectorAll("path").forEach((p) => p.setAttribute("stroke-opacity", inClassical ? "0.95" : "0.28"));
    trackGlowG.querySelectorAll("path").forEach((p) => p.setAttribute("stroke-opacity", inClassical ? "0.2" : "0.05"));
    uFan.setAttribute("opacity", t <= 0.2 ? "1" : "0.28");
    uInvFan.setAttribute("opacity", t >= 2.8 ? "1" : "0.28");

    markerG.replaceChildren();
    if (inClassical) {
      for (const br of branches) {
        const bv = staircaseAt(br.hist, 0, t);
        markerG.append(svgEl("circle", { cx: X(t), cy: Y(bv), r: 4, fill: br.color, stroke: COLORS.panel(), "stroke-width": 1.5 }));
      }
      note.innerHTML = "A genuine four-branch ensemble is present — the same object as Figure 2, with the full algebra of section three. The branches are real and can be measured one at a time.";
    } else if (t < 0) {
      note.innerHTML = "Inside the first unitary <strong>U</strong>. One input, |β⟩, but no branches yet: this region does not resemble an ensemble at all, though the computer as a whole still carries the information that the input was β.";
    } else {
      note.innerHTML = "Inside <strong>U⁻¹</strong>. The four branches lose their separate identities and re-fuse: interference funnels them into a single definite answer |g(β)⟩. A mere collection of parallel classical worlds could never do this.";
    }
  }

  const player = makePlayer(host, (dt) => {
    let nt = t + dt * 0.55;
    if (nt > T1) nt = T0;
    setT(nt);
  });
  function syncPlayBtn() {
    playBtn.textContent = player.playing ? "❚❚ pause" : "▶ play";
    playBtn.setAttribute("aria-pressed", player.playing ? "true" : "false");
  }

  setT(-1);
}
