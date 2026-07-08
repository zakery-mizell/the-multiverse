/* kit.js — shared visualization primitives for the multiverse site.
 *
 * Encodes the reference site's FIVE signature moves as reusable helpers so any
 * figure adopts the same craft:
 *   1. the provable "money shot"      → diffChars()
 *   2. never-exactly-zero readouts    → makeReadout() + fmtSci()
 *   3. emergent, not prebaked         → (physics lives in each module; kit gives honest floors)
 *   4. one structure, re-slicing      → (kit keeps colour/state helpers pure)
 *   5. semantic colour + self-label   → info()/branch()/entangle(), makeBadge(), makeCallout()
 *
 * Extends and re-exports supp-lib.js conventions (h, s, tex, texSpan,
 * fitCanvas, whileVisible, cssVar, REDUCED) so a module can import everything
 * from one place. Additive-glow helpers give the no-shadow "glow" look.
 */

export { h, s, tex, texSpan, fitCanvas, whileVisible, cssVar, REDUCED } from "./supp-lib.js";
import { cssVar, h } from "./supp-lib.js";

/* ---------- Semantic colour getters (fixed meanings, from CSS tokens) ---------- */

/** Amber — information / records / "locally accessible". */
export const info = () => cssVar("--amber", "#ffc36b");
/** Cyan — branches / universes / observers / active state. */
export const branch = () => cssVar("--cyan", "#6fd3ff");
/** Violet — entanglement / interference / "locally inaccessible". */
export const entangle = () => cssVar("--violet", "#b48cff");
/** Neutral inks, keyed to the shared tokens. */
export const inks = () => ({
  ink: cssVar("--ink", "#e8eaf2"),
  dim: cssVar("--ink-dim", "#98a0b5"),
  faint: cssVar("--ink-faint", "#5c6478"),
  line: cssVar("--line", "rgba(232,234,242,0.08)"),
  bg0: cssVar("--bg-0", "#05060a"),
  bg1: cssVar("--bg-1", "#0b0e17"),
  bg2: cssVar("--bg-2", "#121627"),
});
/** All three semantic accents as {info, branch, entangle}. */
export const palette = () => ({ info: info(), branch: branch(), entangle: entangle() });

/* ---------- Colour utilities ---------- */

/** Turn "#rrggbb" (or an already-rgba() string) into "rgba(r,g,b,a)". */
export function rgba(color, alpha) {
  const c = String(color).trim();
  if (c[0] === "#") {
    const n = c.length === 4
      ? c.slice(1).split("").map((x) => parseInt(x + x, 16))
      : [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    return `rgba(${n[0]},${n[1]},${n[2]},${alpha})`;
  }
  if (c.startsWith("rgb")) return c.replace(/rgba?\(([^)]+)\)/, (_, inner) => {
    const p = inner.split(",").map((x) => x.trim()).slice(0, 3);
    return `rgba(${p.join(",")},${alpha})`;
  });
  return c;
}

/* ---------- Additive-glow canvas helpers (the no-shadow glow look) ---------- */

/** Stroke a path with an additive glow: a wide faint pass + a bright core. */
export function glowStroke(ctx, color, { width = 1.5, glow = 6, alpha = 0.9 } = {}, path) {
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // halo pass
  ctx.strokeStyle = rgba(color, alpha * 0.22);
  ctx.lineWidth = width + glow;
  ctx.beginPath(); path(ctx); ctx.stroke();
  // core pass
  ctx.strokeStyle = rgba(color, alpha);
  ctx.lineWidth = width;
  ctx.beginPath(); path(ctx); ctx.stroke();
  ctx.globalCompositeOperation = prev;
}

/** Fill a glowing dot/disc via additive blending (radial falloff, no shadow). */
export function glowDot(ctx, x, y, r, color, alpha = 0.9) {
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter";
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.5, rgba(color, alpha * 0.35));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = prev;
}

/** Draw a soft additive halo (fill at alpha*0.08, ring stroke at full alpha). */
export function halo(ctx, x, y, r, color, alpha = 1) {
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = rgba(color, alpha * 0.08);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = rgba(color, alpha);
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.globalCompositeOperation = prev;
}

/* ---------- Number formatting: honest, never-exactly-zero ---------- */

const SUP = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³",
  "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
/** Render an exponent as Unicode superscript, e.g. -3 → "⁻³". */
export function superscript(n) { return String(n).split("").map((c) => SUP[c] || c).join(""); }

/** Format a small positive value as "m.mm×10⁻ᵏ" (crisp scientific notation). */
export function fmtSci(value, sig = 1) {
  const v = Math.abs(value);
  if (v === 0) return "0";
  const exp = Math.floor(Math.log10(v));
  const mant = v / Math.pow(10, exp);
  return `${mant.toFixed(sig)}×10${superscript(exp)}`;
}

/* ---------- Live-readout factory ---------- */

/** A tabular-nums readout whose displayed value has an HONEST FLOOR — a decaying
 *  quantity is shown as e.g. "1.1×10⁻³" and never allowed to print exactly 0.
 *  Returns { el, set(value) }. `format` maps a number → string; `floor` clamps.
 */
export function makeReadout({ label = "", floor = 2e-6, format = fmtSci, minWidth = "7ch" } = {}) {
  const val = h("span.readout-value", { style: `min-width:${minWidth};display:inline-block;text-align:right` });
  val.style.fontVariantNumeric = "tabular-nums";
  const el = h("span.live-readout", {},
    label ? h("span.readout-label", { style: "color:var(--ink-faint);margin-right:.5em" }, label) : null,
    val);
  return {
    el,
    set(value) {
      const clamped = Number.isFinite(value) ? Math.max(floor, value) : floor;
      val.textContent = format(clamped);
    },
  };
}

/* ---------- Ghost numeral ---------- */

/** A giant faint display-serif numeral to sit behind a title (decorative). */
export function ghostNumeral(text, extraStyle = "") {
  return h("span.ghost-numeral", {
    "aria-hidden": "true",
    style: `font-size:clamp(4rem,14vw,9rem);${extraStyle}`,
  }, text);
}

/* ---------- State badge / callout factories (recolour to the palette) ---------- */

const KIND = { info: "badge--info", branch: "badge--branch", entangle: "badge--entangle" };

/** A pill state-badge that recolours to a semantic kind; returns { el, set(text, kind) }. */
export function makeBadge(text = "", kind = "branch") {
  const el = h(`span.badge.${KIND[kind] || KIND.branch}`, {}, text);
  return {
    el,
    set(newText, newKind) {
      if (newText != null) el.textContent = newText;
      if (newKind) el.className = `badge ${KIND[newKind] || KIND.branch}`;
    },
  };
}

/** A self-labeling interpretation callout (e.g. "AN INTERPRETATION"), left-bar in a semantic colour. */
export function makeCallout(label, body, kind = "entangle") {
  const c = kind === "info" ? "var(--amber)" : kind === "branch" ? "var(--cyan)" : "var(--violet)";
  const wash = kind === "info" ? "var(--amber-wash)" : kind === "branch" ? "var(--cyan-wash)" : "var(--violet-wash)";
  return h("div.callout", { style: `--callout-c:${c};--callout-wash:${wash}` },
    label ? h("span.callout-label", {}, label) : null,
    typeof body === "string" ? document.createTextNode(body) : body);
}

/* ---------- Char-level string diff — the "provable money shot" ---------- */

/** Render a char-by-char diff of two strings into a mono panel and count the
 *  differences, e.g. "Bit-for-bit identical: 0 of 152 characters differ."
 *  Differing chars are highlighted violet (inaccessible/changed).
 *  Returns { el, diffCount, total }.  This DEMONSTRATES an invariant in the
 *  DOM rather than asserting it in a caption.
 */
export function diffChars(before, after, { label = "characters" } = {}) {
  const a = String(before), b = String(after);
  const n = Math.max(a.length, b.length);
  let diff = 0;
  const row = h("code.diff-row", { style: "white-space:pre-wrap;font-family:var(--font-mono);font-size:.8rem;line-height:1.7;display:block" });
  for (let i = 0; i < n; i++) {
    const ca = a[i] ?? "", cb = b[i] ?? "";
    const same = ca === cb;
    if (!same) diff++;
    row.append(h("span", {
      style: same
        ? "color:var(--ink-dim)"
        : "color:var(--violet);background:var(--violet-wash);border-radius:2px",
    }, cb || ca || "∅"));
  }
  const verdict = diff === 0
    ? `Bit-for-bit identical: 0 of ${n} ${label} differ.`
    : `${diff} of ${n} ${label} differ.`;
  const el = h("div.diff-panel", {},
    row,
    h("p.diff-verdict", {
      style: `margin:.6em 0 0;font-family:var(--font-ui);font-size:.82rem;color:${diff === 0 ? "var(--cyan)" : "var(--violet)"}`,
    }, verdict));
  return { el, diffCount: diff, total: n };
}

/* ---------- Easing (reference curves) ---------- */

/** Cubic ease-in-out, for ~650ms pose/step tweens. */
export const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
/** Smoothstep, for colour crossfades and envelopes. */
export const smoothstep = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
/** Windowed alpha so annotations fade in/out without overlapping during a morph. */
export const windowAlpha = (t, a, b) => smoothstep((t - a) / b);
/** Frame-rate-robust exponential relaxation toward a target (k ≈ 2–6). */
export const relax = (value, target, dt, k) => value + (target - value) * Math.min(1, dt * k);
