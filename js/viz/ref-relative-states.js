/* Chapter 03 — Relative States.
   Measurement as entanglement: a steppable Canvas 2D diagram of
   Everett's relative-state decomposition (Kuypers–Deutsch 2020).
   Library-free; no imports. */

const CYAN = '#6fd3ff';
const CYAN_B = '#54b9e8';
const AMBER = '#ffc36b';
const VIOLET = '#b48cff';
const INK = '#e8eaf2';
const DIM = '#98a0b5';
const FAINT = '#5c6478';

const OVERLAP_MAX = 3.0e-3;   /* just after decomposition */
const OVERLAP_MID = 1.1e-3;   /* floor while at step 3 */
const OVERLAP_MIN = 2.0e-6;   /* asymptotic floor — visibly never zero */

const STEP_TEXT = [
  'Step 1 of 4 — S in superposition; O unentangled',
  'Step 2 of 4 — measurement: S and O entangle into one joint system',
  'Step 3 of 4 — the joint system decomposes into two relative states',
  'Step 4 of 4 — inhabit a branch: outcomes are relative to an observer-version',
];

/* Scene keyframes per step: glyph anchor x (fractions of width) and
   layer opacities. Drawing interpolates between them. */
const KF = [
  { sx: 0.30, ox: 0.70, solo: 1, joint: 0, branch: 0 },
  { sx: 0.43, ox: 0.57, solo: 1, joint: 1, branch: 0 },
  { sx: 0.43, ox: 0.57, solo: 0, joint: 0, branch: 1 },
  { sx: 0.43, ox: 0.57, solo: 0, joint: 0, branch: 1 },
];

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

const SUP = { '-3': '⁻³', '-4': '⁻⁴', '-5': '⁻⁵', '-6': '⁻⁶' };
function fmtOverlap(v) {
  const e = Math.floor(Math.log10(v));
  const m = v / Math.pow(10, e);
  const sup = SUP[String(e)] || '^' + e;
  return m.toFixed(1) + '×10' + sup;
}

export default function init(sectionEl, harness) {
  try {
    setup(sectionEl, harness);
  } catch (err) {
    console.error('[relative-states] init failed', err);
    harness.showFallback(sectionEl);
  }
}

function setup(section, harness) {
  const stage = section.querySelector('.viz-stage');
  const canvas = section.querySelector('.rs-canvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  if (!stage || !ctx) throw new Error('relative-states: stage or 2d context unavailable');

  const btnPrev = section.querySelector('.rs-prev');
  const btnNext = section.querySelector('.rs-next');
  const btnA1 = section.querySelector('.rs-view-a1');
  const btnA2 = section.querySelector('.rs-view-a2');
  const btnBoth = section.querySelector('.rs-view-both');
  const stepLabel = section.querySelector('.rs-step-label');
  const overlapOut = section.querySelector('.rs-overlap-readout');
  const perspNote = section.querySelector('.rs-persp-note');

  const rm = harness.reducedMotion;

  const st = {
    step: 0,
    from: 0,
    prog: 1,          /* transition progress between from → step */
    persp: 'both',    /* 'both' | 'A1' | 'A2' */
    row1: 1,          /* current alpha multiplier per branch row */
    row2: 1,
    overlap: OVERLAP_MAX,
    pulse: 0,
  };

  let W = 760;
  let H = 420;
  let lastReadout = '';

  /* ---------- drawing helpers ---------- */

  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function halo(x, y, r, color, alpha) {
    if (alpha < 0.01) return;
    ctx.globalAlpha = alpha * 0.08;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.2832);
    ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function arrowGlyph(x, y, len, dir, color, alpha, lw) {
    if (alpha < 0.01) return;
    const half = len / 2;
    const tipY = y - dir * half;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = lw || 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y + dir * half);
    ctx.lineTo(x, tipY);
    ctx.moveTo(x - len * 0.22, tipY + dir * len * 0.26);
    ctx.lineTo(x, tipY);
    ctx.lineTo(x + len * 0.22, tipY + dir * len * 0.26);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function eyeGlyph(x, y, s, color, alpha) {
    if (alpha < 0.01) return;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.quadraticCurveTo(x, y - s * 0.9, x + s, y);
    ctx.quadraticCurveTo(x, y + s * 0.9, x - s, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, s * 0.36, 0, 6.2832);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, s * 0.13, 0, 6.2832);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function label(text, x, y, color, alpha, size, weight, align) {
    if (alpha < 0.01) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.font = (weight || 400) + ' ' + (size || 12) + 'px Inter, system-ui, sans-serif';
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.globalAlpha = 1;
  }

  function recordChip(x, y, dir, alpha, tint) {
    if (alpha < 0.01) return;
    ctx.globalAlpha = alpha * 0.14;
    ctx.fillStyle = AMBER;
    roundedRect(x - 10, y - 10, 20, 20, 4);
    ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 1.2;
    roundedRect(x - 10, y - 10, 20, 20, 4);
    ctx.stroke();
    ctx.globalAlpha = 1;
    arrowGlyph(x, y, 11, dir, AMBER, alpha, 1.6);
    if (tint) label('record', x, y + 18, FAINT, alpha * 0.9, 9);
  }

  function drawBranchRow(y, rh, dir, name, tint, alpha, inhabited, fs) {
    if (alpha < 0.01) return;
    const bw = Math.min(W * 0.64, 580);
    const x0 = W / 2 - bw / 2;
    ctx.globalAlpha = alpha * 0.05;
    ctx.fillStyle = tint;
    roundedRect(x0, y - rh / 2, bw, rh, 14);
    ctx.fill();
    ctx.globalAlpha = alpha * (inhabited ? 0.95 : 0.5);
    ctx.strokeStyle = tint;
    ctx.lineWidth = inhabited ? 2 : 1.25;
    roundedRect(x0, y - rh / 2, bw, rh, 14);
    ctx.stroke();
    if (inhabited) {
      ctx.globalAlpha = alpha * 0.25;
      ctx.lineWidth = 5;
      roundedRect(x0 - 3, y - rh / 2 - 3, bw + 6, rh + 6, 17);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    label(name, x0 + 16, y - rh / 2 + 18, tint, alpha, fs + 3, 600, 'left');
    if (inhabited) label('inhabited', x0 + bw - 16, y - rh / 2 + 18, AMBER, alpha, fs, 500, 'right');

    const ex = W / 2 - bw * 0.17;
    const sx = W / 2 + bw * 0.19;
    const arrow = dir > 0 ? '↑' : '↓';

    eyeGlyph(ex, y, Math.min(22, rh * 0.24), tint, alpha);
    recordChip(ex + 30, y - Math.min(24, rh * 0.26), dir, alpha, false);
    arrowGlyph(sx, y, Math.min(32, rh * 0.36), dir, tint, alpha, 2.2);

    ctx.globalAlpha = alpha * 0.35;
    ctx.strokeStyle = tint;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(ex + 44, y);
    ctx.lineTo(sx - 22, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    label('O saw ' + arrow, ex, y + rh / 2 - 12, DIM, alpha * 0.9, fs);
    label('S is ' + arrow, sx, y + rh / 2 - 12, DIM, alpha * 0.9, fs);
  }

  /* ---------- main draw ---------- */

  function draw() {
    const d = harness.dpr();
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const p = ease(st.prog);
    const a = KF[st.from];
    const b = KF[st.step];
    const k = {
      sx: lerp(a.sx, b.sx, p),
      ox: lerp(a.ox, b.ox, p),
      solo: lerp(a.solo, b.solo, p),
      joint: lerp(a.joint, b.joint, p),
      branch: lerp(a.branch, b.branch, p),
    };
    const fs = W < 480 ? 10 : 12;
    const pulse = rm ? 0 : Math.sin(st.pulse * 2.1) * 1.5;
    const R = Math.min(58, Math.min(W, H) * 0.14);
    const cy = H * 0.5;
    const sX = k.sx * W;
    const oX = k.ox * W;

    /* joint entangled boundary */
    if (k.joint > 0.01) {
      const jx = sX - R - 26;
      const jw = oX + R + 26 - jx;
      ctx.globalAlpha = k.joint * 0.05;
      ctx.fillStyle = VIOLET;
      roundedRect(jx, cy - R - 26, jw, 2 * (R + 26), 24);
      ctx.fill();
      ctx.globalAlpha = k.joint * 0.75;
      ctx.strokeStyle = VIOLET;
      ctx.lineWidth = 1.5;
      roundedRect(jx, cy - R - 26, jw, 2 * (R + 26), 24);
      ctx.stroke();
      ctx.globalAlpha = k.joint * 0.5;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sX + R * 0.7, cy);
      ctx.lineTo(oX - R * 0.7, cy);
      ctx.stroke();
      ctx.globalAlpha = 1;
      label('one entangled system', (sX + oX) / 2, cy - R - 40, VIOLET, k.joint * 0.9, fs);
    }

    /* solo S and O */
    if (k.solo > 0.01) {
      halo(sX, cy, R + pulse, VIOLET, k.solo * 0.85);
      arrowGlyph(sX - R * 0.3, cy, R * 0.8, 1, VIOLET, k.solo, 2.2);
      arrowGlyph(sX + R * 0.3, cy, R * 0.8, -1, VIOLET, k.solo, 2.2);
      label('S', sX, cy + R + 16, INK, k.solo, fs + 2, 600);
      label('both values co-present', sX, cy + R + 32, FAINT, k.solo * (1 - k.joint), fs);

      halo(oX, cy, R + pulse, CYAN, k.solo * 0.85);
      eyeGlyph(oX, cy, R * 0.55, CYAN, k.solo);
      label('O', oX, cy + R + 16, INK, k.solo, fs + 2, 600);
      label('the observer, ready', oX, cy + R + 32, FAINT, k.solo * (1 - k.joint), fs);
    }

    /* branch rows + overlap bridge */
    if (k.branch > 0.01) {
      const rh = Math.min(H * 0.27, 118);
      const y1 = H * 0.285;
      const y2 = H * 0.715;
      drawBranchRow(y1, rh, 1, 'A₁', CYAN, st.row1 * k.branch, st.persp === 'A1' && st.step === 3, fs);
      drawBranchRow(y2, rh, -1, 'A₂', CYAN_B, st.row2 * k.branch, st.persp === 'A2' && st.step === 3, fs);

      const lo = Math.log10(OVERLAP_MIN);
      const hi = Math.log10(OVERLAP_MAX);
      const norm = clamp01((Math.log10(st.overlap) - lo) / (hi - lo));
      const bw = 3 + 22 * norm;
      const ba = (0.16 + 0.5 * norm) * k.branch;
      const by1 = y1 + rh / 2 + 5;
      const by2 = y2 - rh / 2 - 5;
      ctx.fillStyle = VIOLET;
      ctx.globalAlpha = ba * 0.25;
      ctx.fillRect(W / 2 - bw * 1.5, by1, bw * 3, by2 - by1);
      ctx.globalAlpha = ba * 0.5;
      ctx.fillRect(W / 2 - bw * 0.9, by1, bw * 1.8, by2 - by1);
      ctx.globalAlpha = ba;
      ctx.fillRect(W / 2 - bw / 2, by1, bw, by2 - by1);
      ctx.globalAlpha = 1;

      const tx = W / 2 + Math.max(bw * 1.5, 14) + 10;
      const ty = (by1 + by2) / 2;
      label('⟨overlap⟩ ≈ ' + fmtOverlap(st.overlap), tx, ty - 7, VIOLET, Math.max(0.6, ba) * k.branch, fs, 500, 'left');
      label('never exactly 0', tx, ty + 9, FAINT, k.branch * 0.9, fs - 1, 400, 'left');
    }

    /* DOM readout (update only when the string changes) */
    const s = st.step >= 2 ? '⟨overlap⟩ ≈ ' + fmtOverlap(st.overlap) + ' — never exactly 0' : '';
    if (s !== lastReadout) {
      lastReadout = s;
      if (overlapOut) overlapOut.textContent = s;
    }
  }

  /* ---------- state / UI ---------- */

  function perspText() {
    if (st.step !== 3) return '';
    if (st.persp === 'A1') return 'Relative to this observer, the outcome is definite — S is ↑. The other version is equally real.';
    if (st.persp === 'A2') return 'Relative to this observer, the outcome is definite — S is ↓. The other version is equally real.';
    return 'Both branches shown in full — neither is privileged. Pick an observer to inhabit.';
  }

  function updateUI() {
    btnPrev.disabled = st.step === 0;
    btnNext.disabled = st.step === 3;
    btnNext.textContent = st.step === 0 ? 'Measure' : 'Next →';
    const viewsOn = st.step === 3;
    btnA1.disabled = !viewsOn;
    btnA2.disabled = !viewsOn;
    btnBoth.disabled = !viewsOn;
    btnA1.setAttribute('aria-pressed', String(st.persp === 'A1'));
    btnA2.setAttribute('aria-pressed', String(st.persp === 'A2'));
    btnBoth.setAttribute('aria-pressed', String(st.persp === 'both'));
    stepLabel.textContent = STEP_TEXT[st.step];
    perspNote.textContent = perspText();
  }

  function setPersp(p) {
    if (st.step !== 3) return;
    st.persp = p;
    if (rm) {
      st.row1 = p === 'A2' ? 0.22 : 1;
      st.row2 = p === 'A1' ? 0.22 : 1;
      if (p !== 'both') st.overlap = OVERLAP_MIN;
    }
    updateUI();
    if (rm) draw();
  }

  function setStep(n) {
    const next = Math.max(0, Math.min(3, n));
    if (next === st.step) return;
    st.from = st.step;
    st.step = next;
    st.prog = rm ? 1 : 0;
    if (next < 3 && st.persp !== 'both') {
      st.persp = 'both';
    }
    if (next >= 2 && st.from < 2) st.overlap = OVERLAP_MAX;
    if (next < 2) st.overlap = OVERLAP_MAX;
    if (rm) {
      st.row1 = 1;
      st.row2 = 1;
      st.overlap = next === 2 ? OVERLAP_MAX : next === 3 ? 1.2e-4 : OVERLAP_MAX;
    }
    updateUI();
    if (rm) draw();
  }

  btnPrev.addEventListener('click', () => setStep(st.step - 1));
  btnNext.addEventListener('click', () => setStep(st.step + 1));
  btnA1.addEventListener('click', () => setPersp('A1'));
  btnA2.addEventListener('click', () => setPersp('A2'));
  btnBoth.addEventListener('click', () => setPersp('both'));

  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setStep(st.step + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setStep(st.step - 1);
    }
  });

  /* ---------- sizing ---------- */

  let resizeQueued = false;
  function resize() {
    resizeQueued = false;
    const w = Math.max(300, stage.clientWidth || 760);
    const h = Math.round(Math.max(340, Math.min(560, w * 0.54)));
    const d = harness.dpr();
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    W = w;
    H = h;
    draw();
  }
  const ro = new ResizeObserver(() => {
    if (!resizeQueued) {
      resizeQueued = true;
      requestAnimationFrame(resize);
    }
  });
  ro.observe(stage);
  resize();

  /* ---------- animation loop (never auto-started under reduced motion) ---------- */

  let raf = 0;
  let last = 0;
  function frame(ts) {
    if (!last) last = ts;
    const dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    st.pulse += dt;
    if (st.prog < 1) st.prog = Math.min(1, st.prog + dt * 2.1);
    const t1 = st.step === 3 && st.persp === 'A2' ? 0.22 : 1;
    const t2 = st.step === 3 && st.persp === 'A1' ? 0.22 : 1;
    st.row1 += (t1 - st.row1) * Math.min(1, dt * 6);
    st.row2 += (t2 - st.row2) * Math.min(1, dt * 6);
    if (st.step >= 2) {
      const floor = st.step === 2 ? OVERLAP_MID : OVERLAP_MIN;
      st.overlap = Math.max(floor, st.overlap * Math.pow(0.5, dt * 1.1));
    }
    draw();
    raf = requestAnimationFrame(frame);
  }
  harness.register(stage, {
    start() {
      last = 0;
      raf = requestAnimationFrame(frame);
    },
    stop() {
      cancelAnimationFrame(raf);
    },
  });

  updateUI();
}
