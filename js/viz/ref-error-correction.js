/* Chapter 06 — Error Correction.
   Decoherence as redundant record-making: one event copied into ~200
   environment systems, with injectable noise, a majority-consensus
   meter, and a violet re-mixing indicator past the threshold.
   Pure Canvas 2D; no imports. */

const CYAN = '#6fd3ff';
const AMBER = '#ffc36b';
const VIOLET = '#b48cff';
const GREY = '#98a0b5';
const FAINT = '#5c6478';
const INK = '#e8eaf2';

const N = 200;
const GOLDEN = 2.39996322972865332;

function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function erf(x) {
  const s = Math.sign(x);
  x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-x * x);
  return s * y;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export default function init(sectionEl, harness) {
  try {
    setup(sectionEl, harness);
  } catch (err) {
    console.error('[error-correction] init failed', err);
    harness.showFallback(sectionEl);
  }
}

function setup(section, harness) {
  const stage = section.querySelector('.viz-stage');
  const canvas = section.querySelector('.ec-canvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  if (!stage || !ctx) throw new Error('error-correction: stage or 2d context unavailable');

  const btnRecord = section.querySelector('.ec-record');
  const btnNoise = section.querySelector('.ec-noise');
  const btnReset = section.querySelector('.ec-reset');
  const slider = section.querySelector('.ec-slider');
  const sliderVal = section.querySelector('.ec-slider-val');
  const readout = section.querySelector('.ec-readout');
  const status = section.querySelector('.ec-status');

  const rm = harness.reducedMotion;

  /* Deterministic environment: phyllotaxis placement plus a fixed
     corruption order, so sliding noise up and down is reproducible. */
  const rng = mulberry32(20200828);
  const dots = [];
  for (let i = 0; i < N; i++) {
    dots.push({
      q: Math.sqrt((i + 0.5) / N),                 /* radial fraction 0..1 */
      ang: i * GOLDEN + (rng() - 0.5) * 0.14,
      r: 2.2 + rng() * 1.6,
      flick: rng() * 6.2832,
    });
  }
  const order = dots.map((_, i) => i);
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  order.forEach((idx, rank) => {
    dots[idx].rank = rank;
  });

  const st = {
    made: false,
    waveT: -1,          /* -1 inactive; 0..1.3 while propagating; >=1.3 done */
    injected: false,
    f: (slider ? Number(slider.value) : 35) / 100,
    time: 0,
  };

  let W = 760;
  let H = 420;
  let lastStatus = '';
  let lastReadout = '';

  function corrupt(dot) {
    return st.injected && dot.rank < st.f * N;
  }

  function consensus() {
    if (!st.made) return null;
    let vL = 0;
    let vR = 0;
    for (const dot of dots) {
      const rec = st.waveT >= dot.q ? 1 : 0;
      if (!rec) continue;
      if (!corrupt(dot)) vL++;
      else if (dot.rank % 2 === 0) vR++; /* half the corrupted records flip to the wrong history */
    }
    const tot = vL + vR;
    if (tot === 0) return 0;
    const z = (vL - vR) / Math.sqrt(tot);
    const p = 0.5 * (1 + erf(z / Math.SQRT2));
    return clamp01(2 * p - 1);
  }

  function label(text, x, y, color, alpha, size, align) {
    if (alpha < 0.01) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.font = '500 ' + (size || 12) + 'px Inter, system-ui, sans-serif';
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.globalAlpha = 1;
  }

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

  function slot(x, y, w, h, fillColor, fillAlpha, strokeColor, strokeAlpha) {
    if (fillAlpha > 0.01) {
      ctx.globalAlpha = fillAlpha;
      ctx.fillStyle = fillColor;
      roundedRect(x - w / 2, y - h / 2, w, h, 3);
      ctx.fill();
    }
    if (strokeAlpha > 0.01) {
      ctx.globalAlpha = strokeAlpha;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.2;
      roundedRect(x - w / 2, y - h / 2, w, h, 3);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function pathArrow(x, y, color, alpha) {
    if (alpha < 0.01) return;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y + 27);
    ctx.lineTo(x, y - 27);
    ctx.moveTo(x - 5, y - 20);
    ctx.lineTo(x, y - 27);
    ctx.lineTo(x + 5, y - 20);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function draw() {
    const d = harness.dpr();
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const fs = W < 480 ? 10 : 12;
    const meterW = W < 480 ? 56 : 84;
    const cx = (W - meterW) / 2;
    const cy = H / 2;
    const squash = 0.86;
    const rmin = 78;
    const rmax = Math.max(rmin + 40, Math.min(cx - 26, (H / 2 - 30) / squash));

    const conf = consensus();
    const sh = conf === null ? 0 : Math.pow(clamp01(1 - conf), 1.5);

    /* --- environment dots and their records --- */
    for (const dot of dots) {
      const radial = rmin + (rmax - rmin) * dot.q;
      const px = cx + Math.cos(dot.ang) * radial;
      const py = cy + Math.sin(dot.ang) * radial * squash;

      ctx.globalAlpha = 0.42;
      ctx.fillStyle = CYAN;
      ctx.beginPath();
      ctx.arc(px, py, dot.r, 0, 6.2832);
      ctx.fill();

      if (st.made) {
        const rec = clamp01((st.waveT - dot.q) * 8);
        if (rec > 0) {
          if (!corrupt(dot)) {
            ctx.globalAlpha = 0.9 * rec;
            ctx.fillStyle = AMBER;
            ctx.beginPath();
            ctx.arc(px, py, Math.max(1.4, dot.r * 0.55), 0, 6.2832);
            ctx.fill();
          } else {
            const flick = rm ? 0.5 : 0.45 + 0.3 * Math.sin(st.time * 6 + dot.flick);
            if (dot.rank % 2 === 0) {
              /* flipped record — now consistent with the wrong history */
              ctx.globalAlpha = 0.55 * flick;
              ctx.fillStyle = GREY;
              ctx.beginPath();
              ctx.arc(px, py, Math.max(1.4, dot.r * 0.55), 0, 6.2832);
              ctx.fill();
            } else {
              /* erased record */
              ctx.globalAlpha = 0.4 * flick;
              ctx.strokeStyle = GREY;
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.arc(px, py, Math.max(1.6, dot.r * 0.6), 0, 6.2832);
              ctx.stroke();
            }
          }
        }
      }
    }
    ctx.globalAlpha = 1;

    /* --- propagation wavefront --- */
    if (st.made && st.waveT >= 0 && st.waveT < 1.25 && !rm) {
      const wr = rmin + (rmax - rmin) * Math.min(1, st.waveT);
      ctx.globalAlpha = 0.35 * (1 - st.waveT / 1.25);
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, wr, wr * squash, 0, 0, 6.2832);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    /* --- the event core: two slits, photon through the left --- */
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.arc(cx, cy, 40, 0, 6.2832);
    ctx.fill();
    ctx.globalAlpha = 1;

    slot(cx - 11, cy, 9, 24, AMBER, 0.9, AMBER, 0.9);
    pathArrow(cx - 11, cy, AMBER, 0.9);
    const ghost = rm ? 0.8 : 0.65 + 0.35 * Math.sin(st.time * 3.2);
    slot(cx + 11, cy, 9, 24, VIOLET, 0.5 * sh * ghost, sh > 0.02 ? VIOLET : FAINT, sh > 0.02 ? 0.8 * sh : 0.5);
    if (sh > 0.02) pathArrow(cx + 11, cy, VIOLET, 0.7 * sh * ghost);

    /* re-mixing fringes between the two alternatives */
    if (sh > 0.02) {
      ctx.strokeStyle = VIOLET;
      ctx.lineWidth = 1.2;
      for (let k = 0; k < 4; k++) {
        const rr = 30 + k * 9;
        const osc = rm ? 0.7 : Math.abs(Math.sin(st.time * 2.6 + k * 1.3));
        ctx.globalAlpha = 0.38 * sh * osc;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rr, rr * 0.8, 0, 0, 6.2832);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      label('histories re-mixing', cx, cy + 66, VIOLET, Math.min(0.9, sh * 1.2), fs);
    }
    label('the event — photon through the left slit', cx, cy + 48, FAINT, sh > 0.02 ? 0.55 : 0.9, fs);

    /* --- consensus meter --- */
    const mx = W - meterW + 18;
    const my0 = 44;
    const my1 = H - 60;
    const mh = my1 - my0;
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = FAINT;
    ctx.lineWidth = 1;
    roundedRect(mx, my0, 16, mh, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (conf !== null) {
      const fill = Math.max(0.02, conf) * (mh - 4);
      const mix = clamp01((0.5 - conf) * 2); /* amber while confident, violet as it fails */
      const color = mix < 0.5 ? AMBER : VIOLET;
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = color;
      roundedRect(mx + 2, my1 - 2 - fill, 12, fill, 5);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    label('consensus', mx + 8, my0 - 16, GREY, 0.9, fs - 1);
    label(conf === null ? '—' : Math.round(conf * 100) + '%', mx + 8, my1 + 18, conf === null ? FAINT : INK, 0.9, fs + 1);

    /* --- DOM text --- */
    const rd = 'consensus: ' + (conf === null ? '—' : Math.round(conf * 100) + '%');
    if (rd !== lastReadout && readout) {
      lastReadout = rd;
      readout.textContent = rd;
    }
    let stText;
    if (!st.made) {
      stText = 'No records yet — the event has happened, but nothing else knows it.';
    } else if (st.waveT < 1 && !rm) {
      stText = 'Copies of the event are spreading into the environment…';
    } else if (!st.injected) {
      stText = 'Records everywhere: the history is redundantly written.';
    } else if (conf > 0.97) {
      stText = 'Majority reconstruction perfect — the past is still written everywhere.';
    } else if (conf > 0.35) {
      stText = 'Records degrading — the reconstruction of the history is weakening.';
    } else {
      stText = 'The distinguishing records are nearly gone — the alternative histories can interfere again.';
    }
    if (stText !== lastStatus && status) {
      lastStatus = stText;
      status.textContent = stText;
    }
  }

  /* ---------- controls ---------- */

  function makeRecords() {
    if (st.made) return;
    st.made = true;
    st.waveT = rm ? 2 : 0;
    btnRecord.disabled = true;
    btnNoise.disabled = false;
    if (rm) draw();
  }

  function injectNoise() {
    if (!st.made) return;
    st.injected = true;
    st.f = Number(slider.value) / 100;
    if (rm) draw();
  }

  function reset() {
    st.made = false;
    st.injected = false;
    st.waveT = -1;
    btnRecord.disabled = false;
    btnNoise.disabled = true;
    if (rm) draw();
  }

  btnRecord.addEventListener('click', makeRecords);
  btnNoise.addEventListener('click', injectNoise);
  btnReset.addEventListener('click', reset);
  slider.addEventListener('input', () => {
    sliderVal.textContent = slider.value + '%';
    if (st.injected) {
      st.f = Number(slider.value) / 100;
      if (rm) draw();
    }
  });

  /* ---------- sizing ---------- */

  let resizeQueued = false;
  function resize() {
    resizeQueued = false;
    const w = Math.max(300, stage.clientWidth || 760);
    const h = Math.round(Math.max(340, Math.min(540, w * 0.52)));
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
    st.time += dt;
    if (st.made && st.waveT >= 0 && st.waveT < 1.3) st.waveT = Math.min(1.3, st.waveT + dt * 0.85);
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
}
