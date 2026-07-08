/* mv-common.js — shared helpers + the shared "story" (states, gates, colours)
 * used by every visualization on structure-of-multiverse.html, so that
 * Figures 1, 2 and 3 (remade) all show the SAME computation, as in the paper. */

export const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/* Semantic colour system (matches REFERENCE-DESIGN-DNA):
 *   amber  = information / records / accessible   (--amber)
 *   cyan   = branches / universes / observers / active  (--cyan) + a within-viz
 *            CYAN FAMILY so the four fungible universes read as four shades of
 *            ONE colour (they are all "universes"), never mixed with violet.
 *   violet = interference / entanglement / re-mixing / inaccessible (--violet)
 * The four-branch family uses the reference's universe cyan support hues. */
export const BRANCH_HEX = {
  alpha: "#a5e8ff",   // lightest cyan
  beta: "#6fd3ff",    // primary cyan (the "hero" input β)
  gamma: "#3fa4e6",   // mid cyan
  delta: "#2e86c9",   // deep cyan
};

export const COLORS = {
  // four universes — a cyan family (branches are cyan, by the semantic law)
  alpha: () => BRANCH_HEX.alpha,
  beta: () => cssVar("--cyan", BRANCH_HEX.beta),
  gamma: () => BRANCH_HEX.gamma,
  delta: () => BRANCH_HEX.delta,
  // three fixed-meaning accents
  amber: () => cssVar("--amber", "#ffc36b"),
  cyan: () => cssVar("--cyan", "#6fd3ff"),
  violet: () => cssVar("--violet", "#b48cff"),
  gold: () => cssVar("--amber", "#ffc36b"),        // legacy alias → amber (information)
  blue: () => cssVar("--violet", "#b48cff"),       // legacy alias → violet (interference/inaccessible)
  accent: () => cssVar("--amber", "#ffc36b"),
  // inks + surfaces
  ink: () => cssVar("--ink", "#e8eaf2"),
  inkMuted: () => cssVar("--ink-dim", "#98a0b5"),
  inkFaint: () => cssVar("--ink-faint", "#5c6478"),
  edge: () => cssVar("--line", "rgba(232,234,242,0.08)"),
  edgeStrong: () => cssVar("--edge-strong", "rgba(232,234,242,0.16)"),
  panel: () => cssVar("--bg-1", "#0b0e17"),
  inset: () => cssVar("--bg-inset", "#080b12"),
  ok: () => cssVar("--cyan", "#6fd3ff"),
  bad: () => cssVar("--bad", "#ff8a8a"),
};

/* Ordered branch colours for the four fungible universes. */
export function branchColor(key) { return COLORS[key](); }

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Random invertible function (permutation) on {0..n-1}, Fisher–Yates. */
export function makePerm(n, rng) {
  const p = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  return p;
}

/* ------- the shared story: one reversible classical computation ---------
 * N = 5 bits, so states are the integers 0..31 ("one large binary number").
 * f0, f1, f2 are fixed invertible functions (the same for every figure).
 * Inputs: alpha (x2), beta (x4), gamma (x1), delta (x5)  — as in Fig. 2.  */
export const N_BITS = 5;
export const N_STATES = 32;

const rngStory = mulberry32(20010412);
export const F = [makePerm(N_STATES, rngStory), makePerm(N_STATES, rngStory), makePerm(N_STATES, rngStory)];

export const INPUTS = { alpha: 6, beta: 9, gamma: 19, delta: 27 };
export const MULT = { alpha: 2, beta: 4, gamma: 1, delta: 5 };
export const BRANCH_KEYS = ["alpha", "beta", "gamma", "delta"];
export const GREEK = { alpha: "α", beta: "β", gamma: "γ", delta: "δ" };

/* history(x) = [x, f0(x), f1(f0(x)), f2(f1(f0(x)))] */
export function history(x) {
  const h = [x];
  for (const f of F) h.push(f[h[h.length - 1]]);
  return h;
}

export function toBin(v, n = N_BITS) {
  return v.toString(2).padStart(n, "0");
}

/* ---------- DOM helpers ---------- */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of children) node.append(c);
  return node;
}

const SVG_NS = "http://www.w3.org/2000/svg";
export function svgEl(tag, attrs = {}, ...children) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  for (const c of children) node.append(c);
  return node;
}
export function svgText(x, y, str, cls, attrs = {}) {
  const t = svgEl("text", { x, y, class: cls || "", ...attrs });
  t.textContent = str;
  return t;
}

/* Additive-glow filter for SVG marks: a soft coloured blur under the crisp
 * core reads as the reference's "glow, no box-shadow" look on the dark bg.
 * Append the returned <defs> once; reference it with filter="url(#id)". */
export function glowFilterDefs(id, deviation = 2.4) {
  const defs = svgEl("defs");
  const f = svgEl("filter", { id, x: "-60%", y: "-60%", width: "220%", height: "220%" });
  f.append(svgEl("feGaussianBlur", { in: "SourceGraphic", stdDeviation: deviation, result: "b" }));
  const merge = svgEl("feMerge");
  merge.append(svgEl("feMergeNode", { in: "b" }), svgEl("feMergeNode", { in: "b" }), svgEl("feMergeNode", { in: "SourceGraphic" }));
  f.append(merge);
  defs.append(f);
  return defs;
}

/* Staircase history path: plateaus at integer t, smooth s-curve inside the
 * "computational step" band [k+bandLo, k+bandHi]. X/Y are mapping fns. */
export function staircasePath(values, tStart, X, Y, bandLo = 0.3, bandHi = 0.7) {
  let d = "";
  for (let i = 0; i < values.length; i++) {
    const t = tStart + i;
    const y = Y(values[i]);
    const xPlateauStart = i === 0 ? X(t) : X(t - 1 + bandHi);
    if (i === 0) d += `M ${X(t)} ${y}`;
    else {
      // s-curve from previous plateau end to this plateau start
      const x0 = X(t - 1 + bandLo), x1 = X(t - 1 + bandHi);
      const y0 = Y(values[i - 1]);
      const mx = (x0 + x1) / 2;
      d += ` L ${x0} ${y0} C ${mx} ${y0}, ${mx} ${y}, ${x1} ${y}`;
    }
    if (i < values.length - 1) d += ` L ${X(t + bandLo)} ${y}`;
    else d += ` L ${X(t)} ${y}`;
    void xPlateauStart;
  }
  return d;
}

/* Value of the staircase at fractional time (for cursors); smoothstep inside band. */
export function staircaseAt(values, tStart, t, bandLo = 0.3, bandHi = 0.7) {
  const rel = t - tStart;
  const i = Math.floor(rel);
  if (i < 0) return values[0];
  if (i >= values.length - 1) return values[values.length - 1];
  const frac = rel - i;
  if (frac <= bandLo) return values[i];
  if (frac >= bandHi) return values[i + 1];
  const u = (frac - bandLo) / (bandHi - bandLo);
  const s = u * u * (3 - 2 * u);
  return values[i] + (values[i + 1] - values[i]) * s;
}

/* ---------- viz-panel apparatus builder ----------
 * Assembles the reference "instrument" unit inside a [data-viz] host:
 *   stage (the drawing surface) → hint (try-this) → controls → caption →
 *   hidden text fallback.  Returns the pieces so a module fills them in.
 * The whole apparatus reads as one bordered object (styled in mv.css). */
export function buildViz(host, { ariaLabel = "", hint = "", caption = "", fallback = "" } = {}) {
  const stage = el("div", { class: "viz-stage" });
  if (ariaLabel) { stage.setAttribute("role", "img"); stage.setAttribute("aria-label", ariaLabel); }
  const hintEl = hint ? el("p", { class: "viz-hint" }) : null;
  if (hintEl) hintEl.innerHTML = hint;
  // Neutral vertical stack that holds the controls bar, live notes, proof
  // panels and callouts.  The actual .viz-controls (with its hairline top
  // border) is the controlsBar() a module appends into this.
  const controls = el("div", { class: "viz-apparatus" });
  const captionEl = el("p", { class: "viz-caption", "aria-live": "polite" });
  if (caption) captionEl.innerHTML = caption;
  const fb = el("figure", { class: "viz-fallback", hidden: "" });
  const fbCap = el("figcaption");
  fbCap.textContent = fallback || caption.replace(/<[^>]+>/g, "");
  fb.append(fbCap);
  host.append(stage);
  if (hintEl) host.append(hintEl);
  host.append(controls, captionEl, fb);
  return {
    stage, controls, captionEl,
    setCaption(html) { captionEl.innerHTML = html; },
    setHint(html) { if (hintEl) hintEl.innerHTML = html; },
  };
}

/* A small semantic legend row (chips) for a panel. items: [{label, kind}]. */
export function legendRow(items) {
  const row = el("div", { class: "mv-legend" });
  for (const it of items) {
    const chip = el("span", { class: `mv-legend-chip mv-legend--${it.kind}` });
    row.append(chip, document.createTextNode(" " + it.label));
    row.append(el("span", { class: "mv-legend-gap" }));
  }
  return row;
}

/* ---------- control builders ---------- */
export function controlsBar(...groups) {
  const bar = el("div", { class: "viz-controls" });
  for (const g of groups) bar.append(g);
  return bar;
}
export function ctlGroup(...items) {
  const g = el("span", { class: "ctl-group" });
  for (const it of items) g.append(it);
  return g;
}
export function button(label, onClick, aria) {
  return el("button", { class: "viz-btn", type: "button", "aria-label": aria || label, onclick: onClick }, label);
}
export function slider(min, max, step, value, onInput, aria) {
  const s = el("input", {
    class: "viz-slider", type: "range", min, max, step, value, "aria-label": aria || "value",
  });
  s.addEventListener("input", () => onInput(parseFloat(s.value)));
  return s;
}
export function readout(initial) {
  return el("span", { class: "viz-readout", "aria-live": "off" }, initial);
}

/* Autoplay loop helper: honors prefers-reduced-motion (no autostart), pauses
 * offscreen, exposes toggle(). tick(dtSeconds) drives the animation. */
export function makePlayer(host, tick, { autoStart = false } = {}) {
  let playing = false, raf = 0, last = 0, visible = true;
  const step = (now) => {
    if (!playing) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    tick(dt);
    raf = requestAnimationFrame(step);
  };
  const start = () => {
    if (playing || !visible) return;
    playing = true; last = performance.now();
    raf = requestAnimationFrame(step);
  };
  const stop = () => { playing = false; cancelAnimationFrame(raf); };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (!visible) { if (playing) { stop(); playing = true; } } // remember intent
      else if (playing) { playing = false; start(); }
    }, { rootMargin: "80px" }).observe(host);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && playing) { stop(); playing = true; }
    else if (!document.hidden && playing) { playing = false; start(); }
  });
  if (autoStart && !REDUCED) start();
  return {
    get playing() { return playing; },
    start, stop,
    toggle() { playing ? stop() : start(); return playing; },
  };
}

/* KaTeX helper for live formula readouts inside aids. */
export function tex(elmt, src, display = false) {
  if (window.katex) {
    window.katex.render(src, elmt, { displayMode: display, throwOnError: false, strict: "ignore" });
  } else {
    elmt.textContent = src;
  }
  return elmt;
}
