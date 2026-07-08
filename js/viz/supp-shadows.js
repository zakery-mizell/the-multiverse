/* supp-shadows.js — Interactive 6: the Fabric of Reality ch. 2 argument,
 * rebuilt to the reference "shadows" chapter's live rejection-sampling standard.
 *
 * SIGNATURE MOVES embodied here:
 *  · EMERGENT, NOT PREBAKED — each photon's landing point is rejection-sampled
 *    from the REAL far-field intensity of the current geometry:
 *        I(u) = env(u) · ( sin(N·β) / sin(β) )² ,   β = β_max · u
 *    Nothing on the screen is painted from a canned curve; the fringes build up
 *    one honest photon at a time on an offscreen strip-canvas accumulator.
 *  · PROVABLE, NOT ASSERTED — a marked point × sits at β = 3π/4. With TWO slits
 *    I(×) is bright (photons arrive steadily); open two MORE slits and 3π/4 is
 *    an exact zero of the 4-slit grating factor, so × goes verifiably dark —
 *    the live "arrivals at ×" counter stalls while the rest of the screen keeps
 *    filling. Opening passages removed light from a place it could reach.
 *  · NEVER-EXACTLY-ZERO READOUT — the measured relative intensity at × is shown
 *    with an honest floor: darkness is a limit the number approaches, never a 0.
 *  · SEMANTIC COLOUR — amber = tangible photons (what we detect), violet =
 *    shadow photons (the unseen counterparts through the other slits), additive
 *    glow throughout, no box-shadows.
 */

import { h, REDUCED, info, entangle, inks, rgba, glowDot, fmtSci } from "./kit.js";

const BETA_MAX = 3 * Math.PI;       // β at the screen edge (u = ±1)
const BETA_X = 3 * Math.PI / 4;     // marked point × : bright for N=2, exact zero for N=4
const SLIT_A = 0.9;                 // single-slit envelope width (gentle fringe fade)
const SIN_MAX = 0.42;               // sin θ at the screen edge
const TABLE_N = 512;
const BIN_N = 150;
const DOT_CAP = 16000;
const X_WINDOW = 0.02;              // half-width in u of the "hits at ×" window

export default function init(el, harness) {
  const C = inks();
  const AMBER = info(), VIOLET = entangle();

  // ---------------- staged argument ----------------
  const STAGES = [
    { title: "1 · A pattern, one photon at a time", slits: 2, ghosts: false, curve: false,
      kind: "", note: ["Two slits are open and photons pass ", "one at a time", " — each arrives at a single point, yet fringes of light and dark build up. The pattern is not photons jostling each other: each photon is interfered with individually. The marked point × receives photons steadily."] },
    { title: "2 · Open two MORE slits — × goes dark", slits: 4, ghosts: false, curve: false,
      kind: "note--ent", note: ["Two extra slits are now open — extra routes to the screen. Yet photons ", "stop arriving at ×", ". Opening additional passages prevented light from reaching a place it could reach before. Something that comes through the new slits deflects each single photon away from ×. Watch the counter at × stall while the rest of the screen keeps filling."] },
    { title: "3 · The obstructor is invisible: shadow photons", slits: 4, ghosts: true, curve: false,
      kind: "note--ent", note: ["Interrogate that something. It passes through slits, is stopped by barriers, obeys the interference geometry — it behaves ", "exactly like a photon", ". But no detector at the slits registers it; it deposits no energy. Each tangible photon (amber) is shadowed by unseen counterparts (violet) through the other slits, steering where it can land."] },
    { title: "4 · What the shadows are: the multiverse", slits: 4, ghosts: true, curve: true,
      kind: "note--ent", note: ["Shadow photons vastly outnumber tangible ones, and the same argument runs for electrons, atoms — every particle. Reality contains parallel layers of shadow particles, each structured like a universe, mutually detectable only through interference. The dark fringes are ", "direct observational evidence for the multiverse", ": the imprint, in our universe, of photons in others."] },
  ];
  let stage = 0;

  // ---------------- controls ----------------
  const prev = h("button.supp-btn", { type: "button", onclick: () => setStage(stage - 1) }, "← Back");
  const next = h("button.supp-btn", { type: "button", onclick: () => setStage(stage + 1) }, "Next step →");
  const fireBtn = h("button.supp-btn", { type: "button", "aria-pressed": "true", onclick: toggleFire }, "❚❚ pause photons");
  const clearBtn = h("button.supp-btn", { type: "button", onclick: () => { resetAccumulation(); prefillIfReduced(); draw(); } }, "Clear screen");
  const stageLabel = h("span.supp-label", { "aria-live": "polite", style: "flex-basis:100%" });
  const controls = h("div.supp-controls", {}, prev, next, h("span.grow"), fireBtn, clearBtn, stageLabel);

  const canvas = h("canvas.supp-canvas", { role: "img",
    "aria-label": "Single-photon interference: lamp, a barrier with slits, and dots accumulating into fringes on a screen; a marked point X goes dark when two extra slits open" });

  // live readouts (tabular-nums, honest floor at ×)
  const nOut = h("span.val.val--amber", { "data-role": "n" }, "0");
  const nxOut = h("span.val", { "data-role": "nx" }, "0");
  const ixOut = h("span.val.val--violet", { "data-role": "ix" }, "—");
  const counter = h("div.supp-readout", {},
    h("span", {}, "photons detected: ", nOut),
    h("span", {}, "arrivals at ×: ", nxOut),
    h("span", {}, "relative intensity at ×: ", ixOut));

  const note = h("div.supp-step-note", { "aria-live": "polite" });
  const legend = h("div.legend", {},
    h("span.chip.chip--accessible", {}, "tangible photon (detected)"),
    h("span.chip.chip--entangle", {}, "shadow photon (undetectable)"));

  el.append(controls, canvas, counter, note, legend);

  // ---------------- geometry ----------------
  let W = 640, H = 360, L = null;
  function layout() {
    const cy = H * 0.5, halfH = H * 0.42;
    const stripW = Math.max(24, Math.min(44, W * 0.05));
    const screenX = W * 0.62;
    L = { cy, halfH, stripW, screenX, lampX: W * 0.055, barrierX: W * 0.40,
      histX: screenX + stripW + 10, histW: Math.max(40, W - (screenX + stripW + 10) - 14) };
  }

  // offscreen strip-canvas accumulator (cheap history)
  const strip = document.createElement("canvas");
  const sctx = strip.getContext("2d");
  const ctx = canvas.getContext("2d");
  let dpr = 1;

  // Manual sizing (called only at the end, once every helper/state exists —
  // avoids the synchronous-callback temporal-dead-zone trap). Width-driven
  // aspect with min/max clamps; always ends in a render.
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(320, Math.round(canvas.clientWidth || el.clientWidth || 640));
    H = Math.round(Math.min(520, Math.max(340, W * 0.56)));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    layout();
    strip.width = Math.round(L.stripW * dpr);
    strip.height = Math.round(H * dpr);
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redrawStrip();
    draw();
  }

  // ---------------- physics ----------------
  const table = new Float64Array(TABLE_N);
  let tableMax = 1;
  const uToBeta = (u) => BETA_MAX * u;

  function intensity(u, nSlits) {
    const s = u * SIN_MAX;
    const b = uToBeta(u);
    const bb = Math.PI * SLIT_A * s;
    const env = bb === 0 ? 1 : (Math.sin(bb) / bb) ** 2;   // single-slit envelope
    const sb = Math.sin(b);
    const grating = Math.abs(sb) < 1e-9 ? nSlits * nSlits : (Math.sin(nSlits * b) / sb) ** 2;
    return env * grating;
  }

  function rebuildIntensity() {
    tableMax = 0;
    const nS = STAGES[stage].slits;
    for (let i = 0; i < TABLE_N; i++) {
      const u = -1 + (2 * i) / (TABLE_N - 1);
      table[i] = intensity(u, nS);
      if (table[i] > tableMax) tableMax = table[i];
    }
  }

  // rejection sampling from the REAL intensity — nothing prebaked
  function sampleU() {
    for (let k = 0; k < 200; k++) {
      const u = Math.random() * 2 - 1;
      const i = Math.round(((u + 1) / 2) * (TABLE_N - 1));
      if (Math.random() * tableMax < table[i]) return u;
    }
    return Math.random() * 2 - 1;
  }

  // ---------------- accumulation state ----------------
  const bins = new Uint32Array(BIN_N);
  const dots = [];        // {u, jx} kept for redraws on resize
  let total = 0, hitsAtX = 0;
  let flights = [];
  let firing = true, emitAcc = 0;
  const RATE = 42;        // photons / second

  const uToY = (u) => L.cy - u * L.halfH;
  const yX = () => uToY(BETA_X / BETA_MAX);

  function paintDot(u, jx) {
    const y = uToY(u);
    sctx.fillStyle = AMBER;
    sctx.globalAlpha = 0.8;
    sctx.beginPath();
    sctx.arc(2 + jx * (L.stripW - 4), y, 1.1, 0, Math.PI * 2);
    sctx.fill();
    sctx.globalAlpha = 1;
  }
  function redrawStrip() { sctx.clearRect(0, 0, L.stripW, H); for (const d of dots) paintDot(d.u, d.jx); }

  function land(u) {
    total++;
    const bi = Math.min(BIN_N - 1, Math.max(0, Math.floor(((u + 1) / 2) * BIN_N)));
    bins[bi]++;
    if (Math.abs(u - BETA_X / BETA_MAX) <= X_WINDOW) hitsAtX++;
    if (dots.length < DOT_CAP) { const jx = Math.random(); dots.push({ u, jx }); paintDot(u, jx); }
  }

  function slitOffsets(nSlits) {
    const off = Math.min(L.halfH * 0.30, 34);
    return nSlits === 2 ? [-off, off] : [-3 * off, -off, off, 3 * off];
  }

  function emit(n, instant) {
    const offs = slitOffsets(STAGES[stage].slits);
    for (let i = 0; i < n; i++) {
      const u = sampleU();
      if (instant) { land(u); continue; }
      const slit = Math.floor(Math.random() * offs.length);
      flights.push({ t: 0, dur: 0.7, slit, u, offs });
      if (flights.length > 60) flights.splice(0, flights.length - 60);
    }
  }

  function resetAccumulation() {
    bins.fill(0); dots.length = 0; total = 0; hitsAtX = 0; flights = []; emitAcc = 0;
    if (L) sctx.clearRect(0, 0, L.stripW, H);
    updateCounter();
  }

  function updateCounter() {
    nOut.textContent = total.toLocaleString();
    nxOut.textContent = hitsAtX.toLocaleString();
    // measured relative intensity at ×, honest floor (never exactly 0)
    const perBin = total > 0 ? total / BIN_N : 0;
    const xBin = Math.min(BIN_N - 1, Math.floor(((BETA_X / BETA_MAX) + 1) / 2 * BIN_N));
    const measured = perBin > 0 ? bins[xBin] / (Math.max(1, perBin) * 6) : 0;
    const floor = 4e-3;
    ixOut.textContent = total < 40 ? "—" : (measured <= floor ? fmtSci(floor, 1) + " (dark)" : measured.toFixed(2));
  }

  function toggleFire() {
    firing = !firing;
    fireBtn.setAttribute("aria-pressed", String(firing));
    fireBtn.textContent = firing ? "❚❚ pause photons" : "▶ fire photons";
    if (REDUCED && firing) prefillIfReduced();
  }

  // ---------------- drawing ----------------
  function flightPos(f) {
    const sy = L.cy + f.offs[f.slit];
    const cut = 0.45;
    if (f.t < cut) { const q = f.t / cut; return { x: L.lampX + (L.barrierX - L.lampX) * q, y: L.cy + (sy - L.cy) * q }; }
    const q = (f.t - cut) / (1 - cut);
    return { x: L.barrierX + (L.screenX - L.barrierX) * q, y: sy + (uToY(f.u) - sy) * q };
  }

  function drawApparatus() {
    const top = L.cy - L.halfH, bot = L.cy + L.halfH;
    // beam cone (faint amber wash)
    const grad = ctx.createLinearGradient(L.lampX, 0, L.barrierX, 0);
    grad.addColorStop(0, rgba(AMBER, 0.10)); grad.addColorStop(1, rgba(AMBER, 0.015));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(L.lampX, L.cy);
    ctx.lineTo(L.barrierX, L.cy - L.halfH * 0.72);
    ctx.lineTo(L.barrierX, L.cy + L.halfH * 0.72);
    ctx.closePath(); ctx.fill();

    // lamp (additive glow)
    glowDot(ctx, L.lampX, L.cy, 11, AMBER, 0.9);
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.arc(L.lampX, L.cy, 3.4, 0, Math.PI * 2); ctx.fill();

    // barrier with slit gaps
    const offs = slitOffsets(STAGES[stage].slits);
    const gap = 8;
    const ys = offs.map((o) => L.cy + o).sort((a, b) => a - b);
    const edges = [top];
    for (const y of ys) { edges.push(y - gap, y + gap); }
    edges.push(bot);
    ctx.strokeStyle = C.ink; ctx.globalAlpha = 0.5; ctx.lineWidth = 3;
    for (let i = 0; i < edges.length; i += 2) {
      ctx.beginPath(); ctx.moveTo(L.barrierX, edges[i]); ctx.lineTo(L.barrierX, edges[i + 1]); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // screen frame
    ctx.strokeStyle = C.line; ctx.lineWidth = 1;
    ctx.strokeRect(L.screenX, top, L.stripW, 2 * L.halfH);

    // labels
    ctx.fillStyle = C.faint; ctx.font = "500 11px var(--font-ui,Inter),system-ui,sans-serif"; ctx.textAlign = "center";
    ctx.fillText("lamp", L.lampX, bot + 18);
    ctx.fillText(STAGES[stage].slits + " slits", L.barrierX, bot + 18);
    ctx.fillText("screen", L.screenX + L.stripW / 2, bot + 18);
    ctx.textAlign = "left";
  }

  function drawHistogram() {
    let maxBin = 1;
    for (let i = 0; i < BIN_N; i++) if (bins[i] > maxBin) maxBin = bins[i];
    const rowH = (2 * L.halfH) / BIN_N;
    ctx.fillStyle = AMBER; ctx.globalAlpha = 0.5;
    for (let i = 0; i < BIN_N; i++) {
      if (!bins[i]) continue;
      const u = -1 + (2 * (i + 0.5)) / BIN_N;
      const w = (bins[i] / maxBin) * L.histW;
      ctx.fillRect(L.histX, uToY(u) - rowH / 2, w, Math.max(1, rowH - 0.5));
    }
    ctx.globalAlpha = 1;
  }

  function drawTheoryCurve() {
    const drawCurve = (nS, color, alpha) => {
      let iMax = 0;
      const vals = [];
      for (let k = 0; k <= 200; k++) { const u = -1 + (2 * k) / 200; const v = intensity(u, nS); vals.push(v); if (v > iMax) iMax = v; }
      ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let k = 0; k <= 200; k++) {
        const u = -1 + (2 * k) / 200;
        const x = L.histX + (vals[k] / iMax) * L.histW;
        const y = uToY(u);
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke(); ctx.globalAlpha = 1;
    };
    drawCurve(2, C.faint, 0.5);
    drawCurve(4, VIOLET, 0.85);
    ctx.fillStyle = C.faint; ctx.font = "500 11px var(--font-ui,Inter),system-ui,sans-serif"; ctx.textAlign = "left";
    ctx.fillText("grey: 2-slit  ·  violet: 4-slit intensity", L.barrierX + 16, L.cy - L.halfH + 12);
  }

  function drawMarker() {
    const y = yX();
    const dark = STAGES[stage].slits === 4;
    const color = dark ? VIOLET : AMBER;
    ctx.strokeStyle = color; ctx.globalAlpha = 0.7; ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(L.screenX - 14, y); ctx.lineTo(L.histX + L.histW, y); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    ctx.fillStyle = color; ctx.font = "700 13px var(--font-ui,Inter),system-ui,sans-serif";
    ctx.fillText("×", L.screenX - 26, y + 4);
    ctx.font = "500 11px var(--font-ui,Inter),system-ui,sans-serif"; ctx.textAlign = "right";
    ctx.fillText(dark ? "× dark by interference" : "× bright", L.histX + L.histW, y - 6);
    ctx.textAlign = "left";
  }

  function drawFlights() {
    const st = STAGES[stage];
    for (const f of flights) {
      // shadow-photon partners through the OTHER slits (reveal stages)
      if (st.ghosts) {
        const cut = 0.45;
        for (let si = 0; si < f.offs.length; si++) {
          if (si === f.slit) continue;
          const sy = L.cy + f.offs[si];
          let gx, gy;
          if (f.t < cut) { const q = f.t / cut; gx = L.lampX + (L.barrierX - L.lampX) * q; gy = L.cy + (sy - L.cy) * q; }
          else { const q = (f.t - cut) / (1 - cut); gx = L.barrierX + (L.screenX - L.barrierX) * q; gy = sy + (uToY(f.u) - sy) * q; }
          ctx.globalAlpha = 0.5; glowDot(ctx, gx, gy, 5, VIOLET, 0.5);
        }
        ctx.globalAlpha = 1;
      }
      const p = flightPos(f);
      glowDot(ctx, p.x, p.y, 6, AMBER, 0.85);
    }
  }

  function draw() {
    if (!L) return;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = C.bg1; ctx.fillRect(0, 0, W, H);
    drawApparatus();
    // accumulated dots painted on the screen face
    ctx.drawImage(strip, L.screenX, 0, L.stripW, H);
    drawHistogram();
    if (STAGES[stage].curve) drawTheoryCurve();
    drawMarker();
    drawFlights();
    // HUD
    ctx.fillStyle = C.dim; ctx.font = "500 11px var(--font-ui,Inter),system-ui,sans-serif"; ctx.textAlign = "left";
    ctx.fillText(STAGES[stage].slits === 2 ? "two slits open" : "four slits open", 14, 20);
  }

  // ---------------- animation (harness-driven, offscreen pause) ----------------
  let running = false, raf = 0, last = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (firing) {
      emitAcc += RATE * dt;
      let n = Math.floor(emitAcc); emitAcc -= n; if (n > 60) n = 60;
      emit(n, false);
    }
    const kept = [];
    for (const f of flights) { f.t += dt / f.dur; if (f.t >= 1) land(f.u); else kept.push(f); }
    flights = kept;
    updateCounter();
    draw();
    if (running) raf = requestAnimationFrame(frame);
  }
  harness.register(canvas, {
    start() { running = true; last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
  });

  function prefillIfReduced() {
    if (!REDUCED || !L) return;
    resetAccumulation();
    for (let k = 0; k < 3000; k++) land(sampleU());
    updateCounter();
  }

  function setStage(n) {
    stage = Math.max(0, Math.min(STAGES.length - 1, n));
    const st = STAGES[stage];
    prev.disabled = stage === 0; next.disabled = stage === STAGES.length - 1;
    stageLabel.textContent = st.title;
    note.className = "supp-step-note " + (st.kind || "");
    rebuildIntensity();
    resetAccumulation();
    note.replaceChildren(...st.note.map((x, k) => (k % 2 ? h("em", {}, x) : x)));
    prefillIfReduced();
    draw();
  }

  rebuildIntensity();
  resize();
  setStage(0);

  let resizePending = false;
  const ro = new ResizeObserver(() => {
    if (resizePending) return;
    resizePending = true;
    requestAnimationFrame(() => { resizePending = false; resize(); });
  });
  ro.observe(el);
}
