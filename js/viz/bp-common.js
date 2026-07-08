/* bp-common.js — shared 3D helpers for the "Big Picture" tour scenes (bp-*.js).
 *
 * Pure, dependency-light utilities that take a live THREE namespace (from
 * three-scene.js) and encode the site's craft: the no-shadow ADDITIVE-GLOW
 * look (glow sprites), crisp in-canvas Inter labels, pointer drag-orbit with a
 * slow idle auto-drift, a reduced-motion "kick" that renders a short burst
 * while otherwise paused, and a responsive stage scaffold that matches the
 * viz-panel DNA. Colours come from the shared semantic tokens via kit.js so
 * amber/cyan/violet keep their fixed meaning across every scene.
 *
 * Nothing here is decorative-only: every helper is load-bearing for scenes that
 * must reach vizState=ready, animate, respond to controls, and degrade to a
 * meaningful still under reduced motion / no-WebGL.
 */
import { h, cssVar } from "./supp-lib.js";
import { info, branch, entangle, inks } from "./kit.js";

export { h, cssVar, info, branch, entangle, inks };
export const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- seeded PRNG (mulberry32) — reproducible scenes ---------- */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- responsive stage + controls scaffold (viz-panel DNA) ---------- */
/* Builds a .viz-stage (with a width-driven height) and a .viz-controls row
 * inside the mount panel. Returns handles; the caller appends controls/legend.
 */
export function scaffold(el, { ratio = 0.58, minH = 360, maxH = 560, hint } = {}) {
  const stage = h("div.viz-stage");
  el.appendChild(stage);
  const sizeStage = () => {
    const w = Math.max(280, stage.clientWidth || el.clientWidth || 640);
    const hgt = Math.round(Math.min(maxH, Math.max(minH, w * ratio)));
    stage.style.height = hgt + "px";
  };
  sizeStage();
  if ("ResizeObserver" in window) {
    let last = -1;
    new ResizeObserver(() => {
      const w = stage.clientWidth || el.clientWidth;
      if (w !== last) { last = w; sizeStage(); }
    }).observe(el);
  }
  const controls = h("div.viz-controls");
  const hintEl = hint ? h("p.viz-hint", {}, hint) : null;
  return { stage, controls, hintEl, sizeStage };
}

/* ---------- additive glow sprite (the no-shadow "glow" look) ---------- */
let _glowTex = null, _glowThree = null;
export function glowTexture(THREE) {
  if (_glowTex && _glowThree === THREE) return _glowTex;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const g = cv.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.32, "rgba(255,255,255,0.55)");
  grd.addColorStop(0.7, "rgba(255,255,255,0.12)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  _glowTex = new THREE.CanvasTexture(cv);
  _glowThree = THREE;
  return _glowTex;
}

export function glowSprite(THREE, colorHex, size = 1, opacity = 0.7) {
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(THREE), color: colorHex, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, opacity,
  }));
  spr.scale.set(size, size, 1);
  return spr;
}

/* A round additive point texture for THREE.Points (glowy particles). */
let _dotTex = null, _dotThree = null;
export function dotTexture(THREE) {
  if (_dotTex && _dotThree === THREE) return _dotTex;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const g = cv.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.45, "rgba(255,255,255,0.6)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  _dotTex = new THREE.CanvasTexture(cv);
  _dotThree = THREE;
  return _dotTex;
}

/* ---------- crisp in-canvas Inter label (canvas-texture sprite) ---------- */
export function makeLabel(THREE, text, {
  color = "#e8eaf2", worldH = 0.26, weight = 600, px = 46, pad = 10,
  sub = null, subColor = "#98a0b5",
} = {}) {
  const scale = 2; // supersample for crispness
  const cv = document.createElement("canvas");
  let ctx = cv.getContext("2d");
  const font = `${weight} ${px * scale}px Inter, system-ui, -apple-system, sans-serif`;
  const subPx = px * 0.72;
  const subFont = `500 ${subPx * scale}px Inter, system-ui, sans-serif`;
  ctx.font = font;
  const w1 = ctx.measureText(text).width;
  ctx.font = subFont;
  const w2 = sub ? ctx.measureText(sub).width : 0;
  const w = Math.ceil(Math.max(w1, w2)) + pad * 2 * scale;
  const lineH = px * scale;
  const subH = sub ? subPx * scale * 1.25 : 0;
  const hgt = Math.ceil(lineH + subH + pad * scale);
  cv.width = w; cv.height = hgt;
  ctx = cv.getContext("2d");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, lineH / 2 + pad * 0.4 * scale);
  if (sub) {
    ctx.font = subFont;
    ctx.fillStyle = subColor;
    ctx.fillText(sub, w / 2, lineH + subH / 2);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, transparent: true, depthWrite: false, depthTest: false,
  }));
  spr.scale.set(worldH * (w / hgt), worldH, 1);
  spr.renderOrder = 20;
  spr.userData.aspect = w / hgt;
  return spr;
}

/* ---------- pointer drag-orbit + slow idle auto-drift ---------- */
/* Attaches to a DOM element and eases a target group's rotation. Returns a
 * controller whose tick(dt) is called each frame. `spin` is the idle drift in
 * rad/s (0 to disable); it pauses while dragging and under reduced motion.
 */
export function orbit(dragEl, group, {
  yaw = 0.5, pitch = 0.16, spin = 0.06, rm = false,
  minPitch = -1.05, maxPitch = 1.05,
} = {}) {
  let tYaw = yaw, tPitch = pitch, dragging = false, lx = 0, ly = 0, moved = 0;
  group.rotation.set(pitch, yaw, 0);
  dragEl.style.touchAction = "none";
  dragEl.style.cursor = "grab";
  const pt = (e) => (e.touches ? e.touches[0] : e);
  const down = (e) => {
    dragging = true; moved = 0;
    const p = pt(e); lx = p.clientX; ly = p.clientY;
    dragEl.style.cursor = "grabbing";
    try { dragEl.setPointerCapture?.(e.pointerId); } catch (_) {}
  };
  const move = (e) => {
    if (!dragging) return;
    const p = pt(e);
    const dx = p.clientX - lx, dy = p.clientY - ly;
    moved += Math.abs(dx) + Math.abs(dy);
    tYaw += dx * 0.008;
    tPitch = Math.max(minPitch, Math.min(maxPitch, tPitch + dy * 0.006));
    lx = p.clientX; ly = p.clientY;
  };
  const up = (e) => {
    dragging = false; dragEl.style.cursor = "grab";
    try { dragEl.releasePointerCapture?.(e.pointerId); } catch (_) {}
  };
  dragEl.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  return {
    get dragging() { return dragging; },
    get moved() { return moved; },
    setTarget(y, p) { if (y != null) tYaw = y; if (p != null) tPitch = p; },
    tick(dt) {
      if (spin && !dragging && !rm) tYaw += dt * spin;
      const k = rm ? 1 : Math.min(1, dt * 6);
      group.rotation.y += (tYaw - group.rotation.y) * k;
      group.rotation.x += (tPitch - group.rotation.x) * k;
    },
    dispose() {
      dragEl.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    },
  };
}

/* ---------- click-vs-drag detector on the canvas (for "fire here") ---------- */
export function onCanvasClick(dragEl, cb) {
  let sx = 0, sy = 0, st = 0;
  const down = (e) => { const p = e.touches ? e.touches[0] : e; sx = p.clientX; sy = p.clientY; st = performance.now(); };
  const up = (e) => {
    const p = e.changedTouches ? e.changedTouches[0] : e;
    const dist = Math.abs(p.clientX - sx) + Math.abs(p.clientY - sy);
    if (dist < 6 && performance.now() - st < 400) {
      const r = dragEl.getBoundingClientRect();
      cb((p.clientX - r.left) / r.width * 2 - 1, -((p.clientY - r.top) / r.height) * 2 + 1, e);
    }
  };
  dragEl.addEventListener("pointerdown", down);
  dragEl.addEventListener("pointerup", up);
  return () => { dragEl.removeEventListener("pointerdown", down); dragEl.removeEventListener("pointerup", up); };
}

/* ---------- reduced-motion "kick": render a short burst while paused ---------- */
/* createScene returns {start, stop, ...}. Under reduced motion the loop never
 * autoplays, so a control change would not show. kicker() briefly starts the
 * loop so an interaction's transition plays out, then stops. Harmless when the
 * scene is already running.
 */
export function kicker(scenePromise, rm, ms = 700) {
  let api = null, timer = 0;
  scenePromise.then((a) => { api = a; }).catch(() => {});
  return () => {
    if (!rm || !api) return;
    api.start();
    clearTimeout(timer);
    timer = setTimeout(() => api && api.stop(), ms);
  };
}

/* ---------- small semantic legend (reuses site .legend / .chip classes) ---------- */
export function legend(items) {
  const el = h("div.legend");
  for (const [kind, text] of items) el.appendChild(h(`span.chip.chip--${kind}`, {}, text));
  return el;
}

/* ---------- utility easings ---------- */
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth01 = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export const smoothstep = (e0, e1, x) => smooth01((x - e0) / (e1 - e0));
export const lerp = (a, b, t) => a + (b - a) * t;

/* Fibonacci sphere directions (evenly-spread points on a unit sphere). */
export function fibSphere(n, out = []) {
  const gold = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1 || 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const th = gold * i;
    out.push([Math.cos(th) * r, y, Math.sin(th) * r]);
  }
  return out;
}
