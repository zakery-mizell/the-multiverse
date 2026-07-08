/* bp-recombine.js — §3 "Sometimes the branches rejoin".
 *
 * Two branch worldlines (cyan) spread apart from a split point and are brought
 * back together. Where they meet we COMPUTE the interference live: the two arm
 * amplitudes add as phasors and the re-fused magnitude |A+B| is read out with an
 * honest floor (never exactly zero). A fringe screen shows the interference
 * pattern RETURNING as the branches re-fuse.
 *
 * The "environmental record" toggle is the load-bearing physics. Modelled as the
 * overlap r = ⟨E_A|E_B⟩ of the environment's which-path record states:
 *   - record OFF → r ≈ 1 (coherent): branches re-fuse, |A+B| swings 0…2 with the
 *     relative phase φ, and the fringe returns at full contrast (visibility ≈ 1).
 *   - record ON  → r → a tiny floor (~2×10⁻⁶): the coherent cross-term is
 *     genuinely destroyed, so the branches stay parted (two worlds), |A+B| stops
 *     responding to φ, and the fringe washes flat. Badge: RECORDED — CANNOT
 *     RECOMBINE (violet).  The interference term is multiplied by r in code, so
 *     "on record" provably kills it — it is not scripted away.
 *
 * Splitting is a LOCAL, repeatable affair: click anywhere on the timeline to
 * trigger another split at that place. Everett/Deutsch framing: worlds
 * "condense out of, and dissolve back into" episodes with no separate worlds —
 * until a record is made beyond recall.
 *
 * Signature moves: (1) provable — |A+B| visibly vanishes/returns and the fringe
 * with it; (2) never-exactly-zero readout with honest floor; (3) emergent — the
 * phasor sum and fringe are actually computed each frame; (5) semantic colour
 * (cyan branches, violet interference/record, amber re-fused resultant) + badge
 * + interpretation callout.
 */

import {
  h, rgba, glowStroke, glowDot, halo, fmtSci,
  makeReadout, makeBadge, makeCallout,
  info, branch, entangle, inks,
} from "./kit.js";

const R_COH = 0.999;     // ⟨E_A|E_B⟩ with no record — coherent (never *exactly* 1)
const R_FLOOR = 2e-6;    // ⟨E_A|E_B⟩ with a record — never *exactly* 0
const MAX_SITES = 4;
const DRIFT = 0.55;      // rad/s φ drift when "drift" is on

export default function init(host, harness) {
  const rm = harness ? harness.reducedMotion : false;
  const dpr = () => (harness ? harness.dpr() : Math.min(window.devicePixelRatio || 1, 2));
  const K = inks();

  // ---- DOM apparatus (site.css classes only) --------------------------------
  const stage = h("div.viz-stage", {
    role: "img",
    "aria-label":
      "Two cyan branch worldlines split apart and are brought back together. With no environmental record they re-fuse and an interference pattern returns; with a record they stay separate and the fringe is gone.",
  });
  const canvas = document.createElement("canvas");
  stage.append(canvas);
  const ctx = canvas.getContext("2d");
  host.append(stage);

  const hint = h("p.viz-hint", {},
    "Click the timeline to trigger a split anywhere — it is a local, repeatable event. Toggle the environmental record and watch recombination succeed or fail.");
  host.append(hint);

  // ---- state ---------------------------------------------------------------
  const state = {
    record: false,
    phi: Math.PI * 0.5,
    drift: false,
    time: 0,
    sites: [],        // {xc: fraction 0..1, phase: rad, born: seconds}
  };
  // one central split to begin
  state.sites.push({ xc: 0.5, phase: 0, born: 0 });

  // ---- controls ------------------------------------------------------------
  const bigRead = makeReadout({ label: "|A+B| =", floor: R_FLOOR, minWidth: "8ch", format: fmtAmp });
  const visRead = makeReadout({ label: "fringe visibility =", floor: R_FLOOR, minWidth: "9ch", format: fmtAmp });
  const badge = makeBadge("COHERENT · CAN RECOMBINE", "branch");

  const recordBtn = h("button", {
    type: "button", "aria-pressed": "false",
    onclick: () => { setRecord(!state.record); },
  }, "environmental record: off");

  const driftBtn = h("button", {
    type: "button", "aria-pressed": "false",
    onclick: () => {
      state.drift = !state.drift;
      driftBtn.setAttribute("aria-pressed", String(state.drift));
      driftBtn.textContent = state.drift ? "❚❚ pause φ" : "▶ drift φ";
      kick();
    },
  }, "▶ drift φ");

  const phiSlider = h("input", {
    type: "range", min: "0", max: String((2 * Math.PI).toFixed(4)), step: "0.01",
    value: String(state.phi), "aria-label": "relative phase φ",
    style: "width:140px;vertical-align:middle",
  });
  phiSlider.addEventListener("input", () => {
    state.phi = parseFloat(phiSlider.value);
    state.drift = false;
    driftBtn.setAttribute("aria-pressed", "false");
    driftBtn.textContent = "▶ drift φ";
    if (!running) draw();
  });

  const resetBtn = h("button", {
    type: "button",
    onclick: () => {
      state.sites = [{ xc: 0.5, phase: 0, born: state.time }];
      note("Back to one split. Click the timeline to add more — each is its own local event.");
      if (!running) draw();
    },
  }, "reset splits");

  const noteEl = h("p", {
    "aria-live": "polite",
    style: `font-family:var(--font-ui);font-size:.84rem;color:${K.dim};margin:.7rem 0 0;max-width:60ch;min-height:2.4em`,
  });
  function note(html) { noteEl.innerHTML = html; }
  note("No record yet — the two branches re-fuse and interfere. Sweep φ or drift it and watch |A+B| swing from full reinforcement down to (nearly) zero, then back.");

  const controls = h("div.viz-controls", {},
    h("span.ctl-group", {}, recordBtn),
    h("span.ctl-group", {}, driftBtn),
    h("label", { style: `color:${K.dim}` }, "phase φ", phiSlider),
    h("span.ctl-group", {}, resetBtn),
    h("span.ctl-group", {}, badge.el),
  );
  const readsRow = h("div", {
    style: "display:flex;flex-wrap:wrap;gap:1.2rem;align-items:center;margin-top:.6rem;font-size:1rem",
  }, bigRead.el, visRead.el);

  host.append(controls, readsRow, noteEl);
  host.append(makeCallout("EVERETT / DEUTSCH",
    "Deutsch describes a quantum algorithm's parallel worlds as things that “condense out of, and dissolve back into, episodes of quantum motion in which there are no separate worlds at all.” A branch becomes a world of its own only once its outcome is recorded beyond recall — not before.",
    "entangle"));

  function setRecord(on) {
    state.record = on;
    recordBtn.setAttribute("aria-pressed", String(on));
    recordBtn.textContent = on ? "environmental record: ON" : "environmental record: off";
    if (on) {
      badge.set("RECORDED — CANNOT RECOMBINE", "entangle");
      note("A record now exists in the environment (⟨E_A|E_B⟩ → floor). The coherent cross-term is destroyed: the branches stay parted as separate worlds, |A+B| no longer answers to φ, and the fringe is gone.");
    } else {
      badge.set("COHERENT · CAN RECOMBINE", "branch");
      note("No record — the branches re-fuse and interfere. |A+B| swings with φ and the fringe returns at full contrast.");
    }
    if (!running) draw();
  }

  // ---- live physics (computed every read) ----------------------------------
  const r = () => (state.record ? R_FLOOR : R_COH);
  // Re-fused amplitude of two unit-amplitude arms with coherence r and phase φ:
  //   |A+B| = |1 + r·e^{iφ}| = √(1 + r² + 2r·cosφ)   ∈ [1-r, 1+r]
  function ampAt(phi) {
    const rr = r();
    return Math.sqrt(1 + rr * rr + 2 * rr * Math.cos(phi));
  }
  const visibility = () => r(); // fringe contrast = |⟨E_A|E_B⟩|

  // ---- sizing --------------------------------------------------------------
  let W = 0, H = 0, L = null;
  function layout() {
    const sceneH = Math.round(H * 0.54);
    const pad = 14;
    const instrY = sceneH + 10;
    const instrH = H - instrY - pad;
    const phasorW = Math.min(W * 0.44, 230);
    L = {
      sceneY0: 10, sceneY1: sceneH,
      baseY: Math.round(sceneH * 0.52),
      axisX0: pad + 6, axisX1: W - pad - 6,
      instrY, instrH,
      phasor: { cx: pad + Math.min(phasorW, instrH * 1.1) * 0.5 + 6, cy: instrY + instrH * 0.5, R: Math.min(instrH * 0.42, phasorW * 0.42) },
      fringe: { x: pad + phasorW + 16, y: instrY + 6, w: W - (pad + phasorW + 16) - pad, h: instrH - 12 },
    };
  }

  function resize() {
    const d = dpr();
    const w = Math.max(280, stage.clientWidth);
    const hgt = Math.round(Math.min(500, Math.max(370, w * 0.66)));
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(hgt * d);
    canvas.style.width = w + "px";
    canvas.style.height = hgt + "px";
    ctx.setTransform(d, 0, 0, d, 0, 0);
    W = w; H = hgt;
    layout();
    draw();
  }
  let queued = false;
  if ("ResizeObserver" in window) {
    new ResizeObserver(() => {
      if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; resize(); }); }
    }).observe(stage);
  }

  // ---- pointer: click timeline to add a local split ------------------------
  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left, py = e.clientY - rect.top;
    if (py > L.sceneY1) return;               // clicks in the instrument area do nothing
    if (state.sites.length >= MAX_SITES) {
      note("That's four local splits at once — enough to see the point. Reset to start over.");
      if (!running) draw();
      return;
    }
    const frac = clamp((px - L.axisX0) / (L.axisX1 - L.axisX0), 0.12, 0.88);
    // avoid stacking splits right on top of each other
    if (state.sites.some((s) => Math.abs(s.xc - frac) < 0.14)) return;
    state.sites.push({ xc: frac, phase: Math.random() * Math.PI * 2, born: state.time });
    note(`Split triggered locally, at a place and time of your choosing (${state.sites.length} now running). Each carries its own phase — there is no single universal clock.`);
    if (!running) draw();
  });

  // ---- drawing -------------------------------------------------------------
  function drawBg() {
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W * 0.5, H * 0.42, 10, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
    g.addColorStop(0, K.bg1);
    g.addColorStop(1, K.bg0);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function siteX(s) { return L.axisX0 + s.xc * (L.axisX1 - L.axisX0); }
  function siteHalf() { return Math.min(96, (L.axisX1 - L.axisX0) * 0.15); }
  const bowAmp = () => Math.min(56, (L.sceneY1 - L.sceneY0) * 0.30);

  function drawScene() {
    const yb = L.sceneY0 + L.baseY;
    // faint incoming/outgoing single worldline
    glowStroke(ctx, K.faint, { width: 1.4, glow: 3, alpha: 0.5 }, (c) => {
      c.moveTo(L.axisX0, yb); c.lineTo(L.axisX1, yb);
    });
    // "time →" axis label
    ctx.fillStyle = K.faint;
    ctx.font = "600 10px var(--font-ui, system-ui)";
    ctx.textAlign = "left";
    ctx.fillText("TIME →", L.axisX0, L.sceneY1 - 4);
    ctx.textAlign = "center";
    ctx.fillText("one worldline", L.axisX0 + 40, yb - 8);

    for (const s of state.sites) drawSite(s, yb);
  }

  function drawSite(s, yb) {
    const cx = siteX(s), hw = siteHalf(), amp = bowAmp();
    const x0 = cx - hw, x1 = cx + hw;
    const phi = state.phi + s.phase;
    const rr = r();
    const mag = Math.sqrt(1 + rr * rr + 2 * rr * Math.cos(phi)); // 0..2

    // the two branch arms bowing apart (cyan)
    const armUp = (u) => [x0 + (x1 - x0) * u, yb - amp * Math.sin(Math.PI * u)];
    const armDn = (u) => [x0 + (x1 - x0) * u, yb + amp * Math.sin(Math.PI * u)];

    if (state.record) {
      // RECORD ON: arms split, bow to max separation, then continue apart as two
      // separate worlds to the right (they never re-fuse).
      const drawArm = (sign) => (c) => {
        c.moveTo(x0, yb);
        for (let i = 0; i <= 24; i++) {
          const u = i / 24;
          const x = x0 + (cx - x0) * u;
          const y = yb + sign * amp * Math.sin((Math.PI / 2) * u);
          c.lineTo(x, y);
        }
        c.lineTo(L.axisX1, yb + sign * amp); // run out parallel — a separate world
      };
      glowStroke(ctx, branch(), { width: 2.2, glow: 6, alpha: 0.9 }, drawArm(-1));
      glowStroke(ctx, branch(), { width: 2.2, glow: 6, alpha: 0.9 }, drawArm(1));
      // the environmental record itself — an amber chip (a record is information)
      const ry = yb;
      halo(ctx, cx, ry, 12, info(), 0.9);
      glowDot(ctx, cx, ry, 7, info(), 0.95);
      ctx.fillStyle = K.ink;
      ctx.font = "600 9px var(--font-ui, system-ui)";
      ctx.fillText("record", cx, ry + 22);
    } else {
      // RECORD OFF: full lens — arms bow out and re-fuse at x1, interfering.
      glowStroke(ctx, branch(), { width: 2.2, glow: 6, alpha: 0.92 }, (c) => {
        let p = armUp(0); c.moveTo(p[0], p[1]);
        for (let i = 1; i <= 40; i++) { p = armUp(i / 40); c.lineTo(p[0], p[1]); }
      });
      glowStroke(ctx, branch(), { width: 2.2, glow: 6, alpha: 0.92 }, (c) => {
        let p = armDn(0); c.moveTo(p[0], p[1]);
        for (let i = 1; i <= 40; i++) { p = armDn(i / 40); c.lineTo(p[0], p[1]); }
      });
      // interference node at the recombination point — brightness ∝ |A+B|
      const nodeR = 6 + 10 * (mag / 2);
      halo(ctx, x1, yb, nodeR + 6, info(), 0.5 + 0.5 * (mag / 2));
      glowDot(ctx, x1, yb, nodeR, info(), 0.4 + 0.55 * (mag / 2));
      // a little fringe echo emerging from the node when it re-fuses
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let k = 1; k <= 3; k++) {
        const yy = yb + (k - 2) * 7;
        const b = 0.5 * (1 + rr * Math.cos(phi + k * 0.9)) / (1 + rr);
        ctx.strokeStyle = rgba(info(), 0.10 + 0.35 * b);
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x1 + 4, yy); ctx.lineTo(x1 + 22, yy); ctx.stroke();
      }
      ctx.restore();
    }

    // split point marker
    glowDot(ctx, x0, yb, 4, branch(), 0.9);
    // moving amplitude packets along the arms (life = animation liveliness)
    const t = state.time * 0.28 + s.phase;
    for (let k = 0; k < 2; k++) {
      const u = ((t + k * 0.5) % 1);
      const [ux, uy] = armUp(u), [dx, dy] = armDn(u);
      if (!state.record || u < 0.5) {
        glowDot(ctx, ux, uy, 3, branch(), 0.9);
        glowDot(ctx, dx, dy, 3, branch(), 0.9);
      }
    }

    // per-site label
    ctx.fillStyle = K.faint;
    ctx.font = "500 9px var(--font-ui, system-ui)";
    ctx.textAlign = "center";
    ctx.fillText(state.record ? "recorded" : "re-fuses", cx, L.sceneY1 - 4);
  }

  function drawPhasor() {
    const P = L.phasor, phi = state.phi, rr = r(), sc = P.R / 2;
    // axes + unit circle
    ctx.strokeStyle = rgba(K.faint, 0.5);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(P.cx, P.cy, P.R, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(P.cx - P.R - 8, P.cy); ctx.lineTo(P.cx + P.R + 8, P.cy);
    ctx.moveTo(P.cx, P.cy - P.R - 8); ctx.lineTo(P.cx, P.cy + P.R + 8); ctx.stroke();

    const ax = P.cx + 1 * sc, ay = P.cy;                      // arm A (unit, real)
    const bx = ax + rr * sc * Math.cos(-phi), by = ay + rr * sc * Math.sin(-phi); // arm B
    arrow(P.cx, P.cy, ax, ay, branch(), 3);
    arrow(ax, ay, bx, by, "#a5e8ff", 2.4);
    arrow(P.cx, P.cy, bx, by, info(), 3);                     // resultant = record of outcome

    ctx.fillStyle = K.faint;
    ctx.font = "600 9px var(--font-ui, system-ui)";
    ctx.textAlign = "center";
    ctx.fillText("A + B → resultant", P.cx, P.cy + P.R + 20);
    ctx.fillText("(complex plane)", P.cx, P.cy - P.R - 14);
  }

  function drawFringe() {
    const F = L.fringe, rr = r(), phi = state.phi;
    // border
    ctx.strokeStyle = rgba(K.faint, 0.4);
    ctx.lineWidth = 1;
    ctx.strokeRect(F.x + 0.5, F.y + 0.5, F.w - 1, F.h - 1);
    // Two equal arms of unit intensity, coherence r:
    //   I(y) = |A|² + |B|² + 2r|A||B|·cos(φ + k·y) = 2 + 2r·cos(…)  ∈ [2-2r, 2+2r]
    // Normalise by the fully-coherent maximum (4) so the RECORDED case (r→0)
    // sits at a flat mid-grey 0.5 with no bands, while the coherent case shows
    // full-contrast fringes from dark to bright.
    const bands = Math.max(24, Math.floor(F.h));
    const kwave = (Math.PI * 5) / F.h;
    ctx.save();
    for (let i = 0; i < bands; i++) {
      const yy = F.y + (i / bands) * F.h;
      const yc = (i + 0.5) / bands * F.h;
      const I = (2 + 2 * rr * Math.cos(phi + kwave * (yc - F.h / 2))) / 4; // 0..1
      const bri = Math.max(0.02, I);
      ctx.fillStyle = rgba(branch(), 0.06 + 0.72 * bri);
      ctx.fillRect(F.x + 1, yy, F.w - 2, F.h / bands + 1);
    }
    ctx.restore();
    ctx.fillStyle = K.faint;
    ctx.font = "600 9px var(--font-ui, system-ui)";
    ctx.textAlign = "left";
    ctx.fillText(state.record ? "fringe washed flat" : "interference fringe", F.x, F.y - 5);
  }

  function draw() {
    if (!W || !H || !L) return;
    drawBg();
    drawScene();
    drawPhasor();
    drawFringe();
    // live readouts
    bigRead.set(ampAt(state.phi));
    visRead.set(visibility());
    phiSlider.value = String(state.phi);
  }

  // ---- animation loop ------------------------------------------------------
  let running = false, raf = 0, last = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    state.time += dt;
    if (state.drift) state.phi = (state.phi + dt * DRIFT) % (2 * Math.PI);
    draw();
    if (running) raf = requestAnimationFrame(frame);
  }
  // brief burst so a change eases even while paused / reduced-motion
  let kickRaf = 0, kickUntil = 0;
  function kick() {
    if (running) return;
    kickUntil = performance.now() + 700;
    if (!kickRaf) {
      const step = (now) => {
        state.time += 1 / 60;
        if (state.drift) state.phi = (state.phi + (1 / 60) * DRIFT) % (2 * Math.PI);
        draw();
        if (now < kickUntil && !running) kickRaf = requestAnimationFrame(step);
        else kickRaf = 0;
      };
      kickRaf = requestAnimationFrame(step);
    }
  }

  if (harness && harness.register) {
    harness.register(host, {
      start() { running = true; last = performance.now(); raf = requestAnimationFrame(frame); },
      stop() { running = false; cancelAnimationFrame(raf); },
    });
  }

  // ---- helpers -------------------------------------------------------------
  function arrow(x1, y1, x2, y2, color, w) {
    glowStroke(ctx, color, { width: w, glow: 5, alpha: 0.92 }, (c) => { c.moveTo(x1, y1); c.lineTo(x2, y2); });
    const ang = Math.atan2(y2 - y1, x2 - x1), hh = 7;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = rgba(color, 0.95);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - hh * Math.cos(ang - 0.4), y2 - hh * Math.sin(ang - 0.4));
    ctx.lineTo(x2 - hh * Math.cos(ang + 0.4), y2 - hh * Math.sin(ang + 0.4));
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // ---- boot ----------------------------------------------------------------
  resize();
  if (rm) draw(); // meaningful still frame under reduced motion
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function fmtAmp(v) { return v >= 0.01 ? v.toFixed(3) : fmtSci(v, 2); }
