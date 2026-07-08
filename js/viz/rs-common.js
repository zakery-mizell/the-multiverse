/* rs-common.js — shared helpers for the relative-states page aids.
 * Zero-library: small complex-matrix toolkit, KaTeX helpers, DOM helpers.
 */

export const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/* ---------- DOM helpers ---------- */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") el.className = v;
    else if (k === "style") el.style.cssText = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  for (const c of children) {
    if (c == null) continue;
    el.append(c.nodeType ? c : document.createTextNode(c));
  }
  return el;
}

const SVG_NS = "http://www.w3.org/2000/svg";
export function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const c of children) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}

/* Render TeX into an element (vendored KaTeX; degrade to source text). */
export function tex(el, src, display = false) {
  if (window.katex) {
    window.katex.render(src, el, { displayMode: display, throwOnError: false, strict: "ignore" });
  } else {
    el.textContent = src;
  }
  return el;
}
export function texSpan(src, cls = "") {
  const el = document.createElement("span");
  if (cls) el.className = cls;
  return tex(el, src);
}

/* ---------- complex numbers as [re, im] ---------- */
export const C = (re, im = 0) => [re, im];
export const cadd = (a, b) => [a[0] + b[0], a[1] + b[1]];
export const cmul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
export const cconj = (a) => [a[0], -a[1]];

/* ---------- complex matrices (arrays of rows of [re,im]) ---------- */
export function mmul(A, B) {
  const n = A.length, m = B[0].length, k = B.length, R = [];
  for (let i = 0; i < n; i++) {
    const row = [];
    for (let j = 0; j < m; j++) {
      let sum = [0, 0];
      for (let p = 0; p < k; p++) sum = cadd(sum, cmul(A[i][p], B[p][j]));
      row.push(sum);
    }
    R.push(row);
  }
  return R;
}
export function madd(A, B) {
  return A.map((row, i) => row.map((c, j) => cadd(c, B[i][j])));
}
export function mscale(A, c) {
  const cc = Array.isArray(c) ? c : C(c);
  return A.map((row) => row.map((x) => cmul(x, cc)));
}
export function dagger(A) {
  const n = A.length, m = A[0].length, R = [];
  for (let j = 0; j < m; j++) R.push(A.map((row) => cconj(row[j])));
  return R;
}
export function kron(A, B) {
  const an = A.length, am = A[0].length, bn = B.length, bm = B[0].length;
  const R = [];
  for (let i = 0; i < an * bn; i++) {
    const row = [];
    for (let j = 0; j < am * bm; j++) {
      row.push(cmul(A[Math.floor(i / bn)][Math.floor(j / bm)], B[i % bn][j % bm]));
    }
    R.push(row);
  }
  return R;
}
export function ident(n) {
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => C(i === j ? 1 : 0)));
}

export const I2 = ident(2);
export const SX = [[C(0), C(1)], [C(1), C(0)]];
export const SY = [[C(0), C(0, -1)], [C(0, 1), C(0)]];
export const SZ = [[C(1), C(0)], [C(0), C(-1)]];
export const HAD = mscale([[C(1), C(1)], [C(1), C(-1)]], Math.SQRT1_2);

/* ⟨ψ|A|ψ⟩ for a real-valued expectation (returns the real part). */
export function expval(psi, A) {
  let re = 0;
  for (let i = 0; i < A.length; i++) {
    for (let j = 0; j < A.length; j++) {
      // conj(psi_i) * A_ij * psi_j
      const t = cmul(cconj(psi[i]), cmul(A[i][j], psi[j]));
      re += t[0];
    }
  }
  return re;
}

/* Pretty-print a complex entry with tidy exact-looking values. */
export function fmtC([re, im]) {
  const f = (x) => {
    const r = Math.round(x * 1000) / 1000;
    if (Math.abs(r) < 1e-9) return null;
    if (Math.abs(Math.abs(r) - Math.SQRT1_2) < 1e-6) return (r < 0 ? "-" : "") + ".71";
    return String(r).replace("0.", ".");
  };
  const rs = f(re), is = f(im);
  if (rs === null && is === null) return "0";
  if (is === null) return rs;
  const ii = (is === "1" ? "" : is === "-1" ? "-" : is) + "i";
  if (rs === null) return ii;
  return rs + (is.startsWith("-") ? "" : "+") + ii;
}

/* Build a 4x4 matrix grid element. classFn(i, j, entry) may return an extra class. */
export function matrixGrid(M, classFn) {
  const g = h("div", { class: "rs-matrix", role: "img" });
  for (let i = 0; i < M.length; i++) {
    for (let j = 0; j < M[i].length; j++) {
      const txt = fmtC(M[i][j]);
      const cell = h("span", {}, txt);
      if (txt === "0") cell.classList.add("rs-zero");
      const extra = classFn && classFn(i, j, M[i][j]);
      if (extra) cell.classList.add(extra);
      g.append(cell);
    }
  }
  return g;
}
export function updateMatrixGrid(g, M, classFn) {
  const cells = g.children;
  let k = 0;
  for (let i = 0; i < M.length; i++) {
    for (let j = 0; j < M[i].length; j++) {
      const cell = cells[k++];
      const txt = fmtC(M[i][j]);
      cell.textContent = txt;
      cell.className = txt === "0" ? "rs-zero" : "";
      const extra = classFn && classFn(i, j, M[i][j]);
      if (extra) cell.classList.add(extra);
    }
  }
}

/* Labelled matrix (label rendered as TeX). */
export function matWrap(labelTex, grid) {
  const lab = h("div", { class: "rs-mat-label" });
  tex(lab, labelTex);
  return h("div", { class: "rs-mat-wrap" }, grid, lab);
}

/* ---------- provable "money-shot" helpers ---------- */

/* Count how many entries of two complex matrices are equal (to tol), and the
 * total. Used to DEMONSTRATE an invariant (e.g. (q̂rel)² = P̂) in the DOM
 * rather than asserting it in a caption. Returns { equal, total }. */
export function matEqualCount(A, B, tol = 1e-9) {
  let equal = 0, total = 0;
  for (let i = 0; i < A.length; i++) {
    for (let j = 0; j < A[i].length; j++) {
      total++;
      const a = A[i][j], b = B[i][j];
      if (Math.abs(a[0] - b[0]) < tol && Math.abs(a[1] - b[1]) < tol) equal++;
    }
  }
  return { equal, total };
}

/* A ✓/≠ verdict line. ok → cyan "verified"; !ok → violet "differs". */
export function verdictLine(ok, text) {
  return h("div", { class: "rs-verdict " + (ok ? "rs-ok" : "rs-bad") }, text);
}

/* Superscript scientific notation for a small positive value, e.g. 1.1×10⁻³.
 * Honest floor: never prints exactly 0. */
const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
export function fmtSci(value, sig = 1, floor = 2e-6) {
  const v = Math.max(floor, Math.abs(value));
  const exp = Math.floor(Math.log10(v));
  const mant = v / Math.pow(10, exp);
  const sup = String(exp).split("").map((c) => SUP[c] ?? c).join("");
  return `${mant.toFixed(sig)}×10${sup}`;
}

/* Simple expectation-value meter row; returns {row, set}. value in [-1, 1]. */
export function meter(nameTex, color) {
  const name = h("span", { class: "rs-meter-name" });
  tex(name, nameTex);
  const fill = h("i");
  const track = h("span", { class: "rs-meter-track" }, fill);
  const val = h("span", { class: "rs-meter-val" }, "0");
  const row = h("div", { class: "rs-meter" }, name, track, val);
  if (color) row.style.setProperty("--meterc", color);
  const set = (v) => {
    const pct = Math.max(-1, Math.min(1, v)) * 50;
    fill.style.left = (pct < 0 ? 50 + pct : 50) + "%";
    fill.style.width = Math.abs(pct) + "%";
    val.textContent = (Math.round(v * 100) / 100).toString();
  };
  set(0);
  return { row, set };
}
