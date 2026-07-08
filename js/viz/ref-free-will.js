/* Freewill — one person, differentiation, error-correction to a decision.
 *
 * A fan of person-versions starts as one person (left), differentiates
 * (fans out in the middle), then error-corrects toward a chosen number of
 * DECISION points on the right, inside a shaded "choice" band. The number of
 * decisions is the regime:
 *   1     — all versions converge on one NEW decision  → free will (amber)
 *   2, 3  — versions settle into competing clusters      → no single authorship
 *   noise — every version ends on its own decision       → nothing authored
 * A self-correction slider sets how tightly each cluster collapses. Versions
 * do not all converge at the same moment — each locks in at its own time.
 * Pure Canvas 2D; no imports. */

const CYAN = '#6fd3ff';
const AMBER = '#ffc36b';
const VIOLET = '#b48cff';
const DIM = '#98a0b5';
const FAINT = '#5c6478';

const N = 44;    /* versions (strands) */
const M = 150;   /* samples per strand */
const TAU = 6.28318;
const SPREAD = 0.72;   /* vertical spread of cluster centres */
const NEW = 0.30;      /* the single "new decision" sits off the centre of mass */

function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth01 = (v) => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

export default function init(sectionEl, harness) {
  try {
    setup(sectionEl, harness);
  } catch (err) {
    console.error('[freewill] init failed', err);
    harness.showFallback(sectionEl);
  }
}

function setup(section, harness) {
  const stage = section.querySelector('.viz-stage');
  const canvas = section.querySelector('.fw-canvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  if (!stage || !ctx) throw new Error('freewill: stage or 2d context unavailable');

  const kButtons = [...section.querySelectorAll('.fw-k')];
  const btnReplay = section.querySelector('.fw-replay');
  const slider = section.querySelector('.fw-slider');
  const sliderVal = section.querySelector('.fw-slider-val');

  const rm = harness.reducedMotion;

  /* Deterministic version shapes: differentiated position, own convergence
     time (staggered), and idle-wiggle parameters. */
  const rng = mulberry32(19570709);
  const strands = [];
  for (let i = 0; i < N; i++) {
    strands.push({
      uMid: -1 + (2 * i) / (N - 1) + (rng() - 0.5) * 0.10, /* where it fans out to */
      tc: 0.46 + rng() * 0.30,                              /* when it starts converging */
      f1: 1.2 + rng() * 1.5,
      f2: 2.4 + rng() * 2.2,
      p1: rng() * TAU,
      p2: rng() * TAU,
      w1: 0.55 + rng() * 0.45,
    });
  }

  const st = {
    K: 1,          /* current number of decisions (N == noise) */
    Kprev: 1,      /* previous, for smooth morphing of endpoints */
    kMorph: 1,     /* 0..1 morph between Kprev and K */
    c: 1,          /* self-correction 0..1 */
    reveal: rm ? 1 : 0,
    theta: 0,
  };

  let W = 760, H = 400;

  /* centre a version aims at, for a given decision count */
  function centerFor(i, K) {
    if (K >= N) return strands[i].uMid;            /* noise: its own endpoint */
    if (K <= 1) return NEW;                          /* one new decision */
    const k = Math.min(K - 1, Math.floor((i / N) * K));
    return -SPREAD + (2 * SPREAD) * (k + 0.5) / K;
  }
  /* morphed centre during a regime change */
  function centerNow(i) {
    if (st.kMorph >= 1) return centerFor(i, st.K);
    return lerp(centerFor(i, st.Kprev), centerFor(i, st.K), smooth01(st.kMorph));
  }
  /* distinct decision centres to mark on the right */
  function decisionCenters(K) {
    if (K >= N) return null; /* noise: mark each version's own endpoint instead */
    if (K <= 1) return [NEW];
    const out = [];
    for (let k = 0; k < K; k++) out.push(-SPREAD + (2 * SPREAD) * (k + 0.5) / K);
    return out;
  }

  function yAt(s, i, t) {
    const fan = smooth01((t - 0.02) / 0.40);
    const wig =
      (Math.sin(TAU * (s.f1 * t + s.p1) + st.theta) * 0.5 +
        Math.sin(TAU * (s.f2 * t + s.p2) - st.theta * 0.7) * 0.28) * 0.16 * s.w1;
    const pDiff = (s.uMid + wig) * fan;
    const conv = st.c * smooth01((t - s.tc) / (0.99 - s.tc));
    return lerp(pDiff, centerNow(i), conv);
  }

  function label(text, x, y, color, alpha, size, align, weight) {
    if (alpha < 0.01) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.font = (weight || 500) + ' ' + (size || 12) + 'px Inter, system-ui, sans-serif';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.globalAlpha = 1;
  }

  function draw() {
    const d = harness.dpr();
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const fs = W < 480 ? 10 : 12;
    const x0 = 26;
    const x1 = W - (W < 560 ? 96 : 132);
    const cy = H * 0.5;
    const A = H * 0.34;
    const X = (t) => x0 + t * (x1 - x0);
    const re = 1 - Math.pow(1 - st.reveal, 2);
    const freeWill = st.K <= 1;
    const noise = st.K >= N;
    const settled = re > 0.9 && st.kMorph > 0.98;

    /* the choice band + decisions live in this right-hand zone */
    const bandT = 0.86;
    ctx.fillStyle = freeWill ? 'rgba(255,195,107,0.05)' : 'rgba(111,211,255,0.045)';
    ctx.fillRect(X(bandT), cy - A * 1.06, X(1) - X(bandT), A * 2.12);
    ctx.strokeStyle = 'rgba(232,234,242,0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(X(bandT), cy - A * 1.06);
    ctx.lineTo(X(bandT), cy + A * 1.06);
    ctx.stroke();
    label('the choice', X(bandT) + 6, cy - A * 1.02, FAINT, 0.8 * re, fs - 1, 'left', 600);

    /* amber record-glow toward a single authored decision (ties to error-correction) */
    if (freeWill && re > 0.6) {
      const g = ctx.createRadialGradient(X(1), cy + A * NEW, 2, X(1), cy + A * NEW, A * 0.7);
      g.addColorStop(0, 'rgba(255,195,107,' + (0.16 * st.c).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,195,107,0)');
      ctx.fillStyle = g;
      ctx.fillRect(X(0.6), cy - A, X(1) - X(0.6), A * 2);
    }

    /* strand stroke gradient: cyan → violet (re-cohering) → settle colour */
    const endTone = freeWill ? '255,195,107' : '111,211,255';
    const grad = ctx.createLinearGradient(x0, 0, x1, 0);
    grad.addColorStop(0, 'rgba(111,211,255,0.50)');
    grad.addColorStop(0.35, 'rgba(111,211,255,0.28)');
    grad.addColorStop(0.62, 'rgba(180,140,255,' + (0.06 + 0.30 * st.c).toFixed(3) + ')');
    grad.addColorStop(1, 'rgba(' + endTone + ',' + (0.12 + 0.5 * st.c).toFixed(3) + ')');

    ctx.lineWidth = 1.2;
    ctx.strokeStyle = grad;
    ctx.lineJoin = 'round';
    const mEnd = Math.max(1, Math.floor(M * re));
    for (let i = 0; i < N; i++) {
      const s = strands[i];
      ctx.beginPath();
      ctx.moveTo(X(0), cy + A * yAt(s, i, 0));
      for (let m = 1; m <= mEnd; m++) {
        const t = m / M;
        ctx.lineTo(X(t), cy + A * yAt(s, i, t));
      }
      ctx.stroke();
      if (re < 1 && re > 0.01) {
        const t = mEnd / M;
        ctx.globalAlpha = 0.5; ctx.fillStyle = CYAN;
        ctx.beginPath();
        ctx.arc(X(t), cy + A * yAt(s, i, t), 1.4, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    /* decision points at the right */
    const dp = 0.35 + 0.65 * smooth01((re - 0.85) / 0.15);
    if (noise) {
      /* every version its own decision — scatter of faint dots */
      ctx.fillStyle = CYAN;
      for (let i = 0; i < N; i++) {
        ctx.globalAlpha = 0.4 * dp;
        ctx.beginPath();
        ctx.arc(X(1), cy + A * yAt(strands[i], i, 1), 1.9, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (settled || re > 0.9) {
      const centers = decisionCenters(st.K);
      for (const c0 of centers) {
        const y = cy + A * c0;
        if (freeWill) {
          ctx.globalAlpha = 0.9 * dp; ctx.fillStyle = AMBER;
          ctx.beginPath(); ctx.arc(X(1), y, 5.2, 0, TAU); ctx.fill();
          ctx.globalAlpha = 0.28 * dp;
          ctx.beginPath(); ctx.arc(X(1), y, 10, 0, TAU); ctx.fill();
        } else {
          ctx.globalAlpha = 0.85 * dp; ctx.fillStyle = CYAN;
          ctx.beginPath(); ctx.arc(X(1), y, 4, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    /* annotations */
    label('one person', X(0.02), cy + 15, FAINT, 0.9 * re, fs);
    label('differentiation', X(0.32), cy - A * 1.02, FAINT, 0.9 * smooth01((re - 0.28) / 0.2), fs, 'center');
    const midNote = smooth01((re - 0.66) / 0.2) * st.c;
    if (!noise) label('error-correction', X(0.66), cy + A * 1.0, VIOLET, 0.85 * midNote, fs, 'center');

    /* right-hand verdict */
    const lx = X(1) + 12;
    const va = smooth01((re - 0.9) / 0.1);
    if (freeWill) {
      label('a new decision', lx, cy + A * NEW - 9, AMBER, va, fs + 1, 'left', 600);
      label('— free will', lx, cy + A * NEW + 9, AMBER, va * 0.9, fs, 'left');
    } else if (noise) {
      label('every version', lx, cy - 8, DIM, va, fs, 'left');
      label('differs — noise', lx, cy + 8, DIM, va, fs, 'left');
      label('no decision authored', lx, cy + 26, FAINT, va * 0.9, fs - 1, 'left');
    } else {
      label(st.K + ' competing', lx, cy - 8, CYAN, va, fs, 'left', 600);
      label('decisions', lx, cy + 8, CYAN, va, fs, 'left', 600);
      label('— none is yours', lx, cy + 26, FAINT, va * 0.9, fs - 1, 'left');
    }
  }

  /* ---------- controls ---------- */
  function syncUI() {
    for (const b of kButtons) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.k) === (st.K >= N ? 0 : st.K)));
    }
    if (sliderVal) sliderVal.textContent = st.c.toFixed(2);
  }
  function setK(kRaw) {
    const K = kRaw === 0 ? N : kRaw; /* data-k="0" == noise */
    if (K === st.K) return;
    st.Kprev = st.K;
    st.K = K;
    st.kMorph = rm ? 1 : 0;
    syncUI();
    if (rm) draw();
  }
  for (const b of kButtons) {
    b.addEventListener('click', () => setK(Number(b.dataset.k)));
  }
  if (slider) {
    slider.addEventListener('input', () => {
      st.c = Number(slider.value) / 100;
      syncUI();
      if (rm) draw();
    });
  }
  if (btnReplay) {
    btnReplay.addEventListener('click', () => {
      st.reveal = rm ? 1 : 0;
      st.kMorph = 1;
      if (rm) draw();
    });
  }

  /* ---------- sizing ---------- */
  let resizeQueued = false;
  function resize() {
    resizeQueued = false;
    const w = Math.max(300, stage.clientWidth || 760);
    const h = Math.round(Math.max(320, Math.min(520, w * 0.5)));
    const d = harness.dpr();
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    W = w; H = h;
    draw();
  }
  const ro = new ResizeObserver(() => {
    if (!resizeQueued) { resizeQueued = true; requestAnimationFrame(resize); }
  });
  ro.observe(stage);
  resize();

  /* ---------- animation loop ---------- */
  let raf = 0, last = 0;
  function frame(ts) {
    if (!last) last = ts;
    const dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    st.theta += dt * 0.3;
    if (st.reveal < 1) st.reveal = Math.min(1, st.reveal + dt / 2.4);
    if (st.kMorph < 1) st.kMorph = Math.min(1, st.kMorph + dt / 0.8);
    draw();
    raf = requestAnimationFrame(frame);
  }
  harness.register(stage, {
    start() { last = 0; raf = requestAnimationFrame(frame); },
    stop() { cancelAnimationFrame(raf); },
  });

  syncUI();
}
