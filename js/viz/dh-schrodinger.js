/* dh-schrodinger.js — §8 aid: the Schrödinger picture's spurious nonlocality is
 * a defect of the DESCRIPTION, not of reality (VAL-DH-003 aid f, part 2).
 *
 * Two panels, both computed, not asserted:
 *  • Same state, two histories. A Bell pair, then either Rx(θ) on Q1 at A or
 *    Rx(−θ) on Q2 at B. The engine confirms every local marginal and every pair
 *    correlation is byte-for-byte identical — one Schrödinger state — yet the
 *    information about θ sits at A in one history and at B in the other. The
 *    state alone cannot say where the information is; only the history can
 *    (paper §6, §8). The Heisenberg observables, which carry their history, can.
 *  • Compression analogy. Flip one pixel of the "world" and watch changes
 *    scatter across the redundancy-stripped compressed file. The compressed
 *    encoding is holistic; the picture it describes is not. Just so for the
 *    state vector: apparent nonlocality is a property of the encoding.
 */
import { makeNetwork, gateBellInv, gateRx, blochVector, pairCorrelations } from "./dh-quantum.js";
import { h, tex, fmtNum, moneyShot, makeBadge, semanticLegend } from "./dh-common.js";

/* ---------- panel 1: same state, two histories ---------- */
function historyPanel() {
  let theta = 1.0;
  let hist = "A"; // A: info at region A (Q1);  B: info at region B (Q2)

  const wrap = h("div");
  const stateBox = h("div", { class: "dh-region-card", style: "--qc:var(--violet)" });
  const locLine = h("div", { class: "dh-verdict" });
  const same = h("div", { class: "dh-verdict" });
  const badge = makeBadge("SAME STATE · TWO HISTORIES", "entangle");
  const moneyTitle = h("p", { class: "dh-panel-title" });
  const moneyWrap = h("div");

  const thV = h("span", { class: "dh-value" });
  const thS = h("input", { type: "range", min: "0", max: "360", step: "5", value: "57" });
  const controls = h("div", { class: "dh-controls" },
    h("label", {}, "θ ", thS, thV),
    h("button", { class: "dh-btn", type: "button", onclick: () => { hist = hist === "A" ? "B" : "A"; render(true); } }, "switch history A ⇄ B"));
  thS.addEventListener("input", () => { theta = +thS.value * Math.PI / 180; render(false); });

  wrap.append(
    h("p", { class: "dh-panel-title" }, "Same Schrödinger state, two different histories"),
    controls,
    h("div", { class: "dh-badge-row" }, badge.el),
    h("div", { class: "dh-two-col" },
      h("div", { class: "dh-region-card", style: "--qc:var(--cyan)" },
        h("h4", {}, "History"),
        locLine),
      stateBox),
    same, moneyTitle, moneyWrap);

  function build(which) {
    const net = makeNetwork(2);
    gateBellInv(net, 0, 1);
    if (which === "A") gateRx(net, 0, theta); else gateRx(net, 1, -theta);
    return net;
  }

  function render(flash) {
    thV.textContent = Math.round(theta * 180 / Math.PI) + "°";
    const net = build(hist);
    const other = build(hist === "A" ? "B" : "A");
    const b0 = blochVector(net, 0), b1 = blochVector(net, 1);
    const corr = pairCorrelations(net, 0, 1);
    // proof of identity vs the other history
    const stats = (n) => [...blochVector(n, 0), ...blochVector(n, 1), ...pairCorrelations(n, 0, 1)];
    const s1 = stats(net), s2 = stats(other);
    const identical = s1.every((v, i) => Math.abs(v - s2[i]) < 1e-9);
    // MONEY SHOT: the complete list of everything the Schrödinger state predicts,
    // history A vs history B, diffed character by character.
    const statStr = (arr) => arr.map(fmtNum).join(", ");
    const strThis = statStr(s1), strOther = statStr(s2);
    const strA = hist === "A" ? strThis : strOther;
    const strB = hist === "A" ? strOther : strThis;
    moneyTitle.textContent = "Everything the state predicts — history A (θ at Q1) vs history B (−θ at Q2):";
    moneyWrap.replaceChildren(moneyShot(strA, strB, { label: "characters" }).el);
    badge.set(identical ? "SAME STATE · TWO HISTORIES" : "STATES DIFFER", "entangle");

    stateBox.replaceChildren(
      h("h4", {}, "What the state predicts (local marginals + correlations)"),
      h("div", { class: "dh-verdict" },
        h("span", {}, `⟨q1⟩ = (${b0.map(fmtNum).join(", ")})  ⟨q2⟩ = (${b1.map(fmtNum).join(", ")})`)),
      h("p", { class: "hint", style: "margin:.3rem 0 0;font-family:var(--font-mono)" },
        "⟨q1 q2⟩ grid: " + corr.map(fmtNum).join(", ")));
    if (flash) { stateBox.classList.remove("dh-flash"); void stateBox.offsetWidth; stateBox.classList.add("dh-flash"); }

    locLine.innerHTML = hist === "A"
      ? 'θ was written into <strong style="color:var(--qubit-1)">Q1 at region A</strong> (rotate Q1 by θ).'
      : 'θ was written into <strong style="color:var(--qubit-2)">Q2 at region B</strong> (rotate Q2 by −θ).';
    same.innerHTML = identical
      ? '<span class="ok">The two histories give the identical Schrödinger state</span> — every number above is unchanged when you switch. So the state vector alone cannot tell you whether θ is at A or at B. You must know the history. The Heisenberg descriptors do carry that history; the state vector throws it away.'
      : "";
  }
  render(false);
  return wrap;
}

/* ---------- panel 2: compression analogy ---------- */
function compressionPanel() {
  const W = 8, H = 6;
  const pix = Array.from({ length: W * H }, () => 0);
  // a tiny reversible "compression": each byte mixes a spread-out set of pixels
  const masks = Array.from({ length: 10 }, (_, b) =>
    Array.from({ length: W * H }, (_, i) => ((i * 7 + b * 13 + 5) % 3 === 0) ? 1 : 0));
  const bytesOf = () => masks.map((m) => m.reduce((s, v, i) => s + v * pix[i], 0) % 7);

  const grid = h("div", { class: "dh-pixgrid" });
  const cells = pix.map((_, i) => {
    const c = h("div", { class: "px" });
    c.addEventListener("click", () => { pix[i] ^= 1; render(i); });
    grid.append(c);
    return c;
  });
  const byteWrap = h("div", { class: "dh-bytes" });
  let prevBytes = bytesOf();

  const note = h("div", { class: "dh-verdict" });
  const wrap = h("div", {},
    h("p", { class: "dh-panel-title" }, "Why the encoding looks holistic — and reality isn't"),
    h("p", { class: "dh-note" }, "Click one pixel of the 'world' on the left. Watch how many bytes of the compressed file on the right change."),
    h("div", { class: "dh-two-col" },
      h("div", {}, h("p", { class: "hint" }, "the world (local pixels)"), grid),
      h("div", {}, h("p", { class: "hint" }, "compressed state vector (bytes)"), byteWrap)),
    note);

  function render(changedPixel) {
    cells.forEach((c, i) => c.classList.toggle("on", !!pix[i]));
    const bytes = bytesOf();
    byteWrap.replaceChildren(...bytes.map((v, i) =>
      h("span", { class: "byte" + (v !== prevBytes[i] ? " changed" : "") }, String(v))));
    if (changedPixel != null) {
      const nChanged = bytes.filter((v, i) => v !== prevBytes[i]).length;
      note.innerHTML = `One local pixel changed → <span class="num">${nChanged}</span> scattered bytes changed. ` +
        "A single pixel is <em>not located</em> at any one byte; its information is smeared across the whole compressed file. " +
        "The file is holistic because of how it <em>encodes</em>, not because of what it <em>describes</em>. The Schrödinger state vector is exactly such a compressed encoding of a thoroughly local world.";
    }
    prevBytes = bytes;
  }
  render(null);
  return wrap;
}

export default function init(el) {
  el.append(
    historyPanel(),
    h("hr", { style: "border:none;border-top:1px solid var(--line);margin:var(--space-4) 0" }),
    compressionPanel(),
    semanticLegend(["active", "info", "ent"]));
}
