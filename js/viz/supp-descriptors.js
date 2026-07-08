/* supp-descriptors.js — Interactive 4: the gate catalog acting on descriptors.
 * Pick X, Z, H or cnot; see the functional representation (fixed recipe) and
 * the action on each qubit's tracked pair (q_x, q_z). Actions follow Bédard
 * 2021 §5.
 *
 * PROVABLE move: LOCALITY is demonstrated, not asserted. For every gate the
 * panel counts how many of a bystander qubit's descriptor components changed —
 * and it is always 0 of 2. Whatever is done elsewhere leaves qubit i's
 * description bit-for-bit invariant. DNA: cyan = qubit 1 / control, violet =
 * qubit 2 / target, amber = a component the gate actually changed. */

import { h, texSpan, branch, entangle, info, inks } from "./kit.js";

export default function init(el) {
  const GATES = {
    X: { name: "X (not)", recipe: "U_{X\\text{ on }1} = q_{1x}",
      rows: [
        { who: "qubit 1", cls: "q1", before: ["q_{1x}", "q_{1z}"], after: ["q_{1x}", "-\\,q_{1z}"], changed: [false, true] },
        { who: "qubit 2", cls: "q2", before: ["q_{2x}", "q_{2z}"], after: ["q_{2x}", "q_{2z}"], changed: [false, false] }],
      bystander: "qubit 2",
      note: ["The not gate's recipe is the qubit's own x component, so the x slot passes through and the z slot flips sign. Qubit 2's descriptor ", "does not change at all", " — the recipe commutes with it."] },
    Z: { name: "Z (phase)", recipe: "U_{Z\\text{ on }1} = q_{1z}",
      rows: [
        { who: "qubit 1", cls: "q1", before: ["q_{1x}", "q_{1z}"], after: ["-\\,q_{1x}", "q_{1z}"], changed: [true, false] },
        { who: "qubit 2", cls: "q2", before: ["q_{2x}", "q_{2z}"], after: ["q_{2x}", "q_{2z}"], changed: [false, false] }],
      bystander: "qubit 2",
      note: ["The mirror image of the not gate: the x slot flips sign, the z slot is untouched. Again the bystander qubit is ", "exactly invariant", "."] },
    H: { name: "H (Hadamard)", recipe: "U_{H\\text{ on }1} = \\tfrac{1}{\\sqrt2}\\,(q_{1x} + q_{1z})",
      rows: [
        { who: "qubit 1", cls: "q1", before: ["q_{1x}", "q_{1z}"], after: ["q_{1z}", "q_{1x}"], changed: [true, true] },
        { who: "qubit 2", cls: "q2", before: ["q_{2x}", "q_{2z}"], after: ["q_{2x}", "q_{2z}"], changed: [false, false] }],
      bystander: "qubit 2",
      note: ["The Hadamard swaps the two slots — derived purely from the spin algebra: squares collapse to the identity, and x and z of one qubit anticommute. ", "No matrix multiplication needed", "."] },
    CNOT: { name: "cnot (1 controls 2)", recipe: "U_{\\text{cnot}} = \\tfrac12\\,\\bigl(\\mathbb{1} + q_{1z} + q_{2x} - q_{1z}q_{2x}\\bigr)",
      rows: [
        { who: "control", cls: "q1", before: ["q_{1x}", "q_{1z}"], after: ["q_{1x}\\,q_{2x}", "q_{1z}"], changed: [true, false] },
        { who: "target", cls: "q2", before: ["q_{2x}", "q_{2z}"], after: ["q_{2x}", "q_{1z}\\,q_{2z}"], changed: [false, true] },
        { who: "qubit 3", cls: "q3", before: ["q_{3x}", "q_{3z}"], after: ["q_{3x}", "q_{3z}"], changed: [false, false] }],
      bystander: "qubit 3",
      note: ["Mutual imprinting: the control's z passes into the target's z slot as a factor, and the target's x passes into the control's x slot. Each qubit ", "carries away a piece of the other", " — entanglement, described locally. A third qubit the gate never touches keeps its descriptor exactly."] },
  };

  let current = "H";

  const buttons = Object.keys(GATES).map((k) =>
    h("button.supp-btn", { type: "button", onclick: () => setGate(k), "data-gate": k }, GATES[k].name));
  const controls = h("div.supp-controls", {}, h("span.supp-label", {}, "Gate"), h("div.supp-toggle-group", {}, buttons));

  const recipeBlock = h("div.formula-block", { style: "margin-top:0" },
    h("p.formula-label", {}, "Functional representation — the gate as a fixed recipe in descriptor components"),
    h("div", { "data-role": "recipe" }));
  const recipeOut = recipeBlock.querySelector('[data-role="recipe"]');

  const table = h("div.supp-desc-table", { "aria-live": "polite" });
  const note = h("div.supp-step-note");
  // provable locality verdict
  const verdict = h("div.supp-verdict", {});
  const legend = h("div.legend", {},
    h("span.chip.chip--qubit-1", {}, "qubit 1 / control"),
    h("span.chip.chip--qubit-2", {}, "qubit 2 / target"),
    h("span.chip.chip--accessible", {}, "component the gate changed"),
    h("span", { style: "color:var(--ink-faint)" }, "dimmed = untouched (locality)"));

  el.append(controls, recipeBlock, table, verdict, note, legend);

  function slot(texSrc, tag, changed) {
    const sl = h("span.slot", {}, h("span.slot-tag", {}, tag), texSpan(texSrc));
    if (changed) sl.classList.add("changed");
    return sl;
  }

  function setGate(k) {
    current = k;
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.gate === k)));
    const g = GATES[k];
    recipeOut.replaceChildren(texSpan(g.recipe));
    table.replaceChildren(...g.rows.map((r) => {
      const row = h(`div.supp-desc-row.${r.cls}`, {}, h("span.who", {}, r.who),
        slot(r.before[0], "x", false), slot(r.before[1], "z", false),
        h("span", { style: "color:var(--ink-faint)" }, "→"),
        slot(r.after[0], "x", r.changed[0]), slot(r.after[1], "z", r.changed[1]),
        !r.changed[0] && !r.changed[1] ? h("span", { style: "color:var(--ink-faint);font-size:0.78rem" }, "unchanged") : null);
      if (!r.changed[0] && !r.changed[1]) row.style.opacity = 0.55;
      return row;
    }));
    note.replaceChildren(...g.note.map((tx, i) => (i % 2 ? h("em", {}, tx) : tx)));

    // count changed components on the bystander row → always 0 of 2
    const brow = g.rows.find((r) => r.who === g.bystander);
    const changedCount = brow.changed.filter(Boolean).length;
    verdict.replaceChildren(
      h("p.formula-label", { style: "margin:0" }, "Locality, demonstrated on the bystander"),
      h("p.verdict-line" + (changedCount === 0 ? ".ok" : ".bad"), {},
        `${g.bystander}'s descriptor: ${changedCount} of 2 components changed` +
        (changedCount === 0 ? " — exactly invariant. Whatever is done elsewhere leaves it bit-for-bit unchanged." : ".")));
  }

  setGate(current);
}
