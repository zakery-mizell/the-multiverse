/* rs-nonlocal-slice.js — Interactive: the Schrödinger picture's defect that the
 * paper exposes (§1 end): projectors act on the full state vector of everything,
 * so a local measurement appears to slice the entire multiverse; the Heisenberg
 * construction (§3) foliates only the participating systems, and the multiplicity
 * spreads locally. Zero-library SVG + rAF animation.
 */
import { h, s, cssVar, REDUCED } from "./rs-common.js";
import { makeBadge } from "./kit.js";

const W = 720, H = 300;

const SYSTEMS = [
  { x: 90,  name: "qubit S",         color: "--qubit-1", r: 13 },
  { x: 175, name: "measurer M",      color: "--qubit-2", r: 13 },
  { x: 330, name: "lab wall",        color: "--ink-faint", r: 9 },
  { x: 480, name: "the Moon",        color: "--ink-faint", r: 10 },
  { x: 640, name: "distant galaxy",  color: "--ink-faint", r: 12 },
];
const MEAS_X = (SYSTEMS[0].x + SYSTEMS[1].x) / 2;
const MIDY = H / 2;
const SPLIT = 34; // vertical offset of the two instances

export default function init(el) {
  const colA = cssVar("--branch-a", "#6fd3ff");
  const colB = cssVar("--branch-b", "#4aa8e0");
  const colEdge = cssVar("--edge-strong", "rgba(232,234,242,0.16)");
  const colInk = cssVar("--ink-muted", "#98a0b5");
  const colWarn = cssVar("--violet", "#b48cff");   // the DNA's "bad slicing" ink

  /* controls */
  const btnS = h("button", { class: "rs-btn active", type: "button", "aria-pressed": "true" }, "Schrödinger picture");
  const btnH = h("button", { class: "rs-btn", type: "button", "aria-pressed": "false" }, "Heisenberg picture");
  const btnGo = h("button", { class: "rs-btn", type: "button" }, "M measures S");
  const btnReset = h("button", { class: "rs-btn", type: "button" }, "Reset");
  const badge = makeBadge("Schrödinger: slices everything", "entangle");
  el.append(h("div", { class: "rs-controls" },
    h("span", { class: "rs-group" }, btnS, btnH), btnGo, btnReset, badge.el));

  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img",
    "aria-label": "Diagram comparing how a measurement splits systems in the two pictures" });
  el.append(svg);

  const note = h("div", { class: "rs-readout" });
  el.append(note);

  let mode = "S";     // S | H
  let phase = 0;      // 0 = before, animating 0..1, 1 = split done
  let raf = 0;

  /* static scenery: space axis */
  svg.append(s("line", { x1: 30, y1: H - 26, x2: W - 30, y2: H - 26, stroke: colEdge, "stroke-width": 1 }));
  svg.append(s("text", { x: W - 30, y: H - 10, "text-anchor": "end", fill: colInk, "font-size": 11 }, "space →"));

  const layer = s("g");
  svg.append(layer);

  function systemNode(sys, dy, tint, alpha) {
    const g = s("g", { opacity: alpha });
    g.append(s("circle", {
      cx: sys.x, cy: MIDY + dy, r: sys.r,
      fill: tint || cssVar(sys.color, "#888"),
      "fill-opacity": sys.color === "--ink-faint" ? 0.55 : 0.9,
    }));
    return g;
  }

  function draw() {
    layer.textContent = "";
    const p = phase; // 0..1
    const splitNow = (x) => {
      if (mode === "S") return p;                      // everything splits at once
      // Heisenberg: split originates at the measurement event and spreads ≤ c;
      // within this animation only S and M (which participated) are foliated.
      const isLocal = x === SYSTEMS[0].x || x === SYSTEMS[1].x;
      if (!isLocal) return 0;
      const reach = p * 260;                            // light-cone radius
      return Math.abs(x - MEAS_X) < reach ? Math.min(1, (reach - Math.abs(x - MEAS_X)) / 60) : 0;
    };

    // slicing plane (Schrödinger defect): a cut through everything, everywhere
    if (mode === "S" && p > 0) {
      const cutOpacity = 0.25 + 0.45 * Math.min(1, p * 2);
      layer.append(s("line", {
        x1: 40, y1: MIDY, x2: W - 40, y2: MIDY,
        stroke: colWarn, "stroke-width": 2, "stroke-dasharray": "10 6",
        opacity: cutOpacity,
      }));
      layer.append(s("text", {
        x: W - 44, y: MIDY - 8, "text-anchor": "end", fill: colWarn, "font-size": 11,
      }, "the projector cuts the state vector of everything, all at once"));
    }
    // light cone circle (Heisenberg locality)
    if (mode === "H" && p > 0 && p < 1) {
      layer.append(s("circle", {
        cx: MEAS_X, cy: MIDY, r: p * 260,
        fill: "none", stroke: colInk, "stroke-width": 1, "stroke-dasharray": "4 5", opacity: 0.5,
      }));
    }

    for (const sys of SYSTEMS) {
      const f = splitNow(sys.x); // 0 = single, 1 = fully split
      if (f <= 0.02) {
        layer.append(systemNode(sys, 0, null, 1));
      } else {
        layer.append(systemNode(sys, -SPLIT * f, colA, 0.95));
        layer.append(systemNode(sys, SPLIT * f, colB, 0.95));
      }
      layer.append(s("text", {
        x: sys.x, y: H - 40, "text-anchor": "middle", fill: colInk, "font-size": 11,
      }, sys.name));
    }

    // measurement event marker
    if (p > 0) {
      layer.append(s("circle", { cx: MEAS_X, cy: MIDY, r: 4, fill: cssVar("--accent", "#d9a441") }));
    }
  }

  function setNote() {
    if (phase === 0) {
      note.innerHTML =
        "<strong>Before:</strong> qubit S, measurer M, and far-away systems that take no part in the measurement. Press <em>M measures S</em> in each picture and compare what gets foliated.";
    } else if (mode === "S") {
      note.innerHTML =
        "<strong>Schrödinger picture:</strong> the relative states are defined by projectors acting on the full state vector of <em>everything</em> — so the description slices the lab wall, the Moon, and the distant galaxy into two, instantly, though none of them interacted with anything. That is the misleading appearance of non-locality (and why Vaidman concluded a universe must be spatially unbounded). It is a defect of this <em>description</em>: the Schrödinger state is a holistic encoding that misplaces where things happen.";
    } else {
      note.innerHTML =
        "<strong>Heisenberg picture:</strong> only the two systems that became entangled through the measurement — S and M — are foliated into relative states, each by its own separate definition (eqs. 3.9 and 3.11). The multiplicity spreads outward through local interactions at light speed or slower; the galaxy is untouched. Everett universes are spatially bounded, growing regions.";
    }
  }

  function animateTo(target) {
    cancelAnimationFrame(raf);
    if (REDUCED) { phase = target; draw(); setNote(); return; }
    const t0 = performance.now(), from = phase, dur = 1100;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      phase = from + (target - from) * (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
      draw();
      if (k < 1) raf = requestAnimationFrame(step);
      else { phase = target; draw(); setNote(); }
    };
    raf = requestAnimationFrame(step);
  }

  function setMode(m) {
    mode = m;
    btnS.classList.toggle("active", m === "S");
    btnH.classList.toggle("active", m === "H");
    btnS.setAttribute("aria-pressed", m === "S");
    btnH.setAttribute("aria-pressed", m === "H");
    badge.set(m === "S" ? "Schrödinger: slices everything" : "Heisenberg: spatially bounded",
      m === "S" ? "entangle" : "branch");
    phase = 0;
    draw(); setNote();
  }
  btnS.addEventListener("click", () => setMode("S"));
  btnH.addEventListener("click", () => setMode("H"));
  btnGo.addEventListener("click", () => { phase = 0; draw(); animateTo(1); });
  btnReset.addEventListener("click", () => { cancelAnimationFrame(raf); phase = 0; draw(); setNote(); });

  draw(); setNote();
}
