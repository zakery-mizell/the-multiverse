/* dh-bell-gate.js — Figure 1 of the original paper, remade (VAL-DH-002; §3).
 *
 * Fig. 1 ("The Bell Gate") freezes an equivalence: a single Bell box equals a
 * cnot followed by a Hadamard. Here it is unfrozen — step the two-qubit network
 * gate by gate and watch the descriptors (eqs. 20–21) turn from clean single-
 * slot Pauli triples into products woven from BOTH qubits' observables. That
 * mutual reference, sitting locally inside each triple, is exactly what
 * entanglement is in the Heisenberg picture.
 */
import { makeNetwork, gateCnot, gateH, pauliDecompose, termsToTex, maxAbsDiff } from "./dh-quantum.js";
import { h, timeDiagram, descriptorPanel, stepper, tex, makeBadge, semanticLegend } from "./dh-common.js";

export default function init(el) {
  const N = 2;
  // schedule: ops[i] transforms t=i network into t=i+1
  const ops = [
    (net) => gateCnot(net, 0, 1),  // cnot: target Q1, control Q2  (t0->t1)
    (net) => gateH(net, 1),        // Hadamard on Q2               (t1->t2)
  ];
  const stepCaptions = [
    "t = 0 — both qubits are clean: each triple is a Pauli matrix sitting in its own slot, referring to nothing else.",
    "t = 1 — after cnot the descriptors already carry products across the two slots; the bit has been copied.",
    "t = 2 — after the Hadamard on Q2 the Bell operation is complete. Each qubit's triple is now woven from BOTH qubits' earlier observables: this is the entangled Bell pair, eq. (20).",
  ];

  function netAt(step) {
    const net = makeNetwork(N);
    for (let i = 0; i < step; i++) ops[i](net);
    return net;
  }

  const diagram = timeDiagram({
    width: 300, ticks: 2,
    cols: [{ id: "q1", label: "Q1", wire: 1, x: 90 }, { id: "q2", label: "Q2", wire: 2, x: 180 }],
    gates: [
      { tick: 0, kind: "cnot", control: "q2", target: "q1" },
      { tick: 1, kind: "box", on: ["q2"], label: "H" },
    ],
    aria: "Bell gate as a cnot followed by a Hadamard on the second qubit",
  });

  const panel = descriptorPanel(["Q1  q1(t)", "Q2  q2(t)"], ["--cyan", "--violet"]);
  const caption = h("p", { class: "dh-note" });
  const eqLine = h("div", { class: "dh-verdict" });
  const badge = makeBadge("CLEAN · PRODUCT STATE", "branch");
  const BADGE = [
    ["CLEAN · PRODUCT STATE", "branch"],
    ["COPYING · BIT SHARED", "info"],
    ["ENTANGLED BELL PAIR", "entangle"],
  ];
  tex(h("span", {}), "");

  const step = stepper(3, (i) => {
    badge.set(...BADGE[i]);
    diagram.setNow(i);
    const net = netAt(i);
    const base = makeNetwork(N);
    const rows = [0, 1].map((a) => {
      const woven = ["x", "y", "z"].some((c) => maxAbsDiff(net.q[a][c], base.q[a][c]) > 1e-9) && i > 0;
      // "woven" if the triple references the other slot (more than one non-identity slot in some term)
      const entangled = i === 2;
      return {
        x: termsToTex(pauliDecompose(net.q[a].x, N), { maxTerms: 3 }),
        y: termsToTex(pauliDecompose(net.q[a].y, N), { maxTerms: 3 }),
        z: termsToTex(pauliDecompose(net.q[a].z, N), { maxTerms: 3 }),
        tags: entangled
          ? [{ cls: "dh-tag-hidden", text: "entangled" }]
          : woven ? [{ cls: "dh-tag-open", text: "copied" }]
            : [{ cls: "dh-tag-quiet", text: "clean slot" }],
      };
    });
    panel.update(rows);
    caption.textContent = stepCaptions[i];
    eqLine.innerHTML = i === 0
      ? 'Left of the equals sign in Fig. 1 this whole network is drawn as one box: <strong>Bell</strong>.'
      : 'Run the same two gates upside-down (H then cnot) and you undo it — that is <strong>Bell⁻¹</strong>, eq. (21).';
  }, ["t=0 clean", "t=1 after cnot", "t=2 Bell done"]);

  el.append(step.bar,
    h("div", { class: "dh-badge-row" }, badge.el),
    h("div", { class: "dh-split" },
      h("div", { class: "dh-net" }, diagram.svg),
      h("div", {}, panel.el)),
    caption, eqLine,
    semanticLegend(["active", "info", "ent"]));
}
