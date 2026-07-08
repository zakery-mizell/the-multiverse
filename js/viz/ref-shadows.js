/* Shadows — single-photon two-slit accumulation (Fabric of Reality, ch. 2).
   Library-free Canvas 2D. Each photon's landing position is sampled (by
   rejection) from the physical intensity for the current geometry:
   single-slit diffraction envelope sinc^2(pi a sinT / lambda), multiplied by
   cos^2(pi d sinT / lambda) fringes when both slits are open. The pattern is
   emergent — nothing on the screen is prebaked. */

const AMBER = '#ffc36b';
const VIOLET = '#b48cff';
const INK = '#e8eaf2';
const DIM = '#98a0b5';
const FAINT = '#5c6478';
const BG = '#0b0e17';
const LINE = 'rgba(232,234,242,0.10)';

const LAMBDA = 1;     // wavelength (arbitrary units)
const SLIT_A = 3;     // slit width in the same units (sets the envelope)
const SIN_MAX = 0.4;  // sin(theta) at the screen edge (u = ±1)
const TABLE_N = 512;
const BIN_N = 140;
const DOT_CAP = 16000;
const FLIGHT_CAP = 300;
const X_WINDOW = 0.025; // half-width (in u) of the "hits at ×" window

export default function init(sectionEl, harness) {
  try {
    build(sectionEl, harness);
  } catch (err) {
    console.error('[shadows] init failed', err);
    harness.showFallback(sectionEl);
  }
}

function build(sectionEl, harness) {
  const stage = sectionEl.querySelector('.viz-stage');
  const canvas = sectionEl.querySelector('#sh-canvas');
  const btnOne = sectionEl.querySelector('#sh-one');
  const btnTwo = sectionEl.querySelector('#sh-two');
  const sepInput = sectionEl.querySelector('#sh-sep');
  const rateInput = sectionEl.querySelector('#sh-rate');
  const btnReveal = sectionEl.querySelector('#sh-reveal');
  const btnReset = sectionEl.querySelector('#sh-reset');
  if (!stage || !canvas || !btnOne || !btnTwo || !sepInput || !rateInput || !btnReveal || !btnReset) {
    throw new Error('missing markup');
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no 2d context');

  const state = {
    slits: 2,
    d: parseFloat(sepInput.value),   // slit separation (lambda units)
    rate: parseFloat(rateInput.value),
    reveal: false,
  };

  /* ---------- physics ---------- */

  const table = new Float64Array(TABLE_N);
  let tableMax = 1;
  let uStar = 0; // first two-slit dark fringe: d·sinT = lambda/2

  function intensity(u) {
    const s = u * SIN_MAX;
    const b = Math.PI * SLIT_A * s / LAMBDA;
    const env = b === 0 ? 1 : (Math.sin(b) / b) ** 2;
    if (state.slits === 2) {
      const c = Math.cos(Math.PI * state.d * s / LAMBDA);
      return env * c * c;
    }
    return env;
  }

  function rebuildIntensity() {
    tableMax = 0;
    for (let i = 0; i < TABLE_N; i++) {
      const u = -1 + (2 * i) / (TABLE_N - 1);
      table[i] = intensity(u);
      if (table[i] > tableMax) tableMax = table[i];
    }
    uStar = LAMBDA / (2 * state.d * SIN_MAX);
  }

  function sampleU() {
    for (let k = 0; k < 240; k++) {
      const u = Math.random() * 2 - 1;
      const i = Math.round(((u + 1) / 2) * (TABLE_N - 1));
      if (Math.random() * tableMax < table[i]) return u;
    }
    return Math.random() * 2 - 1;
  }

  /* ---------- accumulation state ---------- */

  const bins = new Uint32Array(BIN_N);
  const dots = []; // {u, jx} for redraws on resize (capped)
  let total = 0;
  let hitsAtX = 0;
  let flights = []; // {t, dur, slit, u}
  let emitAcc = 0;

  /* ---------- layout / sizing ---------- */

  let cw = 0, ch = 0;
  let L = null; // layout
  const strip = document.createElement('canvas');
  const sctx = strip.getContext('2d');

  function computeLayout() {
    const halfH = ch * 0.40;
    const cy = ch * 0.5;
    const stripW = Math.max(26, Math.min(46, cw * 0.05));
    const screenX = cw * 0.66;
    L = {
      cy, halfH, stripW, screenX,
      lampX: cw * 0.055,
      barrierX: cw * 0.40,
      histX: screenX + stripW + 10,
      histW: cw - (screenX + stripW + 10) - 14,
    };
  }

  function slitYs() {
    const off = Math.max(10, Math.min(L.halfH * 0.55, state.d * 2.4));
    if (state.slits === 1) return [L.cy];
    return [L.cy - off, L.cy + off];
  }
  function closedSlitY() {
    // where the second slit would be, in one-slit mode
    return L.cy + Math.max(10, Math.min(L.halfH * 0.55, state.d * 2.4));
  }

  function resize() {
    const dpr = harness.dpr();
    cw = Math.max(320, stage.clientWidth);
    ch = Math.round(Math.min(520, Math.max(340, cw * 0.5)));
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    canvas.style.height = ch + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    computeLayout();
    strip.width = Math.round(L.stripW * dpr);
    strip.height = Math.round(ch * dpr);
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redrawStrip();
    draw();
  }

  function uToY(u) { return L.cy - u * L.halfH; }

  /* ---------- landing / accumulation ---------- */

  function paintDot(u, jx) {
    const y = uToY(u);
    sctx.fillStyle = AMBER;
    sctx.globalAlpha = 0.8;
    sctx.beginPath();
    sctx.arc(2 + jx * (L.stripW - 4), y, 1.1, 0, Math.PI * 2);
    sctx.fill();
    sctx.globalAlpha = 1;
  }

  function land(u) {
    total++;
    const bi = Math.min(BIN_N - 1, Math.max(0, Math.floor(((u + 1) / 2) * BIN_N)));
    bins[bi]++;
    if (Math.abs(u - uStar) <= X_WINDOW) hitsAtX++;
    if (dots.length < DOT_CAP) {
      const jx = Math.random();
      dots.push({ u, jx });
      paintDot(u, jx);
    }
  }

  function redrawStrip() {
    sctx.clearRect(0, 0, L.stripW, ch);
    for (const d of dots) paintDot(d.u, d.jx);
  }

  function emit(n, instant) {
    for (let i = 0; i < n; i++) {
      const u = sampleU();
      if (instant || flights.length >= FLIGHT_CAP) { land(u); continue; }
      const dur = Math.max(0.22, Math.min(1.1, 33 / state.rate));
      flights.push({ t: 0, dur, slit: Math.floor(Math.random() * slitYs().length), u });
    }
  }

  function resetAccumulation() {
    bins.fill(0);
    dots.length = 0;
    total = 0;
    hitsAtX = 0;
    flights = [];
    emitAcc = 0;
    sctx.clearRect(0, 0, L.stripW, ch);
  }

  function configChanged() {
    rebuildIntensity();
    resetAccumulation();
    if (harness.reducedMotion) emit(3500, true);
    draw();
  }

  /* ---------- drawing ---------- */

  function flightPos(f) {
    const ys = slitYs();
    const sy = ys[Math.min(f.slit, ys.length - 1)];
    const p = f.t;
    const cut = 0.45;
    if (p < cut) {
      const q = p / cut;
      return { x: L.lampX + (L.barrierX - L.lampX) * q, y: L.cy + (sy - L.cy) * q };
    }
    const q = (p - cut) / (1 - cut);
    return { x: L.barrierX + (L.screenX - L.barrierX) * q, y: sy + (uToY(f.u) - sy) * q };
  }

  function shadowPos(f) {
    // partner path through the OTHER slit (or the closed slit's location)
    const ys = slitYs();
    const open = state.slits === 2;
    const sy = open ? ys[(f.slit + 1) % 2] : closedSlitY();
    const p = f.t;
    const cut = 0.45;
    if (p < cut) {
      const q = p / cut;
      return { x: L.lampX + (L.barrierX - L.lampX) * q, y: L.cy + (sy - L.cy) * q, blocked: false, sy };
    }
    if (!open) return { x: L.barrierX, y: sy, blocked: true, sy };
    const q = (p - cut) / (1 - cut);
    return { x: L.barrierX + (L.screenX - L.barrierX) * q, y: sy + (uToY(f.u) - sy) * q, blocked: false, sy };
  }

  function drawApparatus() {
    // beam cone
    const grad = ctx.createLinearGradient(L.lampX, 0, L.barrierX, 0);
    grad.addColorStop(0, 'rgba(255,195,107,0.10)');
    grad.addColorStop(1, 'rgba(255,195,107,0.02)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(L.lampX, L.cy);
    ctx.lineTo(L.barrierX, L.cy - L.halfH * 0.7);
    ctx.lineTo(L.barrierX, L.cy + L.halfH * 0.7);
    ctx.closePath();
    ctx.fill();

    // lamp
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.arc(L.lampX, L.cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,195,107,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(L.lampX, L.cy, 8.5, 0, Math.PI * 2);
    ctx.stroke();

    // barrier with slit gaps
    const ys = slitYs();
    const gap = 7;
    const top = L.cy - L.halfH, bot = L.cy + L.halfH;
    const edges = [top];
    for (const y of ys.slice().sort((a, b) => a - b)) { edges.push(y - gap, y + gap); }
    edges.push(bot);
    ctx.strokeStyle = INK;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 3;
    for (let i = 0; i < edges.length; i += 2) {
      ctx.beginPath();
      ctx.moveTo(L.barrierX, edges[i]);
      ctx.lineTo(L.barrierX, edges[i + 1]);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // mark the closed slit position in one-slit mode
    if (state.slits === 1) {
      const y = closedSlitY();
      ctx.strokeStyle = FAINT;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(L.barrierX, y - gap);
      ctx.lineTo(L.barrierX, y + gap);
      ctx.stroke();
    }

    // screen edge
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1;
    ctx.strokeRect(L.screenX, top, L.stripW, 2 * L.halfH);

    // labels
    ctx.fillStyle = FAINT;
    ctx.font = '500 11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('lamp', L.lampX, L.cy + 26);
    ctx.fillText('barrier', L.barrierX, bot + 18);
    ctx.fillText('screen', L.screenX + L.stripW / 2, bot + 18);
    ctx.textAlign = 'left';
  }

  function drawHistogram() {
    let maxBin = 1;
    for (let i = 0; i < BIN_N; i++) if (bins[i] > maxBin) maxBin = bins[i];
    const rowH = (2 * L.halfH) / BIN_N;
    ctx.fillStyle = AMBER;
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < BIN_N; i++) {
      if (!bins[i]) continue;
      const u = -1 + (2 * (i + 0.5)) / BIN_N;
      const y = uToY(u);
      const w = (bins[i] / maxBin) * L.histW;
      ctx.fillRect(L.histX, y - rowH / 2, w, Math.max(1, rowH - 1));
    }
    ctx.globalAlpha = 1;
  }

  function drawMarker() {
    const y = uToY(uStar);
    const dark = state.slits === 2;
    const color = dark ? VIOLET : AMBER;
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.75;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(L.screenX - 14, y);
    ctx.lineTo(L.histX + L.histW, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.font = '600 13px Inter, system-ui, sans-serif';
    ctx.fillText('×', L.screenX - 26, y + 4);
    ctx.font = '500 11px Inter, system-ui, sans-serif';
    const label = dark
      ? `× dark by interference — ${hitsAtX.toLocaleString()} hits`
      : `× bright — ${hitsAtX.toLocaleString()} hits`;
    ctx.textAlign = 'right';
    ctx.fillText(label, L.histX + L.histW, y - 6);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  function drawFlights() {
    for (const f of flights) {
      if (state.reveal) {
        const s = shadowPos(f);
        ctx.strokeStyle = VIOLET;
        ctx.globalAlpha = 0.16;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(L.lampX, L.cy);
        ctx.lineTo(L.barrierX, s.sy);
        if (!s.blocked && f.t >= 0.45) { ctx.lineTo(s.x, s.y); }
        ctx.stroke();
        ctx.globalAlpha = s.blocked && f.t >= 0.45 ? 0.25 : 0.6;
        ctx.fillStyle = VIOLET;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      const p = flightPos(f);
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = AMBER;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, cw, ch);
    drawApparatus();
    // accumulated dots (screen face)
    ctx.drawImage(strip, L.screenX, 0, L.stripW, ch);
    drawHistogram();
    drawMarker();
    drawFlights();
    // HUD
    ctx.fillStyle = DIM;
    ctx.font = '500 11px Inter, system-ui, sans-serif';
    ctx.fillText(`photons detected: ${total.toLocaleString()}`, 14, 20);
    ctx.fillText(state.slits === 2 ? 'two slits open' : 'one slit open', 14, 36);
    if (state.reveal) {
      ctx.fillStyle = VIOLET;
      ctx.fillText(state.slits === 2
        ? 'violet: shadow photons through the other slit (unobservable)'
        : 'violet: shadow photons stopped by the closed slit — no interference', 14, 52);
    }
  }

  /* ---------- animation loop ---------- */

  let running = false;
  let rafId = 0;
  let last = 0;

  function frame(dt) {
    emitAcc += state.rate * dt;
    let n = Math.floor(emitAcc);
    emitAcc -= n;
    if (n > 240) n = 240;
    emit(n, false);
    const kept = [];
    for (const f of flights) {
      f.t += dt / f.dur;
      if (f.t >= 1) land(f.u);
      else kept.push(f);
    }
    flights = kept;
    draw();
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame(dt);
    rafId = requestAnimationFrame(loop);
  }

  harness.register(canvas, {
    start() {
      running = true;
      last = performance.now();
      rafId = requestAnimationFrame(loop);
    },
    stop() {
      running = false;
      cancelAnimationFrame(rafId);
    },
  });

  /* ---------- controls ---------- */

  function setSlits(n) {
    if (state.slits === n) return;
    state.slits = n;
    btnOne.setAttribute('aria-pressed', String(n === 1));
    btnTwo.setAttribute('aria-pressed', String(n === 2));
    configChanged();
  }
  btnOne.addEventListener('click', () => setSlits(1));
  btnTwo.addEventListener('click', () => setSlits(2));

  sepInput.addEventListener('input', () => {
    state.d = parseFloat(sepInput.value);
    configChanged();
  });
  rateInput.addEventListener('input', () => {
    state.rate = parseFloat(rateInput.value);
    if (harness.reducedMotion) { emit(600, true); draw(); }
  });
  btnReveal.addEventListener('click', () => {
    state.reveal = !state.reveal;
    btnReveal.setAttribute('aria-pressed', String(state.reveal));
    draw();
  });
  btnReset.addEventListener('click', () => {
    resetAccumulation();
    if (harness.reducedMotion) emit(3500, true);
    draw();
  });

  /* ---------- boot ---------- */

  rebuildIntensity();
  resize();
  if (harness.reducedMotion) { emit(3500, true); draw(); }

  let resizePending = false;
  const ro = new ResizeObserver(() => {
    if (resizePending) return;
    resizePending = true;
    requestAnimationFrame(() => {
      resizePending = false;
      resize();
    });
  });
  ro.observe(stage);
}
