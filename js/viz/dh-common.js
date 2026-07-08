/* dh-common.js — shared helpers for the Deutsch–Hayden (information-flow) aids.
 *
 * Zero-library DOM/SVG/KaTeX helpers plus a reusable time-diagram renderer for
 * the three remade figures (Bell gate, EPR, teleportation). Descriptor math is
 * done by the sibling engine dh-quantum.js — nothing here is faked.
 */

export const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- DOM ---------- */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null) continue;
    if (k === "class") el.className = v;
    else if (k === "style") el.style.cssText = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  for (const c of children) append(el, c);
  return el;
}
function append(el, c) {
  if (c == null || c === false) return;
  if (Array.isArray(c)) return c.forEach((x) => append(el, x));
  el.append(c.nodeType ? c : document.createTextNode(String(c)));
}

const SVG_NS = "http://www.w3.org/2000/svg";
export function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
  for (const c of children) if (c != null) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}

/* ---------- KaTeX ---------- */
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
export function texSpan(src) {
  return tex(h("span", { class: "dh-live-tex" }), src);
}

export function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/* ---------- generic control row ---------- */
export function button(label, onClick, opts = {}) {
  const b = h("button", { class: "dh-btn", type: "button" }, label);
  b.addEventListener("click", () => onClick(b));
  if (opts.pressed != null) b.setAttribute("aria-pressed", String(!!opts.pressed));
  return b;
}

/* ---------- time-diagram figure renderer ----------
 *
 * spec = {
 *   cols:   [{ id, label, wire:1|2, x }],     // qubit wires, left→right
 *   ticks:  N,                                 // t = 0 .. N (bottom→top)
 *   region: { at, aLabel, bLabel } | null,     // vertical divider between cols
 *   gates:  [{ tick, kind:'box'|'cnot', on:[id], label?, control?, target?, region? }],
 *   arrows: true,
 * }
 * The renderer draws once; call setNow(tick) to move the accent line and mark
 * which gates have fired (tick <= now).
 */
export function timeDiagram(spec) {
  const pad = { top: 26, bottom: 30, left: 26, right: 40 };
  const tickH = spec.tickH || 46;
  const height = pad.top + pad.bottom + spec.ticks * tickH;
  const width = spec.width || 460;
  const yOf = (t) => pad.top + (spec.ticks - t) * tickH;
  const colById = new Map(spec.cols.map((c) => [c.id, c]));

  const svg = s("svg", { viewBox: `0 0 ${width} ${height}`, role: "img",
    "aria-label": spec.aria || "Quantum network diagram" });

  // tick lines + labels
  for (let t = 0; t <= spec.ticks; t++) {
    const y = yOf(t);
    svg.append(s("line", { class: "tick-line", x1: pad.left, y1: y, x2: width - pad.right + 24, y2: y }));
    svg.append(s("text", { class: "tick-label", x: width - pad.right + 28, y: y + 4, "text-anchor": "start" }, `t=${t}`));
  }

  // region divider
  if (spec.region) {
    const x = spec.region.at;
    svg.append(s("line", { class: "region-divider", x1: x, y1: pad.top - 14, x2: x, y2: height - pad.bottom + 6 }));
    svg.append(s("text", { class: "region-label", x: x - 22, y: pad.top - 4 }, spec.region.aLabel || "A"));
    svg.append(s("text", { class: "region-label", x: x + 22, y: pad.top - 4 }, spec.region.bLabel || "B"));
  }

  // wires
  const wireEls = new Map();
  for (const c of spec.cols) {
    const w = s("line", { class: `wire q${c.wire || 1}`, x1: c.x, y1: yOf(0), x2: c.x, y2: yOf(spec.ticks) });
    wireEls.set(c.id, w);
    svg.append(w);
    if (spec.arrows !== false) {
      const ay = yOf(spec.ticks);
      svg.append(s("path", { class: `wire q${c.wire || 1}`, d: `M ${c.x - 5} ${ay + 7} L ${c.x} ${ay - 2} L ${c.x + 5} ${ay + 7} Z`,
        fill: cssVar(c.wire === 2 ? "--qubit-2" : "--qubit-1", "#4fc1e9"), stroke: "none" }));
    }
    svg.append(s("text", { class: "qubit-label", x: c.x, y: yOf(0) + 20 }, c.label));
  }

  // gates
  const gateEls = [];
  spec.gates.forEach((g) => {
    const y = yOf(g.tick + 0.5); // fire between g.tick and g.tick+1; draw at midpoint
    let node;
    if (g.kind === "cnot") {
      const cx = colById.get(g.control).x, tx = colById.get(g.target).x;
      const group = s("g", { class: "gate-cnot" });
      group.append(s("line", { class: "cnot-line", x1: cx, y1: y, x2: tx, y2: y }));
      group.append(s("circle", { class: "cnot-dot", cx, cy: y, r: 4.5 }));
      group.append(s("circle", { class: "cnot-plus", cx: tx, cy: y, r: 8, fill: "none" }));
      group.append(s("line", { class: "cnot-plus", x1: tx - 8, y1: y, x2: tx + 8, y2: y }));
      group.append(s("line", { class: "cnot-plus", x1: tx, y1: y - 8, x2: tx, y2: y + 8 }));
      node = group;
    } else {
      const xs = g.on.map((id) => colById.get(id).x);
      const x0 = Math.min(...xs), x1 = Math.max(...xs);
      const bw = (x1 - x0) + 34, bx = x0 - 17;
      const group = s("g");
      group.append(s("rect", { class: "gate-box", x: bx, y: y - 13, width: bw, height: 26, rx: 6 }));
      group.append(s("text", { class: "gate-label", x: (x0 + x1) / 2, y: y + 4.5 }, g.label || "G"));
      node = group;
    }
    gateEls.push({ node, tick: g.tick });
    svg.append(node);
  });

  // now-line: an amber sweep (a record being written as time advances), with an
  // additive-style soft glow layer behind it (no box-shadow; SVG blur halo).
  const nowGlow = s("line", { class: "now-glow", x1: pad.left - 4, y1: yOf(0), x2: width - pad.right + 24, y2: yOf(0) });
  const now = s("line", { class: "now-line", x1: pad.left - 4, y1: yOf(0), x2: width - pad.right + 24, y2: yOf(0) });
  svg.append(nowGlow, now);

  function setNow(t) {
    now.setAttribute("y1", yOf(t));
    now.setAttribute("y2", yOf(t));
    nowGlow.setAttribute("y1", yOf(t));
    nowGlow.setAttribute("y2", yOf(t));
    for (const ge of gateEls) {
      const fired = ge.tick < t; // gate fires taking t -> t+1, so done once now > tick
      const box = ge.node.querySelector(".gate-box");
      if (box) box.classList.toggle("active", ge.tick === t - 1 || ge.tick === t);
      ge.node.style.opacity = ge.tick <= t ? "1" : "0.28";
      ge.node.classList.toggle("gate-fired", fired);
    }
  }
  setNow(0);

  return { svg, setNow, yOf, width, height, colById };
}

/* ---------- descriptor readout card ----------
 * Renders a qubit's triple q_a=(qx,qy,qz) as live TeX (Pauli decomposition) plus
 * status tags. `prev` (optional) is the same qubit's triple one step earlier, so
 * we can highlight which components just changed.
 */
export function qCard(name, colorVar) {
  const card = h("div", { class: "dh-qcard" });
  card.style.setProperty("--qc", `var(${colorVar})`);
  const head = h("span", { class: "dh-qname" }, name);
  const tags = h("span", { class: "dh-tags" });
  const rows = {};
  for (const comp of ["x", "y", "z"]) {
    const nm = h("span", { class: "dh-comp-name" });
    tex(nm, `\\hat q_{${comp}}`);
    const body = h("span", { class: "dh-comp-body dh-live-tex" });
    const row = h("div", { class: "dh-comp-row" }, nm, document.createTextNode(" = "), body);
    rows[comp] = { row, body };
    card.append();
  }
  card.append(h("div", {}, head, tags));
  for (const comp of ["x", "y", "z"]) card.append(rows[comp].row);
  return {
    el: card,
    setTags(list) {
      tags.textContent = "";
      for (const t of list) tags.append(h("span", { class: `dh-tag ${t.cls}` }, t.text));
    },
    setComp(comp, texSrc, changed) {
      tex(rows[comp].body, texSrc);
      rows[comp].row.classList.toggle("dh-changed", !!changed);
    },
  };
}

/* format an expectation vector nicely */
export function fmtNum(v) {
  const r = Math.round(v * 1000) / 1000;
  if (Math.abs(r) < 1e-6) return "0";
  return String(r);
}

/* ---------- signature-move helpers (delegate to kit.js) ---------- */
import { diffChars, makeBadge as kitBadge, makeCallout as kitCallout } from "./kit.js";

/* The provable "money shot": render a char-by-char diff of two descriptor
 * texts and count the differences, inside a dh-styled panel. */
export function moneyShot(before, after, { label = "characters" } = {}) {
  const { el, diffCount, total } = diffChars(before, after, { label });
  return { el: h("div", { class: "dh-diff" }, el), diffCount, total };
}
export const makeBadge = kitBadge;
export const makeCallout = kitCallout;

/* Stable, diff-friendly plain-text signature of a qubit's whole descriptor
 * triple (Pauli decomposition rendered as text). Two networks agree here iff
 * their qubit-a descriptors are bit-for-bit equal — the basis of the money
 * shots. Needs pauliDecompose passed in (avoids a hard import cycle). */
const _SIG = ["1", "σx", "σy", "σz"];
const _trim = (v) => String(Math.round(v * 1000) / 1000);
function _termsPlain(terms) {
  if (!terms.length) return "0";
  const near = (v, x) => Math.abs(v - x) < 1e-6;
  return terms.map((t) => {
    const { re, im } = t.coef;
    let c;
    if (near(im, 0)) c = near(re, 1) ? "+" : near(re, -1) ? "−" : (re >= 0 ? "+" : "−") + _trim(Math.abs(re));
    else if (near(re, 0)) c = near(im, 1) ? "+i" : near(im, -1) ? "−i" : (im >= 0 ? "+" : "−") + _trim(Math.abs(im)) + "i";
    else c = `+(${_trim(re)}${im >= 0 ? "+" : "−"}${_trim(Math.abs(im))}i)`;
    const body = t.labels.every((sv) => sv === 0) ? "1" : t.labels.map((sv) => _SIG[sv]).join("⊗");
    return c + body;
  }).join(" ");
}
export function descPlain(net, a, n, pauliDecompose) {
  return ["x", "y", "z"].map((comp) =>
    `q${comp} = ${_termsPlain(pauliDecompose(net.q[a][comp], n))}`).join("\n");
}

/* A semantic-colour legend row (amber = information, cyan = active/observers,
 * violet = entanglement / locally inaccessible). Pass a subset of keys. */
export function semanticLegend(items) {
  const MAP = {
    info: { cls: "chip--info", text: "information / records" },
    active: { cls: "chip--active", text: "qubit / active / observer" },
    ent: { cls: "chip--ent", text: "entanglement / locally inaccessible" },
  };
  return h("div", { class: "dh-legend" },
    ...items.map((k) => h("span", { class: `chip ${MAP[k].cls}` }, MAP[k].text)));
}

/* ---------- step controller (prev / next / play) ---------- */
export function stepper(nSteps, onStep, labels) {
  let cur = 0;
  const label = h("span", { class: "dh-value" });
  let timer = null;
  const set = (i) => {
    cur = Math.max(0, Math.min(nSteps - 1, i));
    label.textContent = labels ? labels[cur] : `step ${cur}`;
    onStep(cur);
    prev.disabled = cur === 0;
    next.disabled = cur === nSteps - 1;
    if (cur === nSteps - 1 && timer) stopPlay();
  };
  const prev = button("‹ back", () => set(cur - 1));
  const next = button("step ›", () => set(cur + 1));
  const playBtn = button("play", () => timer ? stopPlay() : startPlay());
  function startPlay() {
    if (REDUCED) { set(nSteps - 1); return; }
    if (cur === nSteps - 1) set(0);
    playBtn.classList.add("dh-btn-active"); playBtn.textContent = "pause";
    timer = setInterval(() => set(cur + 1), 1200);
  }
  function stopPlay() {
    clearInterval(timer); timer = null;
    playBtn.classList.remove("dh-btn-active"); playBtn.textContent = "play";
  }
  const bar = h("div", { class: "dh-controls" }, prev, next, playBtn,
    button("reset", () => { stopPlay(); set(0); }), label);
  set(0);
  return { bar, set, get: () => cur };
}

/* ---------- descriptor panel: one qCard per qubit ---------- */
export function descriptorPanel(names, colorVars) {
  const cards = names.map((nm, i) => qCard(nm, colorVars[i] || "--edge-strong"));
  const el = h("div", { class: "dh-readout" }, ...cards.map((c) => c.el));
  const prev = names.map(() => ({ x: "", y: "", z: "" }));
  return {
    el,
    /* rows: [{ x, y, z, tags:[{cls,text}] }] — texByComp strings */
    update(rows) {
      rows.forEach((r, i) => {
        for (const comp of ["x", "y", "z"]) {
          const changed = prev[i][comp] !== r[comp];
          cards[i].setComp(comp, r[comp], changed && prev[i][comp] !== "");
          prev[i][comp] = r[comp];
        }
        cards[i].setTags(r.tags || []);
      });
    },
    reset() { prev.forEach((p) => { p.x = p.y = p.z = ""; }); },
  };
}
