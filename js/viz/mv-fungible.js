/* mv-fungible.js — Interactive aid (b): fungibility and the emergence of
 * "universes" as partitions of an ensemble. Twelve computers (the ensemble of
 * Fig. 2) sit in a box. Permuting them changes NOTHING physical — and we prove
 * it: after every shuffle the complete physical description (the multiplicity
 * list) is re-derived from the current arrangement and diffed against the
 * original in the DOM. It is always bit-for-bit identical. Toggling the
 * partition view groups the fungible computers into the four universes: that
 * partition — a cyan family of four shades of the one "universe" colour — is
 * what a parallel universe IS.
 *
 * Signature moves: (1) provable, not asserted — the live permutation-invariance
 * diff; (4) one structure, re-sliced — the same twelve elements regroup into
 * four universes; (5) semantic colour + a "PERMUTATION-INVARIANT" badge.
 */

import {
  BRANCH_KEYS, MULT, GREEK, INPUTS, toBin, COLORS, branchColor,
  el, controlsBar, ctlGroup, button, mulberry32, REDUCED, buildViz,
} from "./mv-common.js";
import { makeBadge, diffChars } from "./kit.js";

export default function init(host, harness) {
  const rm = harness?.reducedMotion ?? REDUCED;
  const computers = [];
  for (const k of BRANCH_KEYS) for (let i = 0; i < MULT[k]; i++) computers.push({ key: k });

  const api = buildViz(host, {
    ariaLabel: "Twelve identical computers; permuting them leaves the physical state unchanged; partitioning them by state yields the four universes.",
    hint: "Permute the computers as often as you like — then check the physical description below. Or partition them into universes.",
    caption: "<strong>Fungibility, and what a universe is.</strong> The twelve computers carry no labels: swapping any two is not a physical change at all. The complete description is just the <em>multiplicity list</em>. Read as four sub-ensembles in identical states, that list is four <strong>parallel universes</strong> — a universe is nothing but a partition of the fungible ensemble.",
    fallback: "Twelve identical computers in a box. Permuting them never changes the physical description (a list of multiplicities 2, 4, 1, 5). Grouped by state, they form four parallel universes.",
  });

  const stage = el("div", { class: "fungible-stage", role: "img",
    "aria-label": "Twelve fungible computers; permuting them is not a physical change." });
  api.stage.append(stage);

  const colorOf = { alpha: branchColor("alpha"), beta: branchColor("beta"), gamma: branchColor("gamma"), delta: branchColor("delta") };

  const tokens = computers.map((c, i) => {
    const tok = el("div", { class: "fungible-token" }, `${GREEK[c.key]} ${toBin(INPUTS[c.key])}`);
    tok.style.setProperty("--tok", colorOf[c.key]);
    tok.dataset.idx = i;
    stage.append(tok);
    return tok;
  });

  const hulls = BRANCH_KEYS.map((k) => {
    const h = el("div", { class: "fungible-hull" });
    h.style.setProperty("--tok", colorOf[k]);
    h.append(el("span", { class: "hull-tag" }, `universe ${GREEK[k]} — multiplicity ${MULT[k]}`));
    stage.append(h);
    return h;
  });

  let slotOf = computers.map((_, i) => i);
  let partitioned = false;
  let permCount = 0;

  function scatterPos(slot, w, h) {
    const cols = 4, rows = 3;
    const cx = (slot % cols + 0.5) * (w / cols);
    const cy = (Math.floor(slot / cols) + 0.5) * (h / rows);
    const r = mulberry32(slot * 7919 + 13);
    return [cx - 25 + (r() - 0.5) * 14, cy - 17 + (r() - 0.5) * 10];
  }

  function layout() {
    const w = stage.clientWidth || 620, h = stage.clientHeight || 256;
    if (!partitioned) {
      hulls.forEach((hl) => hl.classList.remove("show"));
      tokens.forEach((tok, i) => {
        const [x, y] = scatterPos(slotOf[i], w, h);
        tok.style.transform = `translate(${x}px, ${y}px)`;
      });
      return;
    }
    const colW = w / 4;
    const groupIdx = {};
    BRANCH_KEYS.forEach((k, gi) => (groupIdx[k] = gi));
    const counts = {};
    tokens.forEach((tok, i) => {
      const k = computers[i].key;
      const n = (counts[k] = (counts[k] ?? -1) + 1);
      const gx = groupIdx[k] * colW + colW / 2 - 25;
      const gy = 36 + n * 38;
      tok.style.transform = `translate(${gx}px, ${gy}px)`;
    });
    BRANCH_KEYS.forEach((k, gi) => {
      const hl = hulls[gi];
      hl.style.left = `${gi * colW + colW / 2 - 36}px`;
      hl.style.top = "26px";
      hl.style.width = "72px";
      hl.style.height = `${MULT[k] * 38 + 14}px`;
      hl.classList.add("show");
    });
  }

  // canonical physical description, and a proof it never changes ----------
  const canonical = BRANCH_KEYS.map((k) => `μ${GREEK[k]}=${MULT[k]}`).join("  ");
  function currentDescription() {
    // Re-derive the multiplicity list from the CURRENT arrangement of tokens.
    // Read each token's key by its present scatter slot, so the count genuinely
    // reflects the shuffled layout rather than the original index order.
    const counts = {};
    for (let slot = 0; slot < slotOf.length; slot++) {
      const tokenIdx = slotOf.indexOf(slot);
      const k = computers[tokenIdx].key;
      counts[k] = (counts[k] || 0) + 1;
    }
    return BRANCH_KEYS.map((k) => `μ${GREEK[k]}=${counts[k]}`).join("  ");
  }

  const proofSlot = el("div");

  function renderProof() {
    const { el: diffEl } = diffChars(canonical, currentDescription(), { label: "characters" });
    const cap = el("p", { class: "viz-note" });
    cap.innerHTML = `<strong>Physical description</strong> after ${permCount} permutation${permCount === 1 ? "" : "s"} vs. the original — re-derived from the current arrangement:`;
    proofSlot.replaceChildren(cap, diffEl);
  }

  const badge = makeBadge("FUNGIBLE · PERMUTATION-INVARIANT", "branch");
  const permBtn = button("permute the computers", () => {
    for (let i = slotOf.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [slotOf[i], slotOf[j]] = [slotOf[j], slotOf[i]];
    }
    permCount++;
    if (partitioned) { partitioned = false; partBtn.setAttribute("aria-pressed", "false"); }
    layout();
    renderProof();
    note.innerHTML = `<strong>Permutation ${permCount} applied.</strong> The complete physical description is <span class="ok">unchanged</span>: there is no fact of the matter about which computer is which. They are fungible.`;
  });
  const partBtn = button("partition into universes", () => {
    partitioned = !partitioned;
    partBtn.setAttribute("aria-pressed", partitioned ? "true" : "false");
    layout();
    note.innerHTML = partitioned
      ? `The same twelve computers, now read as <strong>four universes</strong> (four shades of the one "universe" colour). Each is a sub-ensemble in identical states. A universe — not any individual computer — is the thing with an identity over time.`
      : `Back to the unpartitioned view: one physical system, twelve fungible elements.`;
  });
  const mult = el("span", { class: "viz-readout" }, `{ ${canonical} }`);
  api.controls.append(controlsBar(
    ctlGroup(permBtn, partBtn),
    ctlGroup(el("span", { class: "ctl-label" }, "physical state:"), mult),
    ctlGroup(badge.el),
  ));
  const note = el("p", { class: "viz-note", "aria-live": "polite" },
    "Permute the computers as often as you like — the description below never changes.");
  api.controls.append(note, proofSlot);

  if (rm) tokens.forEach((t) => (t.style.transition = "none"));
  if ("ResizeObserver" in window) new ResizeObserver(layout).observe(stage);
  layout();
  renderProof();
}
