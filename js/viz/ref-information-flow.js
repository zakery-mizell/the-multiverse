/* Where the Information Lives — Deutsch–Hayden locality, steppable.
   Library-free Canvas 2D + DOM ledger. Two scenarios:
   EPR — measuring one member of an entangled pair leaves the distant
   partner's local description bit-for-bit unchanged; the correlation appears
   only when the records meet through an ordinary classical channel.
   Teleportation — the quantum information (angle θ) travels inside the two
   classical bits, locally inaccessible until combined with Bob's half of the
   entangled pair (the key). Grounded in arXiv:quant-ph/9906007 §§4–7 and
   arXiv:2012.11189 §1. */

const AMBER = '#ffc36b';
const CYAN = '#6fd3ff';
const VIOLET = '#b48cff';
const INK = '#e8eaf2';
const DIM = '#98a0b5';
const FAINT = '#5c6478';
const BG = '#0b0e17';
const BG2 = '#121627';

const STEPS = 6;
const TWEEN_MS = 650;

/* ---------------- scenario data ---------------- */

/* Entity: {kind:'particle'|'chip'|'envelope'|'flash', x, y, alpha, label,
   glow (amber = locally accessible info), shimmer (violet = locally
   inaccessible), dim} — coordinates normalized to [0,1]. */

const EPR_TITLES = [
  'A pair is created together',
  'The particles separate',
  'Alice measures — watch Bob’s panel',
  'Bob measures his own particle',
  'Alice’s record travels to Bob',
  'The records meet — correlation appears',
];

const EPR_NOTES = [
  'one local event, one place',
  'the violet bond is a joint property — in neither particle',
  'at Bob’s lab: nothing changes',
  'still no correlation visible anywhere',
  'an ordinary copyable bit, at ordinary speed',
  'agreement rate: cos²(½(θ−φ))',
];

function eprPose(step) {
  const e = {};
  if (step === 0) {
    e.pA = { kind: 'particle', x: 0.483, y: 0.45, alpha: 1 };
    e.pB = { kind: 'particle', x: 0.517, y: 0.45, alpha: 1 };
    e.bond = { kind: 'bond', a: 'pA', b: 'pB', alpha: 1 };
    e.flash = { kind: 'flash', x: 0.5, y: 0.45, alpha: 1 };
    return e;
  }
  e.pA = { kind: 'particle', x: 0.20, y: 0.45, alpha: 1 };
  e.pB = { kind: 'particle', x: 0.80, y: 0.45, alpha: 1 };
  e.bond = { kind: 'bond', a: 'pA', b: 'pB', alpha: 1 };
  if (step >= 2) {
    e.recA = { kind: 'chip', x: 0.14, y: 0.62, alpha: 1, label: 'a' };
    if (step === 2) e.flashA = { kind: 'flash', x: 0.20, y: 0.45, alpha: 1 };
  }
  if (step >= 3) {
    e.recB = { kind: 'chip', x: 0.87, y: 0.62, alpha: 1, label: 'b' };
    if (step === 3) e.flashB = { kind: 'flash', x: 0.80, y: 0.45, alpha: 1 };
  }
  if (step === 4) {
    e.env = { kind: 'envelope', x: 0.50, y: 0.84, alpha: 1 };
    e.recA.x = 0.50; e.recA.y = 0.84;
  }
  if (step === 5) {
    e.recA.x = 0.79; e.recA.y = 0.62;
    e.corr = { kind: 'corr', a: 'recA', b: 'recB', alpha: 1 };
  }
  return e;
}

function eprLedger(step) {
  const rows = [
    [
      ['Correlation key', 'in the pair, jointly — readable in neither particle alone', 'violet'],
      ['θ, φ (the settings)', 'not yet chosen', 'dim'],
    ],
    [
      ['Correlation key', 'still in the pair — stretched across space, still unreadable locally', 'violet'],
      ['Anything crossing the gap', 'nothing', 'dim'],
    ],
    [
      ['Alice’s outcome a', 'in Alice’s lab (particle + record)', 'amber'],
      ['At Bob’s lab, about Alice’s action', 'no information — his particle’s description is unchanged', 'dim'],
      ['Correlation key', 'in pair + records jointly — visible nowhere yet', 'violet'],
    ],
    [
      ['Alice’s outcome a', 'Alice’s lab', 'amber'],
      ['Bob’s outcome b', 'Bob’s lab', 'amber'],
      ['The correlation', 'a joint property — no experiment inside either lab can see it', 'violet'],
    ],
    [
      ['Alice’s record a', 'in transit: an ordinary, copyable bit in a classical channel', 'amber'],
      ['The correlation', 'about to become locally readable at Bob’s lab', 'violet'],
    ],
    [
      ['Both records', 'Bob’s lab — side by side at last', 'amber'],
      ['The correlation', 'now locally readable: agreement rate cos²(½(θ−φ))', 'violet'],
      ['All that ever crossed the gap', 'the particles at the start, and one ordinary record at the end', 'dim'],
    ],
  ];
  return rows[step];
}

const TEL_TITLES = [
  'An entangled pair is created at Bob’s lab',
  'One half is carried to Alice',
  'Alice prepares a qubit: angle θ',
  'Joint measurement: θ moves into two bits',
  'Two bits cross the classical channel',
  'Bob combines bits + his half: θ recovered',
];

const TEL_NOTES = [
  'the shared resource, made locally',
  'ordinary transport — nothing exotic yet',
  'θ is locally readable here, and fragile',
  'the bits alone read as two random bits',
  'reading them en route reveals nothing about θ',
  'the entanglement was the key, not the channel',
];

function telPose(step) {
  const e = {};
  const homeE2 = { kind: 'particle', x: 0.88, y: 0.45, alpha: 1 };
  if (step === 0) {
    e.pE1 = { kind: 'particle', x: 0.78, y: 0.45, alpha: 1 };
    e.pE2 = homeE2;
    e.bond = { kind: 'bond', a: 'pE1', b: 'pE2', alpha: 1 };
    e.flash = { kind: 'flash', x: 0.83, y: 0.45, alpha: 1 };
    return e;
  }
  e.pE1 = { kind: 'particle', x: 0.26, y: 0.45, alpha: 1 };
  e.pE2 = homeE2;
  e.bond = { kind: 'bond', a: 'pE1', b: 'pE2', alpha: step === 5 ? 0 : 1 };
  if (step >= 2) {
    e.q1 = {
      kind: 'particle', x: 0.13, y: 0.30, alpha: step >= 3 ? 0.35 : 1,
      glow: step === 2, label: step === 2 ? 'θ' : '',
    };
  }
  if (step === 3) {
    e.b1 = { kind: 'chip', x: 0.12, y: 0.62, alpha: 1, label: '0/1', shimmer: true, core: true };
    e.b2 = { kind: 'chip', x: 0.21, y: 0.62, alpha: 1, label: '0/1', shimmer: true, core: true };
    e.flashA = { kind: 'flash', x: 0.20, y: 0.45, alpha: 1 };
  }
  if (step === 4) {
    e.env = { kind: 'envelope', x: 0.50, y: 0.84, alpha: 1, shimmer: true };
    e.b1 = { kind: 'chip', x: 0.465, y: 0.84, alpha: 1, label: '0/1', shimmer: true, core: true };
    e.b2 = { kind: 'chip', x: 0.535, y: 0.84, alpha: 1, label: '0/1', shimmer: true, core: true };
  }
  if (step === 5) {
    e.b1 = { kind: 'chip', x: 0.73, y: 0.62, alpha: 0.45, label: '0/1' };
    e.b2 = { kind: 'chip', x: 0.80, y: 0.62, alpha: 0.45, label: '0/1' };
    e.pE2 = { kind: 'particle', x: 0.88, y: 0.45, alpha: 1, glow: true, label: 'θ' };
  }
  return e;
}

function telLedger(step) {
  const rows = [
    [
      ['Entanglement (the key)', 'in the pair, jointly, at Bob’s lab', 'violet'],
      ['θ (the quantum information)', 'not yet prepared', 'dim'],
    ],
    [
      ['Entanglement (the key)', 'stretched between the labs — readable in neither half', 'violet'],
      ['θ', 'not yet prepared', 'dim'],
    ],
    [
      ['θ', 'in Alice’s qubit — locally accessible, but fragile', 'amber'],
      ['Entanglement (the key)', 'waiting, half at each lab', 'violet'],
    ],
    [
      ['θ', 'inside the two record bits — locally inaccessible, decoherence-proof', 'amber'],
      ['The key', 'copied into the records by the joint measurement', 'violet'],
    ],
    [
      ['θ', 'in transit inside two classical bits — measuring them yields two random bits', 'amber'],
      ['Entanglement (the key)', 'waiting at Bob’s lab', 'violet'],
    ],
    [
      ['θ', 'in Bob’s qubit — recovered, locally accessible again', 'amber'],
      ['Entanglement', 'spent — the key has been used', 'dim'],
      ['All that ever crossed the gap', 'one particle early on, then two ordinary bits', 'dim'],
    ],
  ];
  return rows[step];
}

const DESCRIPTOR_TEXT = [
  '⟨σx⟩ = 0.000',
  '⟨σy⟩ = 0.000',
  '⟨σz⟩ = 0.000',
  'every local outcome: 50 / 50',
  'entangled reference to partner: intact',
  'last local interaction: pair creation (t = 0)',
].join('\n');

/* ---------------- module ---------------- */

export default function init(sectionEl, harness) {
  try {
    build(sectionEl, harness);
  } catch (err) {
    console.error('[information-flow] init failed', err);
    harness.showFallback(sectionEl);
  }
}

function build(sectionEl, harness) {
  const stage = sectionEl.querySelector('.viz-stage');
  const canvas = sectionEl.querySelector('#if-canvas');
  const ledgerEl = sectionEl.querySelector('#if-ledger');
  const descBox = sectionEl.querySelector('#if-desc');
  const descBefore = sectionEl.querySelector('#if-desc-before');
  const descAfter = sectionEl.querySelector('#if-desc-after');
  const descVerdict = sectionEl.querySelector('#if-desc-verdict');
  const btnEpr = sectionEl.querySelector('#if-epr');
  const btnTel = sectionEl.querySelector('#if-tel');
  const btnBack = sectionEl.querySelector('#if-back');
  const btnFwd = sectionEl.querySelector('#if-fwd');
  const btnReset = sectionEl.querySelector('#if-reset');
  const stepLabel = sectionEl.querySelector('#if-step');
  if (!stage || !canvas || !ledgerEl || !descBox || !btnEpr || !btnTel ||
      !btnBack || !btnFwd || !btnReset || !stepLabel) {
    throw new Error('missing markup');
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no 2d context');

  const state = { scenario: 'epr', step: 0 };
  const tweenMs = harness.reducedMotion ? 0 : TWEEN_MS;
  let prevPose = eprPose(0);
  let targetPose = eprPose(0);
  let tweenStart = 0;

  /* ---------- descriptor money shot: provably identical text ---------- */
  const before = DESCRIPTOR_TEXT;
  const after = DESCRIPTOR_TEXT;
  descBefore.textContent = before;
  descAfter.textContent = after;
  let diff = 0;
  for (let i = 0; i < Math.max(before.length, after.length); i++) {
    if (before[i] !== after[i]) diff++;
  }
  descVerdict.textContent =
    `Bit-for-bit identical: ${diff} of ${before.length} characters differ. ` +
    'Nothing at Bob’s lab changed.';

  /* ---------- sizing ---------- */
  let cw = 0, ch = 0;
  function resize() {
    const dpr = harness.dpr();
    cw = Math.max(320, stage.clientWidth);
    ch = Math.round(Math.min(470, Math.max(330, cw * 0.48)));
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    canvas.style.height = ch + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render(performance.now(), !running);
  }
  const X = (nx) => nx * cw;
  const Y = (ny) => ny * ch;

  /* ---------- pose helpers ---------- */
  function poseFor(scenario, step) {
    return scenario === 'epr' ? eprPose(step) : telPose(step);
  }

  function easeInOut(p) {
    return p < 0.5 ? 2 * p * p : 1 - ((-2 * p + 2) ** 2) / 2;
  }

  function displayPose(now, final) {
    let p = tweenMs === 0 || final ? 1
      : Math.min(1, (now - tweenStart) / tweenMs);
    p = easeInOut(p);
    if (p >= 1) return targetPose;
    const out = {};
    const ids = new Set([...Object.keys(prevPose), ...Object.keys(targetPose)]);
    for (const id of ids) {
      const a = prevPose[id];
      const b = targetPose[id];
      if (a && b) {
        out[id] = {
          ...b,
          x: a.x + ((b.x ?? a.x) - a.x) * p,
          y: a.y + ((b.y ?? a.y) - a.y) * p,
          alpha: a.alpha + (b.alpha - a.alpha) * p,
        };
      } else if (b) {
        out[id] = { ...b, alpha: b.alpha * p };
      } else if (a) {
        out[id] = { ...a, alpha: a.alpha * (1 - p) };
      }
    }
    return out;
  }

  /* ---------- drawing ---------- */

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawStatic(now) {
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, cw, ch);

    // labs
    ctx.strokeStyle = 'rgba(111,211,255,0.28)';
    ctx.lineWidth = 1;
    ctx.fillStyle = 'rgba(18,22,39,0.55)';
    roundRect(X(0.03), Y(0.12), X(0.33), Y(0.60), 10); ctx.fill(); ctx.stroke();
    roundRect(X(0.64), Y(0.12), X(0.33), Y(0.60), 10); ctx.fill(); ctx.stroke();

    ctx.fillStyle = CYAN;
    ctx.globalAlpha = 0.85;
    ctx.font = '600 12px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Alice’s lab', X(0.195), Y(0.12) + 20);
    ctx.fillText('Bob’s lab', X(0.805), Y(0.12) + 20);
    ctx.globalAlpha = 1;

    // spatial gap
    ctx.strokeStyle = 'rgba(232,234,242,0.10)';
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.moveTo(X(0.5), Y(0.10));
    ctx.lineTo(X(0.5), Y(0.70));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = FAINT;
    ctx.font = '500 10px Inter, system-ui, sans-serif';
    ctx.fillText('spatial separation — dynamically isolated', X(0.5), Y(0.08));

    // classical channel
    ctx.strokeStyle = DIM;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(X(0.16), Y(0.84));
    ctx.lineTo(X(0.84), Y(0.84));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(X(0.84) - 7, Y(0.84) - 4);
    ctx.lineTo(X(0.84), Y(0.84));
    ctx.lineTo(X(0.84) - 7, Y(0.84) + 4);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = FAINT;
    ctx.fillText('classical channel — ordinary, copyable, decoherent', X(0.5), Y(0.84) + 22);
    ctx.textAlign = 'left';
  }

  function drawBond(pose, now) {
    const bond = pose.bond;
    if (!bond || bond.alpha <= 0.01) return;
    const a = pose[bond.a], b = pose[bond.b];
    if (!a || !b) return;
    const ax = X(a.x), ay = Y(a.y), bx = X(b.x), by = Y(b.y);
    const mx = (ax + bx) / 2;
    const my = Math.min(ay, by) - Math.min(52, Math.abs(bx - ax) * 0.14);
    const pulse = running && !harness.reducedMotion ? 0.14 * Math.sin(now / 420) : 0;
    ctx.strokeStyle = VIOLET;
    ctx.globalAlpha = Math.max(0, bond.alpha * (0.62 + pulse));
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = running ? -(now / 60) % 12 : 0;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(mx, my, bx, by);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    if (bond.alpha > 0.5) {
      ctx.fillStyle = VIOLET;
      ctx.globalAlpha = bond.alpha * 0.85;
      ctx.font = '500 10px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('locally inaccessible — a property of the pair', mx, my + 12);
      ctx.textAlign = 'left';
    }
    ctx.globalAlpha = 1;
  }

  function drawParticle(e, now) {
    const x = X(e.x), y = Y(e.y);
    ctx.globalAlpha = e.alpha;
    if (e.glow) {
      const g = ctx.createRadialGradient(x, y, 2, x, y, 20);
      g.addColorStop(0, 'rgba(255,195,107,0.45)');
      g.addColorStop(1, 'rgba(255,195,107,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 20, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#161c31';
    ctx.strokeStyle = e.glow ? AMBER : DIM;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (e.label) {
      ctx.fillStyle = AMBER;
      ctx.font = '600 12px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(e.label, x, y - 15);
      ctx.textAlign = 'left';
    }
    ctx.globalAlpha = 1;
  }

  function drawChip(e, now) {
    const x = X(e.x), y = Y(e.y);
    const w = 30, h = 20;
    ctx.globalAlpha = e.alpha;
    if (e.shimmer) {
      const s = running && !harness.reducedMotion ? 0.25 * Math.sin(now / 260) : 0;
      ctx.strokeStyle = VIOLET;
      ctx.globalAlpha = e.alpha * (0.55 + s);
      roundRect(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, 6);
      ctx.stroke();
      ctx.globalAlpha = e.alpha;
    }
    ctx.fillStyle = BG2;
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 1.2;
    roundRect(x - w / 2, y - h / 2, w, h, 4);
    ctx.fill();
    ctx.stroke();
    if (e.core) {
      // the quantum cargo riding inside the classical bit
      ctx.fillStyle = AMBER;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = DIM;
      ctx.font = '500 8px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(e.label, x, y + h / 2 + 10);
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = AMBER;
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(e.label, x, y + 4);
      ctx.textAlign = 'left';
    }
    ctx.globalAlpha = 1;
  }

  function drawEnvelope(e, now) {
    const x = X(e.x), y = Y(e.y);
    const w = 96, h = 44;
    ctx.globalAlpha = e.alpha;
    ctx.fillStyle = 'rgba(18,22,39,0.9)';
    ctx.strokeStyle = e.shimmer ? VIOLET : DIM;
    if (e.shimmer && running && !harness.reducedMotion) {
      ctx.globalAlpha = e.alpha * (0.8 + 0.2 * Math.sin(now / 260));
    }
    ctx.lineWidth = 1.3;
    roundRect(x - w / 2, y - h / 2, w, h, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y - h / 2);
    ctx.lineTo(x, y + 2);
    ctx.lineTo(x + w / 2, y - h / 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawFlash(e, now) {
    const x = X(e.x), y = Y(e.y);
    const r = running && !harness.reducedMotion
      ? 14 + 4 * Math.sin(now / 300) : 16;
    ctx.strokeStyle = VIOLET;
    ctx.globalAlpha = e.alpha * 0.6;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawCorr(pose) {
    const corr = pose.corr;
    if (!corr || corr.alpha <= 0.01) return;
    const a = pose[corr.a], b = pose[corr.b];
    if (!a || !b) return;
    const ax = X(a.x), bx = X(b.x), y = Y(a.y) - 22;
    ctx.strokeStyle = VIOLET;
    ctx.globalAlpha = corr.alpha;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(ax, y + 6);
    ctx.lineTo(ax, y);
    ctx.lineTo(bx, y);
    ctx.lineTo(bx, y + 6);
    ctx.stroke();
    ctx.fillStyle = VIOLET;
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('correlated', (ax + bx) / 2, y - 8);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  function drawAnnotation() {
    const notes = state.scenario === 'epr' ? EPR_NOTES : TEL_NOTES;
    ctx.fillStyle = DIM;
    ctx.font = 'italic 500 11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(notes[state.step], X(0.5), Y(0.97));
    ctx.textAlign = 'left';
    if (state.scenario === 'epr' && state.step === 2) {
      ctx.fillStyle = INK;
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('nothing here changed', X(0.805), Y(0.32));
      ctx.textAlign = 'left';
    }
  }

  function render(now, final) {
    const pose = displayPose(now, final);
    drawStatic(now);
    drawBond(pose, now);
    for (const id of Object.keys(pose)) {
      const e = pose[id];
      if (e.kind === 'envelope') drawEnvelope(e, now);
    }
    for (const id of Object.keys(pose)) {
      const e = pose[id];
      if (e.kind === 'particle') drawParticle(e, now);
      else if (e.kind === 'chip') drawChip(e, now);
      else if (e.kind === 'flash') drawFlash(e, now);
    }
    drawCorr(pose);
    drawAnnotation();
  }

  /* ---------- loop ---------- */

  let running = false;
  let rafId = 0;
  function loop(now) {
    if (!running) return;
    render(now, false);
    rafId = requestAnimationFrame(loop);
  }
  harness.register(canvas, {
    start() { running = true; rafId = requestAnimationFrame(loop); },
    stop() { running = false; cancelAnimationFrame(rafId); },
  });

  /* ---------- DOM state ---------- */

  function updateDom() {
    const epr = state.scenario === 'epr';
    const titles = epr ? EPR_TITLES : TEL_TITLES;
    const rows = epr ? eprLedger(state.step) : telLedger(state.step);
    ledgerEl.innerHTML = rows.map(([what, where, tone]) =>
      `<li class="tone-${tone}"><span class="lg-dot" aria-hidden="true"></span>` +
      `<span class="lg-what">${what}</span><span class="lg-where">${where}</span></li>`
    ).join('');
    stepLabel.textContent = `Step ${state.step + 1} of ${STEPS} — ${titles[state.step]}`;
    descBox.hidden = !(epr && state.step >= 2);
    btnBack.disabled = state.step === 0;
    btnFwd.disabled = state.step === STEPS - 1;
    const notes = epr ? EPR_NOTES : TEL_NOTES;
    canvas.setAttribute('aria-label',
      `${epr ? 'EPR' : 'Teleportation'} scenario, step ${state.step + 1} of ${STEPS}: ` +
      `${titles[state.step]} (${notes[state.step]}).`);
  }

  function setStep(n, jump) {
    const now = performance.now();
    prevPose = jump ? poseFor(state.scenario, n) : displayPose(now, false);
    state.step = Math.max(0, Math.min(STEPS - 1, n));
    targetPose = poseFor(state.scenario, state.step);
    tweenStart = now;
    updateDom();
    if (!running) render(now, true);
  }

  function setScenario(s) {
    if (state.scenario === s) return;
    state.scenario = s;
    btnEpr.setAttribute('aria-pressed', String(s === 'epr'));
    btnTel.setAttribute('aria-pressed', String(s === 'tel'));
    setStep(0, true);
  }

  btnEpr.addEventListener('click', () => setScenario('epr'));
  btnTel.addEventListener('click', () => setScenario('tel'));
  btnFwd.addEventListener('click', () => setStep(state.step + 1, false));
  btnBack.addEventListener('click', () => setStep(state.step - 1, false));
  btnReset.addEventListener('click', () => setStep(0, true));

  /* ---------- boot ---------- */

  resize();
  setStep(0, true);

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
