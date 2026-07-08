/* supp-lib.js — tiny shared helpers for the foundations-page (supp-*) widgets.
 * No default export; this is not a viz module itself. */

export const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

export const C = () => ({
  q1: cssVar("--qubit-1", "#4fc1e9"),
  q2: cssVar("--qubit-2", "#ed6a9c"),
  branchA: cssVar("--branch-a", "#7ede8a"),
  branchB: cssVar("--branch-b", "#b48cf2"),
  gold: cssVar("--accessible-info", "#f2c14e"),
  blue: cssVar("--locally-inaccessible-info", "#5b7fd4"),
  accent: cssVar("--accent", "#d9a441"),
  ink: cssVar("--ink", "#e8e6df"),
  inkMuted: cssVar("--ink-muted", "#a8a89f"),
  inkFaint: cssVar("--ink-faint", "#6b6f7c"),
  edge: cssVar("--edge", "#232a3a"),
  edgeStrong: cssVar("--edge-strong", "#34405a"),
  bgInset: cssVar("--bg-inset", "#0d1119"),
  bgPanel: cssVar("--bg-panel", "#151a27"),
});

/* DOM builder: h("button.supp-btn", { onclick: f, "aria-pressed": "true" }, "Label") */
export function h(spec, attrs = {}, ...children) {
  const [tag, ...classes] = spec.split(".");
  const el = document.createElement(tag || "div");
  if (classes.length) el.className = classes.join(" ");
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "html") el.innerHTML = v;
    else if (v !== null && v !== undefined) el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined) continue;
    el.append(c.nodeType ? c : document.createTextNode(c));
  }
  return el;
}

const SVG_NS = "http://www.w3.org/2000/svg";
export function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== null && v !== undefined) el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined) continue;
    el.append(c.nodeType ? c : document.createTextNode(c));
  }
  return el;
}

/* Render TeX into an element via the vendored KaTeX; degrade to plain text. */
export function tex(el, src, display = false) {
  if (window.katex) {
    try {
      window.katex.render(src, el, { displayMode: display, throwOnError: false, strict: "ignore" });
      return el;
    } catch (_) { /* fall through */ }
  }
  el.textContent = src;
  return el;
}

export function texSpan(src, cls = "") {
  const el = document.createElement("span");
  if (cls) el.className = cls;
  return tex(el, src);
}

/* Hi-DPI canvas that fills its container width at a given aspect ratio.
   onResize(w, h) is called after each resize with CSS-pixel dimensions. */
export function fitCanvas(canvas, host, aspect, onResize) {
  const ctx = canvas.getContext("2d");
  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(280, host.clientWidth - 2);
    const hgt = Math.round(w * aspect);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hgt * dpr);
    canvas.style.height = hgt + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (onResize) onResize(w, hgt);
  }
  size();
  if ("ResizeObserver" in window) {
    let last = host.clientWidth;
    new ResizeObserver(() => {
      if (host.clientWidth !== last) { last = host.clientWidth; size(); }
    }).observe(host);
  }
  return ctx;
}

/* Run cb(t) each animation frame while the element is on-screen and the tab
   is visible. Returns a controller with .stop(). */
export function whileVisible(el, cb) {
  let running = false;
  let visible = true;
  let raf = 0;
  const loop = (now) => {
    if (!running) return;
    cb(now);
    raf = requestAnimationFrame(loop);
  };
  const set = (on) => {
    if (on && !running) { running = true; raf = requestAnimationFrame(loop); }
    else if (!on && running) { running = false; cancelAnimationFrame(raf); }
  };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      set(visible && !document.hidden);
    }).observe(el);
  } else {
    set(true);
  }
  document.addEventListener("visibilitychange", () => set(visible && !document.hidden));
  return { stop: () => set(false), resume: () => set(visible && !document.hidden) };
}
