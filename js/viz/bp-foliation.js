/* bp-foliation.js — §8 "So, what is a universe?".
 *
 * One fixed underlying quantum structure — a braid of worldline threads in a 2D
 * block (branch coordinate × time) — is built ONCE and never regenerated. A
 * draggable slice (a "moment" / spacelike surface) cuts the block into
 * "universes": the threads are grouped, by where they cross the slice, into
 * cyan-shaded families. Because the threads braid, moving the slice — or
 * choosing a differently-shaped slicing — regroups the SAME threads into
 * different universes. The worlds are a slicing of one whole, not seams built
 * into reality.
 *
 * Everett/Deutsch framing: slicing the multiverse into universes by information
 * flow is, Deutsch suggests, the same kind of act as slicing spacetime into
 * moments — "a moment is a kind of universe." A universe is a point of view: the
 * branch from inside which we happen to be looking.
 *
 * Honesty is provable, not asserted: a checksum of the braid geometry is
 * re-derived after every re-slice and diffed against the original in the DOM —
 * always bit-for-bit identical. The structure literally does not change; only
 * your description of it does. (Signature move 4: one structure, re-sliced;
 * guarded by a build-once flag. Signature move 1: the money-shot diff. Move 5:
 * cyan universe family + badge + callout.)
 */

import {
  h, rgba, glowStroke, glowDot, halo,
  makeBadge, makeCallout, diffChars, smoothstep, relax,
  branch, inks,
} from "./kit.js";

const NTHREADS = 44;
const NUNIV = 4;                                   // universes per slicing
const TSAMP = 64;                                  // samples per thread
const UNIV_HUES = ["#a5e8ff", "#6fd3ff", "#3fa4e6", "#2e86c9"]; // one cyan family
const RESOLVE_W = 0.15;                            // t-band over which threads "resolve"

export default function init(host, harness) {
  const rm = harness ? harness.reducedMotion : false;
  const dpr = () => (harness ? harness.dpr() : Math.min(window.devicePixelRatio || 1, 2));
  const K = inks();

  // ---- BUILD THE STRUCTURE ONCE (guarded) ----------------------------------
  let structureBuilt = false;
  const threads = [];
  (function build() {
    if (structureBuilt) return;
    let seed = 0x1a2b3c4d;
    const rnd = () => {
      seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 1) >>> 0;
      seed = (Math.imul(seed ^ (seed >>> 13), 0x297a2d39) + 1) >>> 0;
      return ((seed ^ (seed >>> 16)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < NTHREADS; i++) {
      const x0 = (i + 0.5) / NTHREADS;             // evenly spaced base branch coord
      const modes = [];
      for (let m = 0; m < 3; m++) {
        modes.push({ f: 1 + Math.floor(rnd() * 3) + m, a: (0.04 + rnd() * 0.075), ph: rnd() * Math.PI * 2 });
      }
      const X = new Float64Array(TSAMP), T = new Float64Array(TSAMP);
      for (let k = 0; k < TSAMP; k++) {
        const t = k / (TSAMP - 1);
        let x = x0;
        for (const mo of modes) x += mo.a * Math.sin(mo.f * Math.PI * t + mo.ph) * t; // braid grows upward
        X[k] = x; T[k] = t;
      }
      threads.push({ X, T });
    }
    structureBuilt = true;
  })();

  // canonical checksum of the (immutable) braid geometry
  const checksum = (function () {
    let hHash = 0x811c9dc5 >>> 0;
    for (const th of threads) {
      for (let k = 0; k < TSAMP; k += 10) {
        const q = (Math.round(th.X[k] * 1e5) ^ Math.round(th.T[k] * 1e5)) >>> 0;
        hHash = (Math.imul(hHash ^ q, 0x01000193)) >>> 0;
      }
    }
    return ("0000000" + hHash.toString(16)).slice(-8);
  });
  const canonical = checksum();

  // ---- slice model ---------------------------------------------------------
  // shapeFn returns the slice time t at branch-coord x for a given offset o.
  const SHAPES = {
    flat: (x, o) => o,
    tilt: (x, o) => o + 0.34 * (x - 0.5),
    wavy: (x, o) => o + 0.16 * Math.sin(2 * Math.PI * x),
  };
  const SHAPE_ORDER = ["flat", "tilt", "wavy"];
  const SHAPE_LABEL = { flat: "A · flat", tilt: "B · tilted", wavy: "C · wavy" };
  const slice = { from: "flat", to: "flat", blend: 1, offset: 0.5 };
  const clampT = (t) => Math.max(0.05, Math.min(0.95, t));
  function S(x) {
    const a = SHAPES[slice.from](x, slice.offset);
    const b = SHAPES[slice.to](x, slice.offset);
    return clampT(a + (b - a) * smoothstep(slice.blend));
  }

  // ---- apparatus -----------------------------------------------------------
  const stage = h("div.viz-stage", {
    role: "img",
    "aria-label":
      "A fixed braid of worldline threads cut by a draggable slice into cyan families of universes; moving or reshaping the slice regroups the same threads into different universes without changing the underlying structure.",
  });
  const canvas = document.createElement("canvas");
  stage.append(canvas);
  const ctx = canvas.getContext("2d");
  host.append(stage);

  host.append(h("p.viz-hint", {},
    "Drag up and down to move the slice — the “moment”. Re-slice with A / B / C: the same braid, cut differently, gives different universes."));

  // ---- controls ------------------------------------------------------------
  const badge = makeBadge("SLICING A · 4 UNIVERSES", "branch");
  const shapeBtns = SHAPE_ORDER.map((sh) =>
    h("button", {
      type: "button", "aria-pressed": sh === "flat" ? "true" : "false",
      onclick: () => reslice(sh),
    }, "Slicing " + SHAPE_LABEL[sh].split(" ")[0]));

  const proofSlot = h("div", { style: "margin-top:.7rem" });
  function renderProof(resliced) {
    const { el: diffEl } = diffChars(canonical, checksum(), { label: "characters" });
    const cap = h("p", { style: `font-family:var(--font-ui);font-size:.82rem;color:${K.dim};margin:0 0 .3rem` });
    cap.innerHTML = resliced
      ? "Structure re-checked <em>after</em> re-slicing — its checksum is unchanged:"
      : "Underlying structure checksum (built once, never regenerated):";
    proofSlot.replaceChildren(cap, diffEl);
  }

  const noteEl = h("p", { "aria-live": "polite",
    style: `font-family:var(--font-ui);font-size:.84rem;color:${K.dim};margin:.7rem 0 0;max-width:62ch;min-height:2.4em` });
  function note(html) { noteEl.innerHTML = html; }
  note("The threads never move. Drag the slice, or re-slice, and the same braid sorts into different sets of universes — the worlds are a slicing of one whole.");

  host.append(
    h("div.viz-controls", {},
      h("span", { style: `color:${K.dim}` }, "re-slice:"),
      h("span.ctl-group", {}, ...shapeBtns),
      h("span.ctl-group", {}, badge.el),
    ),
    noteEl,
    proofSlot,
    makeCallout("EVERETT / DEUTSCH",
      "Deutsch suggests that slicing the multiverse into universes is the same kind of act as slicing spacetime into moments — in a deeper theory “a moment is a kind of universe.” A universe, in the end, is a point of view: the branch from inside which we happen to be looking.",
      "branch"),
  );
  renderProof(false);

  function reslice(sh) {
    // settle any in-flight morph first
    if (slice.blend < 1) slice.from = slice.to;
    slice.from = slice.to;
    slice.to = sh;
    slice.blend = 0;
    shapeBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(SHAPE_ORDER[i] === sh)));
    note(`Re-sliced (${SHAPE_LABEL[sh]}). The braid is byte-for-byte the same object — only the cut through it changed. Watch which threads now share a universe.`);
    renderProof(true);
    kick();
    if (!running) draw();
  }

  // ---- grouping: which universe each thread is in at the current slice -----
  const crossX = new Float64Array(NTHREADS);       // thread crossing x at slice
  const groupOf = new Int8Array(NTHREADS);
  function computeGroups() {
    for (let i = 0; i < NTHREADS; i++) crossX[i] = threadCrossing(threads[i]);
    const order = Array.from({ length: NTHREADS }, (_, i) => i).sort((a, b) => crossX[a] - crossX[b]);
    const per = NTHREADS / NUNIV;
    order.forEach((i, rank) => { groupOf[i] = Math.min(NUNIV - 1, Math.floor(rank / per)); });
  }
  function threadCrossing(th) {
    // find where thread's t passes the slice t = S(thread_x)
    let prev = th.T[0] - S(th.X[0]);
    for (let k = 1; k < TSAMP; k++) {
      const cur = th.T[k] - S(th.X[k]);
      if ((prev <= 0 && cur >= 0) || (prev >= 0 && cur <= 0)) {
        const f = prev === cur ? 0 : prev / (prev - cur);
        return th.X[k - 1] + (th.X[k] - th.X[k - 1]) * f;
      }
      prev = cur;
    }
    return th.X[th.T[0] > S(th.X[0]) ? 0 : TSAMP - 1];
  }

  // ---- sizing --------------------------------------------------------------
  let W = 0, H = 0, padL = 44, padR = 22, padT = 22, padB = 30;
  const X = (bx) => padL + bx * (W - padL - padR);
  const Y = (t) => (H - padB) - t * (H - padB - padT);
  function resize() {
    const d = dpr();
    const w = Math.max(280, stage.clientWidth);
    const hgt = Math.round(Math.min(500, Math.max(370, w * 0.64)));
    canvas.width = Math.round(w * d); canvas.height = Math.round(hgt * d);
    canvas.style.width = w + "px"; canvas.style.height = hgt + "px";
    ctx.setTransform(d, 0, 0, d, 0, 0);
    W = w; H = hgt;
    draw();
  }
  let queued = false;
  if ("ResizeObserver" in window) {
    new ResizeObserver(() => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; resize(); }); } }).observe(stage);
  }

  // ---- drag the slice ------------------------------------------------------
  let dragging = false;
  const setFromPointer = (e) => {
    const rect = canvas.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const t = (H - padB - y) / (H - padB - padT);
    slice.offset = Math.max(0.08, Math.min(0.92, t));
    if (!running) draw();
  };
  canvas.addEventListener("pointerdown", (e) => { dragging = true; canvas.setPointerCapture(e.pointerId); setFromPointer(e); });
  canvas.addEventListener("pointermove", (e) => { if (dragging) setFromPointer(e); });
  canvas.addEventListener("pointerup", (e) => { dragging = false; try { canvas.releasePointerCapture(e.pointerId); } catch (_) {} });

  // ---- draw ----------------------------------------------------------------
  let idle = 0;
  function draw() {
    if (!W || !H) return;
    if (slice.blend < 1) slice.blend = Math.min(1, slice.blend + 0.045);
    if (slice.blend >= 1 && slice.from !== slice.to) slice.from = slice.to;
    computeGroups();

    ctx.clearRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W * 0.5, H * 0.42, 10, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    g.addColorStop(0, K.bg1); g.addColorStop(1, K.bg0);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // axes
    ctx.strokeStyle = rgba(K.faint, 0.5); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, padT - 4); ctx.lineTo(padL, H - padB); ctx.lineTo(W - padR, H - padB); ctx.stroke();
    ctx.fillStyle = K.faint; ctx.font = "600 10px var(--font-ui, system-ui)";
    ctx.save(); ctx.translate(14, (padT + H - padB) / 2); ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center"; ctx.fillText("TIME ↑", 0, 0); ctx.restore();
    ctx.textAlign = "center"; ctx.fillText("branch coordinate →", (padL + W - padR) / 2, H - 8);

    idle += 0.03;

    // 1) base pass — the immutable braid, dim (undifferentiated away from slice)
    for (const th of threads) {
      glowStroke(ctx, K.faint, { width: 1.1, glow: 2, alpha: 0.42 }, (c) => {
        c.moveTo(X(th.X[0]), Y(th.T[0]));
        for (let k = 1; k < TSAMP; k++) c.lineTo(X(th.X[k]), Y(th.T[k]));
      });
    }

    // 2) resolve pass — near the slice, threads resolve into their universe colour
    for (let i = 0; i < NTHREADS; i++) {
      const th = threads[i], col = UNIV_HUES[groupOf[i]];
      for (let k = 0; k < TSAMP; k++) {
        const d = Math.abs(th.T[k] - S(th.X[k]));
        const res = smoothstep(1 - d / RESOLVE_W);
        if (res <= 0.02) continue;
        const breath = 0.82 + 0.18 * Math.sin(idle * 1.3 + i);
        glowDot(ctx, X(th.X[k]), Y(th.T[k]), 2.2 + 2.4 * res, col, 0.85 * res * breath);
      }
    }

    // 3) the slice line + crossing markers (the universes read off here)
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = rgba(K.ink, 0.5); ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    for (let s = 0; s <= 60; s++) {
      const bx = s / 60, xx = X(bx), yy = Y(S(bx));
      if (s === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    for (let i = 0; i < NTHREADS; i++) {
      const th = threads[i], col = UNIV_HUES[groupOf[i]];
      const xc = crossX[i], tc = S(xc);
      halo(ctx, X(xc), Y(tc), 6, col, 0.85);
      glowDot(ctx, X(xc), Y(tc), 3.4, col, 1);
    }

    // universe family swatches along the slice
    const per = NTHREADS / NUNIV;
    const sortedX = Array.from(crossX).sort((a, b) => a - b);
    for (let u = 0; u < NUNIV; u++) {
      const lo = sortedX[Math.floor(u * per)], hi = sortedX[Math.min(NTHREADS - 1, Math.floor((u + 1) * per) - 1)];
      const mx = X((lo + hi) / 2);
      ctx.fillStyle = UNIV_HUES[u];
      ctx.font = "600 9px var(--font-ui, system-ui)"; ctx.textAlign = "center";
      const ly = Math.max(padT + 10, Y(slice.offset) - 12);
      ctx.fillText("universe " + (u + 1), mx, ly);
    }

    // drag handle
    const hy = Y(slice.offset);
    glowDot(ctx, W - padR - 6, hy, 5, K.ink, 0.8);

    // badge label
    const nm = SHAPE_LABEL[slice.to].split(" ")[0];
    badge.set(`SLICING ${nm} · ${NUNIV} UNIVERSES`, "branch");
  }

  // ---- idle loop + reslice kick -------------------------------------------
  let running = false, raf = 0;
  function frame() { draw(); if (running) raf = requestAnimationFrame(frame); }
  let kickRaf = 0, kickUntil = 0;
  function kick() {
    if (running) return;
    kickUntil = performance.now() + 900;
    if (!kickRaf) {
      const step = (now) => {
        draw();
        if ((now < kickUntil || slice.blend < 1) && !running) kickRaf = requestAnimationFrame(step);
        else kickRaf = 0;
      };
      kickRaf = requestAnimationFrame(step);
    }
  }

  if (harness && harness.register) {
    harness.register(host, {
      start() { running = true; raf = requestAnimationFrame(frame); },
      stop() { running = false; cancelAnimationFrame(raf); },
    });
  }

  resize();
  if (rm) draw();
  void relax; void branch;
}
