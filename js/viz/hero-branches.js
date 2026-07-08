/* hero-branches.js — landing hero. Canvas 2D, no libraries, fully offline.
 *
 * The thesis made visual: ONE braided bundle of information-flow filaments
 * drifts along the horizontal. A translucent slicing line sweeps across it;
 * where it passes, the filaments RESOLVE into distinct strand-groups
 * (universes) in the semantic palette — amber (information), cyan (branches),
 * violet (entanglement) — then dissolve back into an undifferentiated whole.
 * The structure never changes; only the slicing does. (Signature move #4.)
 *
 * Contract: default-export init(el, harness). Uses the harness for DPR capping,
 * offscreen pause, and reduced-motion policy; degrades gracefully if called
 * single-arg (older dispatcher).
 */

import { glowStroke, rgba, cssVar } from "./kit.js";

const STRANDS = 46;
const POINTS = 34;

export default function init(el, harness) {
  const rm = harness ? harness.reducedMotion
    : window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dprOf = () => (harness ? harness.dpr() : Math.min(window.devicePixelRatio || 1, 2));

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  el.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");

  const GROUPS = [
    () => cssVar("--cyan", "#6fd3ff"),
    () => cssVar("--amber", "#ffc36b"),
    () => cssVar("--cyan", "#6fd3ff"),
    () => cssVar("--violet", "#b48cff"),
    () => cssVar("--amber", "#ffc36b"),
  ];

  // Deterministic per-strand parameters (built ONCE; geometry never changes).
  let seed = 1337;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const strands = [];
  for (let sI = 0; sI < STRANDS; sI++) {
    const g = sI % GROUPS.length;
    strands.push({
      group: g,
      phase: (g / GROUPS.length) * Math.PI * 2 + (rnd() - 0.5) * 0.6,
      amp: 0.10 + g * 0.03 + rnd() * 0.05,   // fraction of height
      twist: 2.0 + rnd() * 1.2,
      wob: 0.02 + rnd() * 0.03,
      seed: rnd() * 9,
    });
  }

  let W = 0, H = 0;
  function size() {
    const dpr = dprOf();
    W = Math.max(320, el.clientWidth || 900);
    H = Math.max(280, el.clientHeight || 460);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  if ("ResizeObserver" in window) {
    let last = 0;
    new ResizeObserver(() => {
      if (Math.abs((el.clientWidth || 0) - last) > 2) { last = el.clientWidth; size(); draw(state.t); }
    }).observe(el);
  }

  const state = { t: 0 };

  // strand point at parameter u∈[0,1], vertically centred, drifting in time t
  function pt(sd, u, t) {
    const x = u * W;
    const a = u * sd.twist * Math.PI + sd.phase + t * 0.12;
    const y = H * 0.5
      + Math.sin(a) * sd.amp * H
      + Math.sin(u * 9 + sd.seed + t * 0.2) * sd.wob * H;
    return [x, y];
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    // slicing line sweeps horizontally on a slow sine, pausing at turnarounds
    const sliceU = 0.5 + 0.42 * Math.sin(t * 0.22);
    const sliceX = sliceU * W;

    for (const sd of strands) {
      const color = GROUPS[sd.group]();
      // resolve factor: near the slice the strand is bright & differentiated
      // (sampled at its own mid-x); far away it's dim & undifferentiated.
      const [mx] = pt(sd, sliceU, t);
      const d = Math.abs(mx - sliceX) / W;
      const resolve = Math.max(0, 1 - d / 0.28);            // 1 at slice → 0 far
      const pulse = 0.85 + 0.15 * Math.sin(t * 0.7 + sd.seed * 2);
      const alpha = (0.08 + 0.5 * resolve) * pulse;
      const drawColor = resolve > 0.02 ? color : rgba(color, 1); // same hue, dimmed via alpha

      glowStroke(ctx, drawColor, { width: 1.1 + resolve * 0.9, glow: 3 + resolve * 6, alpha }, (c) => {
        let p = pt(sd, 0, t);
        c.moveTo(p[0], p[1]);
        for (let i = 1; i < POINTS; i++) {
          p = pt(sd, i / (POINTS - 1), t);
          c.lineTo(p[0], p[1]);
        }
      });
    }

    // the slicing line itself — barely-there cyan
    const cyan = cssVar("--cyan", "#6fd3ff");
    const grad = ctx.createLinearGradient(sliceX - 30, 0, sliceX + 30, 0);
    grad.addColorStop(0, rgba(cyan, 0));
    grad.addColorStop(0.5, rgba(cyan, 0.10));
    grad.addColorStop(1, rgba(cyan, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(sliceX - 30, 0, 60, H);
    ctx.strokeStyle = rgba(cyan, 0.28);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sliceX, H * 0.06);
    ctx.lineTo(sliceX, H * 0.94);
    ctx.stroke();
  }

  // Reduced motion: one meaningful still (plane mid-bundle), no loop.
  if (rm) { state.t = 3.6; draw(state.t); return; }

  const t0 = performance.now();
  function frame(now) {
    state.t = (now - t0) / 1000;
    draw(state.t);
  }

  // Prefer the harness for offscreen pause; fall back to a local rAF loop.
  if (harness && harness.register) {
    let raf = 0;
    harness.register(el, {
      start() { const loop = (n) => { frame(n); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); },
      stop() { cancelAnimationFrame(raf); },
    });
  } else {
    let raf = 0, running = true;
    const loop = (n) => { if (!running) return; frame(n); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        const vis = entries.some((e) => e.isIntersecting) && !document.hidden;
        if (vis && !running) { running = true; raf = requestAnimationFrame(loop); }
        else if (!vis) { running = false; cancelAnimationFrame(raf); }
      }).observe(el);
    }
  }
  draw(0);
}
