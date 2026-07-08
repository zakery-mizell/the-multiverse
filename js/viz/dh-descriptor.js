/* dh-descriptor.js — Interactive 1: the qubit descriptor triple q_a(t)=(qx,qy,qz)
 * as the LOCAL carrier of a qubit's whole reality (§2).
 *
 * A fresh n-qubit network in the standard Heisenberg state |0…0⟩. Pick a qubit;
 * see its triple in the clean-slot tensor form (eq. 5), its live Bloch readout
 * ⟨q⟩ (everything a local measurement can reveal, eq. 6). Then flip a qubit with
 * not — and a PROVABLE money shot appears: a bystander qubit's whole descriptor
 * is diffed character-by-character before vs after, and 0 of N characters
 * differ. Einstein's criterion, demonstrated in the DOM rather than asserted.
 * All matrices are real, live from the dh-quantum engine.
 */
import { makeNetwork, gateNot, pauliDecompose, termsToTex, blochVector } from "./dh-quantum.js";
import { h, s, cssVar, button, fmtNum, qCard, moneyShot, makeBadge, semanticLegend } from "./dh-common.js";

/* ---- plain-text descriptor signature (stable, diff-friendly) ---- */
const SIG = ["1", "σx", "σy", "σz"];
const trim = (v) => String(Math.round(v * 1000) / 1000);
function termsPlain(terms) {
  if (!terms.length) return "0";
  const near = (v, x) => Math.abs(v - x) < 1e-6;
  return terms.map((t) => {
    const { re, im } = t.coef;
    let c;
    if (near(im, 0)) c = near(re, 1) ? "+" : near(re, -1) ? "−" : (re >= 0 ? "+" : "−") + trim(Math.abs(re));
    else if (near(re, 0)) c = near(im, 1) ? "+i" : near(im, -1) ? "−i" : (im >= 0 ? "+" : "−") + trim(Math.abs(im)) + "i";
    else c = `+(${trim(re)}${im >= 0 ? "+" : "−"}${trim(Math.abs(im))}i)`;
    const body = t.labels.every((sv) => sv === 0) ? "1" : t.labels.map((sv) => SIG[sv]).join("⊗");
    return c + body;
  }).join(" ");
}
function descText(net, a, n) {
  return ["x", "y", "z"].map((comp) =>
    `q${comp} = ${termsPlain(pauliDecompose(net.q[a][comp], n))}`).join("\n");
}

export default function init(el) {
  let n = 2;
  let pick = 0;
  let net = makeNetwork(n);
  const flips = new Array(6).fill(false);

  const root = h("div", { class: "dh-desc-aid" });
  el.append(root);

  // --- controls ---
  const nSel = h("select", { class: "dh-select" },
    ...[1, 2, 3].map((k) => h("option", { value: String(k), ...(k === n ? { selected: "selected" } : {}) }, `${k} qubit${k > 1 ? "s" : ""}`)));
  nSel.addEventListener("change", () => { n = +nSel.value; reset(); });

  const pickWrap = h("span", { class: "dh-pick" });
  const controls = h("div", { class: "dh-controls" },
    h("label", {}, "network ", nSel),
    h("label", {}, "describe ", pickWrap),
    button("apply not", () => doNot()),
    button("reset", () => reset()));
  root.append(controls);

  // --- bloch dial (2D projection: horizontal = ⟨qx⟩, vertical = ⟨qz⟩) ---
  const R = 52, C = 66;
  const dial = s("svg", { viewBox: "0 0 132 132", class: "dh-dial", role: "img", "aria-label": "Bloch expectation readout" });
  dial.append(s("circle", { cx: C, cy: C, r: R, fill: "none", stroke: cssVar("--line", "#222"), "stroke-width": 1 }));
  dial.append(s("line", { x1: C - R, y1: C, x2: C + R, y2: C, stroke: cssVar("--line", "#222"), "stroke-width": 1 }));
  dial.append(s("line", { x1: C, y1: C - R, x2: C, y2: C + R, stroke: cssVar("--line", "#222"), "stroke-width": 1 }));
  dial.append(s("text", { x: C + R + 2, y: C + 4, fill: cssVar("--ink-faint", "#888"), "font-size": 9 }, "qx"));
  dial.append(s("text", { x: C - 6, y: C - R - 3, fill: cssVar("--ink-faint", "#888"), "font-size": 9 }, "+z"));
  dial.append(s("text", { x: C - 4, y: C + R + 11, fill: cssVar("--ink-faint", "#888"), "font-size": 9 }, "−z"));
  // additive glow: a wide faint arrow behind the crisp one
  const glow = s("line", { x1: C, y1: C, x2: C, y2: C, stroke: cssVar("--cyan", "#6fd3ff"), "stroke-width": 7, "stroke-linecap": "round", opacity: 0.22 });
  const arrow = s("line", { x1: C, y1: C, x2: C, y2: C, stroke: cssVar("--cyan", "#6fd3ff"), "stroke-width": 3, "stroke-linecap": "round" });
  const head = s("circle", { r: 4, fill: cssVar("--cyan", "#6fd3ff") });
  dial.append(glow, arrow, head);
  const dialCaption = h("p", { class: "dh-note" });

  // --- descriptor card + readouts ---
  const card = qCard("", "--cyan");
  const badge = makeBadge("HOLDS 0", "info");
  const dimLine = h("p", { class: "dh-note" });
  const blochLine = h("div", { class: "dh-verdict" });

  const grid = h("div", { class: "dh-split" },
    h("div", {}, dial, dialCaption),
    h("div", {}, h("div", { class: "dh-badge-row" }, badge.el), card.el, dimLine, blochLine));
  root.append(grid);

  // --- the money shot: bystander descriptor, before vs after a not ---
  const moneyWrap = h("div");
  const moneyTitle = h("p", { class: "dh-panel-title" });
  root.append(moneyTitle, moneyWrap, semanticLegend(["active", "info", "ent"]));

  function buildPicker() {
    pickWrap.textContent = "";
    for (let a = 0; a < n; a++) {
      pickWrap.append(button(`Q${a + 1}`, () => { pick = a; render(); showMoney(null, null); }, { pressed: a === pick }));
    }
  }

  function reset() {
    net = makeNetwork(n);
    flips.fill(false);
    if (pick >= n) pick = 0;
    buildPicker();
    render();
    showMoney(null, null);
  }

  function doNot() {
    const other = n > 1 ? (pick + 1) % n : -1;
    const before = other >= 0 ? descText(net, other, n) : null;
    gateNot(net, pick);
    flips[pick] = !flips[pick];
    const after = other >= 0 ? descText(net, other, n) : null;
    render();
    showMoney(before, after, other);
  }

  function showMoney(before, after, other) {
    moneyWrap.replaceChildren();
    if (n <= 1) {
      moneyTitle.textContent = "";
      return;
    }
    const o = other != null ? other : (pick + 1) % n;
    if (before == null) {
      // fresh state: show the invariant preview (bystander vs itself)
      const cur = descText(net, o, n);
      moneyTitle.textContent = `Bystander Q${o + 1}'s complete descriptor — apply not to Q${pick + 1} and watch it stay identical:`;
      const { el } = moneyShot(cur, cur, { label: "characters" });
      moneyWrap.append(el);
    } else {
      moneyTitle.textContent = `Q${o + 1}'s complete descriptor, before vs after not on Q${pick + 1}:`;
      const { el } = moneyShot(before, after, { label: "characters" });
      moneyWrap.append(el);
    }
  }

  function render() {
    Array.from(pickWrap.children).forEach((b, a) => b.setAttribute("aria-pressed", String(a === pick)));
    const t = net.q[pick];
    const cvar = "--cyan";
    card.el.style.setProperty("--qc", `var(${cvar})`);
    card.el.querySelector(".dh-qname").textContent = `Q${pick + 1}  descriptor  q${pick + 1}(t)`;
    for (const comp of ["x", "y", "z"]) {
      const terms = pauliDecompose(t[comp], n);
      card.setComp(comp, termsToTex(terms, { maxTerms: 4 }));
    }
    card.setTags([]);
    badge.set(flips[pick] ? "HOLDS 1" : "HOLDS 0", "info");

    const bv = blochVector(net, pick);
    const hx = C + bv[0] * R, hy = C - bv[2] * R;
    for (const node of [arrow, glow]) { node.setAttribute("x2", hx); node.setAttribute("y2", hy); }
    head.setAttribute("cx", hx); head.setAttribute("cy", hy);

    dimLine.textContent = `Each component is a ${net.d}×${net.d} Hermitian matrix (2^${n}). The clean-slot form places the Pauli triple in slot ${pick + 1} and the do-nothing matrix everywhere else.`;
    blochLine.innerHTML = `Local readout <span class="num">⟨q⟩ = (${fmtNum(bv[0])}, ${fmtNum(bv[1])}, ${fmtNum(bv[2])})</span> — this vector is <em>all</em> a measurement on Q${pick + 1} alone can reveal.`;
    dialCaption.textContent = `⟨q_z⟩ = ${fmtNum(bv[2])} ⇒ this qubit definitely holds ${flips[pick] ? "1" : "0"}.`;
  }

  reset();
}
