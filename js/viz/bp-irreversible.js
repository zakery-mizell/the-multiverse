/* bp-irreversible.js — §4 "Why the everyday world looks single".
 *
 * A wave of differentiation spreads from a central event. As its radius grows it
 * "infects" successively more of the environment — photons, air molecules, dust
 * — each drawn as a dot that flips to a glowing amber record the moment the
 * front reaches it. Ahead of the front the world is still single; behind it, it
 * has branched.
 *
 * The load-bearing quantity is the RECORD COUNT: how many environmental copies
 * would have to be un-made to reverse the split. It is computed LIVE from the
 * wave state, not scripted:
 *
 *     N(R) = n · (4/3)π R³        (records within radius R; n = copy density)
 *
 * chosen so N = 1 at the detector and climbs past 10²³ by the time the front
 * reaches the Earth and the Moon — a runaway that is the real reason an outcome
 * feels final. A badge flips PRACTICALLY REVERSIBLE (few records, cyan) →
 * IRREVERSIBLE IN PRACTICE (amber) once N crosses a threshold.
 *
 * Everett/Deutsch framing: decoherence's relentless copying does not destroy the
 * many-worlds structure — "constant environmental monitoring… is, if anything,
 * what pins it in place." The single classical world we see is one branch of
 * that decoherence-stabilised ensemble.
 *
 * Signature moves: (2) never-exactly-zero, honest sci-notation readout;
 * (3) emergent — the count is integrated from the front's radius, guarded so it
 * can only be the volume it has actually reached; (5) semantic colour (amber =
 * records, cyan = still-single) + a state badge.
 */

import {
  h, rgba, glowStroke, glowDot, halo, fmtSci,
  makeReadout, makeBadge, makeCallout,
  info, branch, inks, easeInOut,
} from "./kit.js";

const R0 = 0.05;                 // detector scale (m) — p = 0
const RMAX = 3.84e8;             // Moon distance (m) — p = 1
const RATIO = RMAX / R0;         // 7.68e9
const DENSITY = 1 / ((4 / 3) * Math.PI * R0 * R0 * R0); // n so N(R0) = 1 record
const THRESHOLD = 1e9;           // records beyond which reversal is hopeless

// named shells the front sweeps through (metres)
const SHELLS = [
  { r: R0, name: "detector" },
  { r: 3, name: "lab wall" },
  { r: 30, name: "the building" },
  { r: 1e4, name: "the atmosphere" },
  { r: 6.37e6, name: "the Earth" },
  { r: RMAX, name: "the Moon" },
];

export default function init(host, harness) {
  const rm = harness ? harness.reducedMotion : false;
  const dpr = () => (harness ? harness.dpr() : Math.min(window.devicePixelRatio || 1, 2));
  const K = inks();

  // ---- apparatus -----------------------------------------------------------
  const stage = h("div.viz-stage", {
    role: "img",
    "aria-label":
      "A wave of differentiation spreading from a central event, turning environment dots into amber records as it reaches them, with a live count of records that would have to be un-copied to reverse the split.",
  });
  const canvas = document.createElement("canvas");
  stage.append(canvas);
  const ctx = canvas.getContext("2d");
  host.append(stage);

  host.append(h("p.viz-hint", {},
    "Drag the wave outward (or use the slider / release it at light-speed) and watch the record count run away past anything that could ever be un-copied."));

  // ---- state ---------------------------------------------------------------
  const state = { p: 0.06, playing: false, target: 0.06 };

  // deterministic environment dots (photons / molecules / dust)
  const dots = [];
  let seed = 0x9e3779b9;
  const rand = () => {
    seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x1) >>> 0;
    seed = (Math.imul(seed ^ (seed >>> 13), 0x297a2d39) + 0x1) >>> 0;
    return ((seed ^ (seed >>> 16)) >>> 0) / 4294967296;
  };
  const TYPES = [
    { kind: "photon", rad: 1.4 },
    { kind: "molecule", rad: 2.1 },
    { kind: "dust", rad: 2.9 },
  ];
  for (let i = 0; i < 620; i++) {
    // area-weighted radius so density is uniform across the disk
    const rr = Math.sqrt(rand());
    const ang = rand() * Math.PI * 2;
    const t = TYPES[(rand() * 3) | 0];
    dots.push({ rr, ang, jitter: 0.6 + rand() * 0.8, type: t, tw: rand() * Math.PI * 2 });
  }

  // ---- physics (computed from wave state) ----------------------------------
  const physR = (p) => R0 * Math.pow(RATIO, p);                 // metres
  const records = (p) => DENSITY * (4 / 3) * Math.PI * Math.pow(physR(p), 3); // N(R)
  const shellP = (r) => Math.log(r / R0) / Math.log(RATIO);     // p at radius r

  // ---- controls ------------------------------------------------------------
  const bigRead = makeReadout({ label: "records to un-copy:", floor: 1, minWidth: "11ch", format: fmtCount });
  const radRead = makeReadout({ label: "front radius:", floor: R0, minWidth: "9ch", format: (v) => fmtSci(v, 1) + " m" });
  const badge = makeBadge("PRACTICALLY REVERSIBLE", "branch");

  const slider = h("input", {
    type: "range", min: "0", max: "1", step: "0.001", value: String(state.p),
    "aria-label": "wave radius", style: "width:180px;vertical-align:middle",
  });
  slider.addEventListener("input", () => {
    state.playing = false; syncPlay();
    state.p = state.target = parseFloat(slider.value);
    if (!running) draw();
  });

  const playBtn = h("button", { type: "button", "aria-pressed": "false",
    onclick: () => {
      if (state.p >= 0.999) { state.p = state.target = 0.001; }
      state.playing = !state.playing;
      if (state.playing) state.target = 1;
      syncPlay();
      kick();
    },
  }, "▶ release (spread at c)");

  const resetBtn = h("button", { type: "button",
    onclick: () => { state.playing = false; state.p = state.target = 0.001; syncPlay(); slider.value = "0.001"; if (!running) draw(); note0(); },
  }, "reset");

  function syncPlay() {
    playBtn.setAttribute("aria-pressed", String(state.playing));
    playBtn.textContent = state.playing ? "❚❚ pause" : "▶ release (spread at c)";
  }

  const noteEl = h("p", { "aria-live": "polite",
    style: `font-family:var(--font-ui);font-size:.84rem;color:${K.dim};margin:.7rem 0 0;max-width:62ch;min-height:2.4em` });
  function note0() { noteEl.innerHTML = "Just a handful of records — in principle you could still gather them all back and recombine the branches."; }
  note0();

  host.append(
    h("div.viz-controls", {},
      h("span.ctl-group", {}, playBtn),
      h("label", { style: `color:${K.dim}` }, "push the wave", slider),
      h("span.ctl-group", {}, resetBtn),
      h("span.ctl-group", {}, badge.el),
    ),
    h("div", { style: "display:flex;flex-wrap:wrap;gap:1.4rem;align-items:baseline;margin-top:.6rem;font-size:1.02rem" },
      bigRead.el, radRead.el),
    noteEl,
    makeCallout("EVERETT / DEUTSCH",
      "This is Deutsch's twist on decoherence: the relentless copying does not destroy the multiverse — “constant environmental monitoring… is, if anything, what pins it in place.” It makes the worlds sharp and stable, and makes going back a practical impossibility. The world you see is “the branch from inside which we are looking.”",
      "info"),
  );

  // ---- sizing --------------------------------------------------------------
  let W = 0, H = 0, cx = 0, cy = 0, maxR = 0;
  function resize() {
    const d = dpr();
    const w = Math.max(280, stage.clientWidth);
    const hgt = Math.round(Math.min(520, Math.max(380, w * 0.72)));
    canvas.width = Math.round(w * d); canvas.height = Math.round(hgt * d);
    canvas.style.width = w + "px"; canvas.style.height = hgt + "px";
    ctx.setTransform(d, 0, 0, d, 0, 0);
    W = w; H = hgt; cx = W / 2; cy = H * 0.5; maxR = Math.min(W, H) * 0.46;
    draw();
  }
  let queued = false;
  if ("ResizeObserver" in window) {
    new ResizeObserver(() => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; resize(); }); } }).observe(stage);
  }

  // ---- pointer drag pushes the wave ---------------------------------------
  let dragging = false;
  const setFromPointer = (e) => {
    const rect = canvas.getBoundingClientRect();
    const dx = (e.clientX - rect.left) - cx, dy = (e.clientY - rect.top) - cy;
    const d = Math.hypot(dx, dy);
    state.playing = false; syncPlay();
    state.p = state.target = Math.max(0.001, Math.min(1, d / maxR));
    slider.value = String(state.p);
    if (!running) draw();
  };
  canvas.addEventListener("pointerdown", (e) => { dragging = true; canvas.setPointerCapture(e.pointerId); setFromPointer(e); });
  canvas.addEventListener("pointermove", (e) => { if (dragging) setFromPointer(e); });
  canvas.addEventListener("pointerup", (e) => { dragging = false; try { canvas.releasePointerCapture(e.pointerId); } catch (_) {} });

  // ---- draw ----------------------------------------------------------------
  let twPhase = 0;
  function draw() {
    if (!W || !H) return;
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(W, H) * 0.7);
    g.addColorStop(0, K.bg1); g.addColorStop(1, K.bg0);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    const Rc = state.p * maxR;      // canvas radius of the front
    const N = records(state.p);

    // branched region wash (behind the front)
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const wash = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(2, Rc));
    wash.addColorStop(0, rgba(info(), 0.14));
    wash.addColorStop(1, rgba(info(), 0.02));
    ctx.fillStyle = wash;
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, Rc), 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // named shell rings + labels
    ctx.textAlign = "left";
    for (const sh of SHELLS) {
      const pr = shellP(sh.r) * maxR;
      if (pr < 4 || pr > maxR + 1) continue;
      const passed = Rc >= pr - 0.5;
      ctx.strokeStyle = rgba(passed ? info() : K.faint, passed ? 0.32 : 0.5);
      ctx.setLineDash(passed ? [] : [3, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, pr, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = rgba(passed ? info() : K.faint, passed ? 0.85 : 0.7);
      ctx.font = "500 9px var(--font-ui, system-ui)";
      ctx.fillText(sh.name, cx + pr * 0.70, cy - pr * 0.70);
    }

    // environment dots
    twPhase += 0.05;
    for (const dt of dots) {
      const dr = dt.rr * maxR;
      const x = cx + Math.cos(dt.ang) * dr, y = cy + Math.sin(dt.ang) * dr;
      const reached = Rc >= dr;
      if (reached) {
        const tw = 0.75 + 0.25 * Math.sin(twPhase * dt.jitter + dt.tw);
        glowDot(ctx, x, y, dt.type.rad + 1.5, info(), 0.7 * tw);
      } else {
        ctx.fillStyle = rgba(branch(), 0.28);
        ctx.beginPath(); ctx.arc(x, y, dt.type.rad * 0.7, 0, Math.PI * 2); ctx.fill();
      }
    }

    // the wavefront ring
    if (Rc > 2) {
      glowStroke(ctx, info(), { width: 2.4, glow: 12, alpha: 0.9 }, (c) => c.arc(cx, cy, Rc, 0, Math.PI * 2));
    }

    // central event
    halo(ctx, cx, cy, 16, info(), 0.9);
    glowDot(ctx, cx, cy, 9, info(), 1);
    ctx.fillStyle = K.ink;
    ctx.font = "600 10px var(--font-ui, system-ui)";
    ctx.textAlign = "center";
    ctx.fillText("the event", cx, cy - 22);

    // ahead-of-front hint
    if (Rc < maxR - 8) {
      ctx.fillStyle = rgba(branch(), 0.6);
      ctx.font = "500 10px var(--font-ui, system-ui)";
      ctx.fillText("still single ahead of the front", cx, cy + maxR + 2 > H - 6 ? H - 6 : cy + maxR - 2);
    }

    // readouts + badge
    bigRead.set(N);
    radRead.set(physR(state.p));
    updateBadge(N);
  }

  let lastRegime = null;
  function updateBadge(N) {
    const irreversible = N >= THRESHOLD;
    if (irreversible && lastRegime !== "irr") {
      badge.set("IRREVERSIBLE IN PRACTICE", "info");
      lastRegime = "irr";
    } else if (!irreversible && lastRegime !== "rev") {
      badge.set("PRACTICALLY REVERSIBLE", "branch");
      lastRegime = "rev";
    }
    // narrate the regime + which shell we've reached
    let reached = SHELLS[0];
    for (const sh of SHELLS) if (physR(state.p) >= sh.r * 0.999) reached = sh;
    if (irreversible) {
      noteEl.innerHTML = `The front has reached <strong>${reached.name}</strong>. To reverse the split you would now have to un-copy the outcome from <strong>${fmtCount(N)}</strong> photons, molecules and specks of dust at once — <span style="color:${info()}">practically impossible</span>. That runaway, not a law of collapse, is why the outcome feels final.`;
    } else {
      noteEl.innerHTML = `The front has reached <strong>${reached.name}</strong>: about ${fmtCount(N)} records so far. Few enough that, in principle, they could still be gathered back — so the branches could still recombine.`;
    }
  }

  // ---- loop + kick ---------------------------------------------------------
  let running = false, raf = 0, last = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (state.playing) {
      // ease p toward the target (spreading front)
      state.target = 1;
      state.p += (0.001 + (state.target - state.p) * 0.9) * dt * 1.6 + dt * 0.14;
      if (state.p >= 1) { state.p = 1; state.playing = false; syncPlay(); }
      slider.value = String(state.p);
    }
    draw();
    if (running) raf = requestAnimationFrame(frame);
  }
  let kickRaf = 0, kickUntil = 0;
  function kick() {
    if (running) return;
    kickUntil = performance.now() + 4000;
    if (!kickRaf) {
      let prev = performance.now();
      const step = (now) => {
        const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
        if (state.playing) {
          state.p += dt * 0.16 + (1 - state.p) * dt * 0.9;
          if (state.p >= 1) { state.p = 1; state.playing = false; syncPlay(); }
          slider.value = String(state.p);
        }
        draw();
        if (now < kickUntil && !running && state.playing) kickRaf = requestAnimationFrame(step);
        else { kickRaf = 0; }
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

  resize();
  if (rm) draw();
  void easeInOut;
}

function fmtCount(v) {
  if (v < 1) return "1";
  if (v < 1e4) return Math.round(v).toLocaleString("en-US");
  return fmtSci(v, 2);
}
