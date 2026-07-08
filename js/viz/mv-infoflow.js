/* mv-infoflow.js — Interactive aid (e): the paper's central claim, that the
 * structure of the multiverse is determined by INFORMATION FLOW.
 *
 * It maps the layered example of section five: one quantum network whose last
 * qubit is a fixed switch. Screened by "switch = 1" is a clean classical
 * ensemble — a patch of multiverse that slices cleanly into parallel universes
 * (cyan). Screened by "switch = 0" is a genuinely quantum computation — causally
 * autonomous but NOT sliceable into universes at all (violet). The two patches
 * are sealed off: no information crosses. Inside the classical side a one-way
 * valve lets information leak from the ensemble into the other degrees of
 * freedom, never back.
 *
 * The claim is made PROVABLE: inject a probe and it rides only the channels
 * that carry it — through the one-way valve into the other d.o.f., and it STOPS
 * at the seal, never reaching the quantum arm. A live readout tallies where the
 * information reached and where it was blocked. Toggle the universe slicing to
 * see where "universes" are, and are not, a valid approximation. Structure all
 * the way down, all of it fixed by where information can flow.
 */

import {
  COLORS, svgEl, svgText, glowFilterDefs, controlsBar, ctlGroup, button, el, REDUCED, buildViz,
} from "./mv-common.js";
import { makeBadge, makeCallout } from "./kit.js";

const W = 680, H = 340;

export default function init(host, harness) {
  const rm = harness?.reducedMotion ?? REDUCED;

  const api = buildViz(host, {
    ariaLabel: "Information-flow map: a sealed quantum patch, a classical ensemble that slices into universes, and a one-way valve to the remaining degrees of freedom.",
    hint: "Click a box to trace its channels; inject a probe and watch the seal block it from the quantum arm.",
    caption: "<strong>The structure of the multiverse is information flow.</strong> One switch qubit sorts the network in two. Where information can flow — and where it cannot — is what decides whether a patch is a <span style=\"color:var(--cyan)\">sliceable ensemble of universes</span>, a <span style=\"color:var(--violet)\">genuinely quantum region with no slicing</span>, or a sink of <span style=\"color:var(--amber)\">leaked records</span>. Nothing else is doing the work.",
    fallback: "A map of a layered quantum network: a quantum patch and a classical ensemble sealed from each other, with a one-way information valve from the ensemble to the other degrees of freedom. Only the classical ensemble slices into parallel universes.",
  });

  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}` });
  svg.append(glowFilterDefs("mvif-glow", 2.4));
  api.stage.append(svg);

  // colour law: violet = quantum (not sliceable), cyan = ensemble (universes),
  // amber = leaked records / other d.o.f., amber = switch (information).
  const boxes = {
    quantum: { x: 34, y: 92, w: 250, h: 168, title: "Quantum computation", sub: "switch = 0 · autonomous, but NOT sliceable", color: COLORS.violet(), sliceable: false },
    ensemble: { x: 384, y: 92, w: 262, h: 82, title: "Classical ensemble", sub: "switch = 1 · z-components, sliceable", color: COLORS.cyan(), sliceable: true },
    other: { x: 384, y: 196, w: 262, h: 66, title: "Other degrees of freedom", sub: "x, y components · not sliceable", color: COLORS.amber(), sliceable: false },
  };

  const regionEls = {};
  function drawBox(key, b) {
    const g = svgEl("g", { class: "flow-region", "data-key": key, tabindex: "0", role: "button", "aria-label": b.title });
    g.append(svgEl("rect", {
      x: b.x, y: b.y, width: b.w, height: b.h, rx: 10,
      fill: `color-mix(in srgb, ${b.color} 14%, ${COLORS.inset()})`,
      stroke: b.color, "stroke-width": 1.4,
    }));
    g.append(svgText(b.x + 12, b.y + 24, b.title, "region-title"));
    g.append(svgText(b.x + 12, b.y + 42, b.sub, "region-sub"));
    svg.append(g);
    regionEls[key] = g;
    g.addEventListener("click", () => selectRegion(key));
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectRegion(key); } });
  }

  // switch qubit — amber (the information that sorts the network)
  svg.append(svgEl("rect", { x: W / 2 - 74, y: 24, width: 148, height: 40, rx: 8, fill: COLORS.inset(), stroke: COLORS.amber(), "stroke-width": 1.3 }));
  svg.append(svgText(W / 2, 42, "switch qubit N", "region-title", { "text-anchor": "middle" }));
  svg.append(svgText(W / 2, 57, "fixed · sorts the network in two", "region-sub", { "text-anchor": "middle" }));

  for (const k of Object.keys(boxes)) drawBox(k, boxes[k]);

  const swx = W / 2, swy = 64;
  svg.append(svgEl("path", { d: `M ${swx} ${swy} C ${swx} 88, 200 78, 159 92`, fill: "none", stroke: COLORS.amber(), "stroke-opacity": 0.5, "stroke-dasharray": "4 3" }));
  svg.append(svgEl("path", { d: `M ${swx} ${swy} C ${swx} 88, 470 78, 515 92`, fill: "none", stroke: COLORS.amber(), "stroke-opacity": 0.5, "stroke-dasharray": "4 3" }));

  // seal between the two arms — red, no info flows
  const sealX = 334;
  svg.append(svgEl("line", { x1: sealX, y1: 96, x2: sealX, y2: 256, stroke: COLORS.bad(), "stroke-width": 3 }));
  svg.append(svgEl("line", { x1: sealX + 8, y1: 96, x2: sealX + 8, y2: 256, stroke: COLORS.bad(), "stroke-width": 3 }));
  svg.append(svgText(sealX + 4, 88, "sealed — no info flow", "region-sub", { "text-anchor": "middle", fill: COLORS.bad() }));

  // one-way valve: ensemble -> other (amber info flow), reverse blocked
  const valveX = 515;
  svg.append(svgEl("path", {
    id: "mv-valve", d: `M ${valveX} 174 L ${valveX} 196`, fill: "none",
    stroke: COLORS.amber(), "stroke-width": 2.4, "marker-end": "url(#mv-arrow)",
  }));
  const defs = svgEl("defs");
  const marker = svgEl("marker", { id: "mv-arrow", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" });
  marker.append(svgEl("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: COLORS.amber() }));
  defs.append(marker);
  svg.append(defs);
  svg.append(svgText(valveX + 10, 188, "one-way valve", "region-sub", { fill: COLORS.amber() }));
  svg.append(svgEl("line", { x1: valveX + 30, y1: 196, x2: valveX + 30, y2: 174, stroke: COLORS.bad(), "stroke-width": 2, "stroke-dasharray": "3 3" }));
  svg.append(svgText(valveX + 34, 186, "✕", "region-sub", { fill: COLORS.bad() }));

  // universe-slicing overlay (cyan)
  const sliceG = svgEl("g", { opacity: 0 });
  const eb = boxes.ensemble;
  for (let i = 1; i < 4; i++) {
    const x = eb.x + (eb.w / 4) * i;
    sliceG.append(svgEl("line", { x1: x, y1: eb.y + 6, x2: x, y2: eb.y + eb.h - 6, stroke: COLORS.cyan(), "stroke-dasharray": "4 3", "stroke-width": 1.2 }));
  }
  sliceG.append(svgText(eb.x + eb.w / 2, eb.y + eb.h - 8, "4 parallel universes", "region-sub", { "text-anchor": "middle", fill: COLORS.cyan() }));
  const noSlice = (b) => sliceG.append(svgText(b.x + b.w - 12, b.y + b.h - 10, "no valid slicing", "region-sub", { "text-anchor": "end", fill: COLORS.bad() }));
  noSlice(boxes.quantum); noSlice(boxes.other);
  svg.append(sliceG);

  // probe token (amber = information) with glow
  const probeGlow = svgEl("circle", { r: 11, fill: COLORS.amber(), "fill-opacity": 0.5, opacity: 0, filter: "url(#mvif-glow)" });
  const probe = svgEl("circle", { r: 6, fill: COLORS.amber(), stroke: COLORS.panel(), "stroke-width": 2, opacity: 0 });
  svg.append(probeGlow, probe);

  // per-region badges
  const badgeQ = makeBadge("NOT SLICEABLE", "entangle");
  const badgeE = makeBadge("SLICES INTO 4 UNIVERSES", "branch");
  const reachRead = el("span", { class: "viz-readout" }, "probe idle");

  const injectBtn = button("inject a probe of information", () => runProbe());
  let sliced = false;
  const sliceBtn = button("slice into universes", () => {
    sliced = !sliced;
    sliceG.setAttribute("opacity", sliced ? "1" : "0");
    sliceBtn.setAttribute("aria-pressed", sliced ? "true" : "false");
    note.innerHTML = sliced
      ? "Only the <strong>classical ensemble</strong> slices into parallel universes. The quantum patch and the leaked degrees of freedom have no consistent slicing — there, &lsquo;universes&rsquo; are simply not an applicable approximation."
      : defaultNote;
  });
  api.controls.append(controlsBar(
    ctlGroup(injectBtn, sliceBtn),
    ctlGroup(reachRead),
    ctlGroup(badgeE.el, badgeQ.el),
  ));
  const defaultNote = "Click a box to trace its channels. The two arms are sealed; inside the classical arm, information leaks one way, from the ensemble outward.";
  const note = el("p", { class: "viz-note", "aria-live": "polite" }, defaultNote);
  api.controls.append(note);
  api.controls.append(makeCallout("THE WHOLE CLAIM",
    "There is no extra ingredient. What makes a patch an ensemble of universes, or a lump of quantum motion, or a record-sink, is nothing but where information can and cannot flow. Slice the flow, and you have sliced the multiverse.",
    "info"));

  let selected = null;
  function selectRegion(key) {
    selected = key;
    Object.entries(regionEls).forEach(([k, g]) => g.classList.toggle("active", k === key));
    reachRead.textContent = `selected: ${boxes[key].title}`;
    if (key === "quantum") note.innerHTML = "The <strong>quantum computation</strong> is causally autonomous but cannot be analysed into sub-universes at all. It is sealed off from the classical arm: no information passes between them.";
    else if (key === "ensemble") note.innerHTML = "The <strong>classical ensemble</strong> is a clean slice-able patch of multiverse — genuine parallel universes. Its information leaks outward through the one-way valve, but nothing reaches it from the other arm.";
    else note.innerHTML = "The <strong>other degrees of freedom</strong> receive information from the ensemble through the one-way valve, but can never send any back, and cannot be sliced into universes.";
    void selected;
  }

  function runProbe() {
    const start = { x: boxes.ensemble.x + boxes.ensemble.w / 2, y: boxes.ensemble.y + boxes.ensemble.h / 2 };
    const end = { x: boxes.other.x + boxes.other.w / 2, y: boxes.other.y + boxes.other.h / 2 };
    note.innerHTML = "Probe injected in the <strong>classical ensemble</strong>. It rides the one-way valve into the other degrees of freedom — and stops. The seal blocks it from ever reaching the quantum arm.";
    reachRead.textContent = "reached: other d.o.f. ✓ · quantum arm: blocked ✗";
    const place = (x, y, o) => { probe.setAttribute("cx", x); probe.setAttribute("cy", y); probe.setAttribute("opacity", o); probeGlow.setAttribute("cx", x); probeGlow.setAttribute("cy", y); probeGlow.setAttribute("opacity", o); };
    if (rm) { place(end.x, end.y, 1); return; }
    place(start.x, start.y, 1);
    const dur = 1100, t0 = performance.now();
    const step = (now) => {
      const u = Math.min(1, (now - t0) / dur);
      place(start.x + (end.x - start.x) * u, start.y + (end.y - start.y) * u, 1);
      if (u < 1) requestAnimationFrame(step);
      else setTimeout(() => { probe.setAttribute("opacity", "0.4"); probeGlow.setAttribute("opacity", "0.2"); }, 400);
    };
    requestAnimationFrame(step);
  }
}
