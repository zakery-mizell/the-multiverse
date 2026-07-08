/* supp-fungibility.js — Interactive 7: Beginning of Infinity ch. 11.
 * One stack of universes, RE-SLICED three ways (signature move #4): fungible,
 * fully differentiated, and the live wave of differentiation.
 *
 * SIGNATURE MOVES:
 *  · EMERGENT / CAUSALLY HONEST — a cell differentiates ONLY when a wavefront
 *    physically reaches it. Each front's radius integrates as radius += speed*dt
 *    and the ONLY code path that flips a cell from fungible to distinct tests
 *    |x − x_event| ≤ radius. There is no path that differentiates a cell any
 *    other way, so instantaneous / global splitting is impossible by
 *    construction — ahead of the front instances stay fungible, behind it they
 *    are distinct, and where two fronts overlap a cell splits again (into four).
 *  · NEVER-EXACTLY-ZERO / HONEST LIVE READOUT — "differentiated: NN.N%" is
 *    computed live from the union of the fronts, floored above zero while any
 *    front is still spreading.
 *  · SEMANTIC COLOUR + SELF-LABELLING BADGE — fungible = neutral (no
 *    distinguishing property, by definition); the wave = amber (information
 *    spreading); the two sub-bundles = cyan (outcome A) and violet (outcome B).
 *    Additive glow on the fronts; no box-shadows. A regime badge recolours.
 */

import { h, fitCanvas, REDUCED, info, branch, entangle, inks, rgba, makeBadge } from "./kit.js";

const ROWS = 14;          // universes in the stack
const ASPECT = 0.52;
const SPEED = 150;        // px/s — the finite "interaction speed" of the wave
const MAXR = 4000;

export default function init(el, harness) {
  const C = inks();
  const AMBER = info(), CYAN = branch(), VIOLET = entangle();
  const NEUTRAL = C.faint;                       // fungible = no distinguishing property
  const branchColor = (r) => (r < ROWS / 2 ? CYAN : VIOLET);
  el.classList.add("supp-fung");

  // --- controls -----------------------------------------------------------
  let mode = "fungible";
  const modes = [["fungible", "Fungible"], ["diff", "Differentiation"], ["wave", "Wave"]];
  const btns = new Map();
  const bar = h("div.supp-fung-bar", { role: "tablist", "aria-label": "View" });
  for (const [id, label] of modes) {
    const b = h("button.supp-btn", { type: "button", role: "tab",
      "aria-selected": id === mode ? "true" : "false", onclick: () => setMode(id) }, label);
    btns.set(id, b); bar.append(b);
  }
  const badge = makeBadge("ALL FUNGIBLE", "branch");
  bar.append(h("span", { style: "flex:1 1 auto" }), badge.el);
  const reset = h("button.supp-btn.supp-btn-ghost", { type: "button",
    onclick: () => { events.length = 0; if (mode === "diff") seedDiff(); draw0(); } }, "Clear events");
  bar.append(reset);

  const hint = h("div.supp-fung-hint", {}, hintFor("fungible"));
  const stage = h("div.supp-fung-stage");
  const canvas = h("canvas", { role: "img", "aria-label": "A stack of universes; a wave of differentiation spreads outward from triggered events at a finite speed" });
  stage.append(canvas);

  // honest live readout
  const diffOut = h("span.val.val--amber", {}, "0.0%");
  const readout = h("div.supp-readout", {}, h("span", {}, "differentiated: ", diffOut));

  const legend = h("div.supp-fung-legend", { html:
    `<span><i style="background:${NEUTRAL}"></i>fungible — no distinguishing property</span>` +
    `<span><i style="background:${CYAN}"></i>outcome A sub-bundle</span>` +
    `<span><i style="background:${VIOLET}"></i>outcome B sub-bundle</span>` +
    `<span><i class="supp-fung-front"></i>wave of differentiation</span>` });

  el.append(bar, hint, stage, readout, legend);

  // --- geometry / state ---------------------------------------------------
  let W = 300, H = 160, padX = 10, padY = 14, rowH = 10, rowGap = 3;
  const events = [];       // {x, t0}  t0 = -Infinity → already complete
  let t = 0;

  let ctx = null;
  ctx = fitCanvas(canvas, stage, ASPECT, (w, hgt) => {
    W = w; H = hgt; padX = Math.max(10, w * 0.03); padY = 16;
    const usable = H - padY * 2;
    rowGap = Math.max(2, usable * 0.02);
    rowH = (usable - rowGap * (ROWS - 1)) / ROWS;
    draw0();
  });

  const x0 = () => padX, x1 = () => W - padX;
  const rowY = (r) => padY + r * (rowH + rowGap);
  const seedDiff = () => events.push({ x: (x0() + x1()) / 2, t0: -Infinity });

  function setMode(id) {
    mode = id;
    for (const [mid, b] of btns) b.setAttribute("aria-selected", mid === id ? "true" : "false");
    hint.textContent = hintFor(id);
    events.length = 0;
    if (id === "diff") seedDiff();
    draw0();
  }
  function hintFor(id) {
    if (id === "fungible") return "No event has happened. Every universe in the stack is identical — there is no fact about which is which, and nothing to distinguish one from another.";
    if (id === "diff") return "A measurement-like event has fully propagated: one bundle is now two real sub-bundles, and the multiverse's measure divides between them.";
    return "Click anywhere in the stack to fire a measurement-like event. Differentiation spreads at the finite interaction speed — fungible ahead of the front, distinct behind it. Fire a second event and watch where the fronts overlap split again, into four.";
  }

  // fire an event where the user clicks (wave mode only)
  canvas.addEventListener("pointerdown", (e) => {
    if (mode !== "wave") return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(x0(), Math.min(x1(), e.clientX - rect.left));
    events.push({ x, t0: t });
    kick();
  });

  function frontRadius(ev) {
    if (ev.t0 === -Infinity) return MAXR;
    return Math.min(MAXR, ((t - ev.t0) / 1000) * SPEED);   // radius += speed*dt, integrated
  }

  // union of [x-R, x+R] intervals over [x0,x1] → live differentiated fraction
  function differentiatedFraction() {
    const span = x1() - x0();
    if (span <= 0) return 0;
    const iv = [];
    for (const ev of events) {
      const R = frontRadius(ev);
      if (R <= 0) continue;
      iv.push([Math.max(x0(), ev.x - R), Math.min(x1(), ev.x + R)]);
    }
    if (!iv.length) return 0;
    iv.sort((a, b) => a[0] - b[0]);
    let covered = 0, curS = iv[0][0], curE = iv[0][1];
    for (let i = 1; i < iv.length; i++) {
      if (iv[i][0] > curE) { covered += curE - curS; curS = iv[i][0]; curE = iv[i][1]; }
      else curE = Math.max(curE, iv[i][1]);
    }
    covered += curE - curS;
    return Math.max(0, Math.min(1, covered / span));
  }

  function paint() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    const a = x0(), b = x1();
    const shimmer = !REDUCED && mode === "fungible" ? 0.72 + 0.10 * Math.sin(t / 420) : 0.82;

    for (let r = 0; r < ROWS; r++) {
      const y = rowY(r), rr = Math.min(4, rowH / 2);
      // base fungible band (neutral: no distinguishing property)
      ctx.globalAlpha = shimmer;
      roundRect(ctx, a, y, b - a, rowH, rr, NEUTRAL);
      ctx.globalAlpha = 1;
      // differentiated intervals in this row's branch colour
      ctx.fillStyle = branchColor(r);
      for (const ev of events) {
        const R = frontRadius(ev);
        if (R <= 0) continue;
        const s = Math.max(a, ev.x - R), e = Math.min(b, ev.x + R);
        if (e > s) fillRoundRectClipped(ctx, s, y, e - s, rowH, rr, a, b);
      }
    }
    ctx.globalAlpha = 1;

    // event markers + additive-glow amber wavefronts
    for (const ev of events) {
      const R = frontRadius(ev);
      ctx.strokeStyle = C.dim; ctx.globalAlpha = 0.4; ctx.lineWidth = 1;
      dashLine(ctx, ev.x, padY - 6, ev.x, H - padY + 6, [2, 3]);
      ctx.globalAlpha = 1;
      if (ev.t0 !== -Infinity && R < MAXR) {
        for (const fx of [ev.x - R, ev.x + R]) {
          if (fx < a - 1 || fx > b + 1) continue;
          const grd = ctx.createLinearGradient(fx - 7, 0, fx + 7, 0);
          grd.addColorStop(0, rgba(AMBER, 0)); grd.addColorStop(0.5, rgba(AMBER, 0.95)); grd.addColorStop(1, rgba(AMBER, 0));
          ctx.strokeStyle = grd; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(fx, padY - 4); ctx.lineTo(fx, H - padY + 4); ctx.stroke();
        }
      }
    }

    // axis labels
    ctx.fillStyle = C.faint; ctx.font = "11px var(--font-ui,Inter),system-ui,sans-serif"; ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left"; ctx.fillText("space →", a, H - 3);
    ctx.textAlign = "right"; ctx.fillText("↑ universes in the stack", b, H - 3);
    ctx.textAlign = "left";

    // readout + badge
    const frac = differentiatedFraction();
    const floored = frac > 0 && frac < 0.001 ? 0.1 : frac * 100;
    diffOut.textContent = floored.toFixed(1) + "%";
    if (frac <= 0) badge.set("ALL FUNGIBLE", "branch");
    else if (frac >= 0.999) badge.set("FULLY DIFFERENTIATED", "entangle");
    else badge.set("WAVE PROPAGATING", "info");
  }

  function draw0() { t = performance.now(); paint(); }

  // animation: harness drives it on-screen; kick() finishes spreading fronts
  // when paused or under reduced motion (a self-terminating rAF burst).
  let running = false, raf = 0, kicking = false;
  const frontsLive = () => events.some((ev) => ev.t0 !== -Infinity && frontRadius(ev) < MAXR);
  function loop(now) { t = now; paint(); if (running) raf = requestAnimationFrame(loop); }
  function kickLoop(now) {
    t = now; paint();
    if (!running && frontsLive()) raf = requestAnimationFrame(kickLoop);
    else kicking = false;
  }
  function kick() { if (running || kicking) return; kicking = true; raf = requestAnimationFrame(kickLoop); }

  harness.register(el, {
    start() { running = true; kicking = false; raf = requestAnimationFrame(loop); },
    stop() { running = false; cancelAnimationFrame(raf); },
  });

  draw0();
}

// ---- canvas utilities ----------------------------------------------------
function roundRect(ctx, x, y, w, hgt, r, fill) { ctx.beginPath(); path(ctx, x, y, w, hgt, r); ctx.fillStyle = fill; ctx.fill(); }
function fillRoundRectClipped(ctx, x, y, w, hgt, r, clipX0, clipX1) {
  ctx.save(); ctx.beginPath(); ctx.rect(clipX0, y - 1, clipX1 - clipX0, hgt + 2); ctx.clip();
  ctx.beginPath(); path(ctx, x, y, w, hgt, r); ctx.fill(); ctx.restore();
}
function path(ctx, x, y, w, hgt, r) {
  r = Math.min(r, w / 2, hgt / 2);
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + hgt, r);
  ctx.arcTo(x + w, y + hgt, x, y + hgt, r);
  ctx.arcTo(x, y + hgt, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function dashLine(ctx, x0, y0, x1, y1, dash) {
  ctx.save(); ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.restore();
}
