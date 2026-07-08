/* dh-teleport.js — Figure 3 remade + teleportation aid (VAL-DH-002 Fig 3 / VAL-DH-003 d; §5).
 *
 * The five-qubit teleportation network of Fig. 3, stepped tick by tick. An angle
 * θ is prepared on Q1 at A (eq. 29). The aid follows θ as it is woven into the
 * Bell pair, copied into the two CLASSICAL record qubits Q2 and Q3 (eq. 32) —
 * two ordinary decoherence-proof bits — carried to B, and finally unlocked onto
 * Q5 by the correction T (eqs. 33–34). At the end ⟨q5⟩ = (0, −sinθ, −cosθ),
 * exactly the descriptor Q1 had at the start (eq. 36): the parcel was carried
 * the whole way. Nothing teleports in the science-fiction sense.
 */
import {
  makeNetwork, gateRx, gateBellInv, gateBell, gateCnot, gateT,
  blochVector, pauliDecompose, termsToTex, maxAbsDiff,
} from "./dh-quantum.js";
import { h, timeDiagram, descriptorPanel, stepper, fmtNum, moneyShot, makeBadge, semanticLegend } from "./dh-common.js";

const N = 5; // Q1..Q5 = idx 0..4

function netAt(step, theta) {
  const net = makeNetwork(N);
  const ops = [
    (nw) => { gateRx(nw, 0, theta); gateBellInv(nw, 3, 4); }, // t0->1 prepare + entangle Q4,Q5
    (nw) => gateBell(nw, 0, 3),                               // t1->2 Bell on Q1,Q4 (Q4 → A)
    (nw) => { gateCnot(nw, 1, 0); gateCnot(nw, 2, 3); },      // t2->3 perfect measurements → Q2,Q3
    (nw) => gateT(nw, 1, 2, 4),                               // t3->4 correction T on Q2,Q3,Q5
  ];
  for (let i = 0; i < step; i++) ops[i](net);
  return net;
}

function dependsTheta(step, theta, a) {
  const base = netAt(step, theta), pert = netAt(step, theta + 0.37);
  return ["x", "y", "z"].some((c) => maxAbsDiff(base.q[a][c], pert.q[a][c]) > 1e-7);
}

export default function init(el) {
  let theta = 1.1;

  const diagram = timeDiagram({
    width: 470, ticks: 4,
    cols: [
      { id: "q1", label: "Q1", wire: 1, x: 60 },
      { id: "q2", label: "Q2", wire: 1, x: 120 },
      { id: "q3", label: "Q3", wire: 1, x: 180 },
      { id: "q4", label: "Q4", wire: 2, x: 300 },
      { id: "q5", label: "Q5", wire: 2, x: 360 },
    ],
    region: { at: 240, aLabel: "A", bLabel: "B" },
    gates: [
      { tick: 0, kind: "box", on: ["q1"], label: "Rx(θ)" },
      { tick: 0, kind: "box", on: ["q4", "q5"], label: "Bell⁻¹" },
      { tick: 1, kind: "box", on: ["q1", "q4"], label: "Bell" },
      { tick: 2, kind: "cnot", control: "q1", target: "q2" },
      { tick: 2, kind: "cnot", control: "q4", target: "q3" },
      { tick: 3, kind: "box", on: ["q2", "q3", "q5"], label: "T" },
    ],
    aria: "Teleportation network: prepare Q1, entangle Q4-Q5, Bell-measure, send classical records, correct Q5",
  });

  const panel = descriptorPanel(
    ["Q1 (A, source)", "Q2 (record bit)", "Q3 (record bit)", "Q4 (B→A)", "Q5 (B, target)"],
    ["--cyan", "--amber", "--amber", "--violet", "--violet"]);

  const narr = h("p", { class: "dh-note" });
  const verdict = h("div", { class: "dh-verdict" });
  const badge = makeBadge("θ IN Q1 (locally readable)", "branch");
  const BADGE = [
    ["θ IN Q1 · LOCALLY READABLE", "branch"],
    ["θ IN Q1 · LOCALLY READABLE", "branch"],
    ["θ SHARED Q1,Q4", "entangle"],
    ["θ RIDES CLASSICAL BITS · INACCESSIBLE", "entangle"],
    ["θ RECOVERED ON Q5 · LOCALLY READABLE", "info"],
  ];
  const moneyTitle = h("p", { class: "dh-panel-title" });
  const moneyWrap = h("div");

  const thV = h("span", { class: "dh-value" });
  const thS = h("input", { type: "range", min: "0", max: "360", step: "5", value: String(Math.round(theta * 180 / Math.PI)) });
  const angles = h("div", { class: "dh-controls" }, h("label", {}, "θ prepared at A ", thS, thV));
  thS.addEventListener("input", () => { theta = +thS.value * Math.PI / 180; render(step.get()); });

  const STEP_NARR = [
    "t = 0 — five clean qubits. Q1 sits at A, the entangled resource Q4–Q5 at B, and Q2, Q3 wait as blank record qubits.",
    "t = 1 — θ is written into Q1 at A (eq. 29), and an inverse Bell operation entangles Q4 with Q5 at B (eq. 30). All of θ is in Q1.",
    "t = 2 — Q4 travels to A and undergoes a Bell operation with Q1 (eq. 31). θ is now shared between Q1 and Q4.",
    "t = 3 — cnot 'perfect measurements' copy Q1 and Q4 into the record qubits Q2 and Q3 (eq. 32). These now hold ordinary, copyable, decoherence-proof bits — an apparently classical message. θ rides inside them, locally inaccessible.",
    "t = 4 — Q2 and Q3 are carried to B and, with the correction T (eqs. 33–34), unlock θ onto Q5. The parcel arrived by being carried the whole way.",
  ];

  const step = stepper(5, (i) => render(i), ["t=0", "t=1", "t=2", "t=3", "t=4"]);

  el.append(step.bar, angles,
    h("div", { class: "dh-badge-row" }, badge.el),
    h("div", { class: "dh-split" },
      h("div", { class: "dh-net" }, diagram.svg),
      h("div", {}, panel.el)),
    narr, verdict, moneyTitle, moneyWrap,
    semanticLegend(["active", "info", "ent"]));

  function render(i) {
    diagram.setNow(i);
    thV.textContent = Math.round(theta * 180 / Math.PI) + "°";
    const net = netAt(i, theta);

    const rows = [0, 1, 2, 3, 4].map((a) => {
      const tags = [];
      const carries = i >= 1 && dependsTheta(i, theta, a);
      if (carries) tags.push({ cls: "dh-tag-theta", text: "carries θ" });
      const bv = blochVector(net, a);
      const readable = Math.hypot(bv[0], bv[1], bv[2]) > 1e-6;
      if (carries) tags.push(readable
        ? { cls: "dh-tag-open", text: "locally readable" }
        : { cls: "dh-tag-hidden", text: "locally inaccessible" });
      if ((a === 1 || a === 2) && i >= 3) tags.push({ cls: "dh-tag-quiet", text: "classical bit" });
      return {
        x: termsToTex(pauliDecompose(net.q[a].x, N), { maxTerms: 2 }),
        y: termsToTex(pauliDecompose(net.q[a].y, N), { maxTerms: 2 }),
        z: termsToTex(pauliDecompose(net.q[a].z, N), { maxTerms: 2 }),
        tags: tags.length ? tags : [{ cls: "dh-tag-quiet", text: "clean" }],
      };
    });
    panel.update(rows);
    narr.textContent = STEP_NARR[i];

    badge.set(...BADGE[i]);
    const q5 = blochVector(net, 4);
    const src = [0, -Math.sin(theta), -Math.cos(theta)];
    if (i >= 4) {
      verdict.innerHTML = `⟨q5⟩ = <span class="num">(${q5.map(fmtNum).join(", ")})</span> = (0, −sinθ, −cosθ), eq. (36). ` +
        `The state has been teleported — and it travelled inside Q2 and Q3, not across the entanglement.`;
      // MONEY SHOT: Q5's recovered descriptor vs Q1's opening descriptor, char-diffed.
      const q1start = descQ1(theta);
      const q5end = `⟨q⟩ = (${fmtNum(q5[0])}, ${fmtNum(q5[1])}, ${fmtNum(q5[2])})`;
      moneyTitle.textContent = "Q1's descriptor at the start  vs  Q5's descriptor at the end:";
      moneyWrap.replaceChildren(moneyShot(q1start, q5end, { label: "characters" }).el);
    } else {
      verdict.innerHTML = `⟨q5⟩ = <span class="num">(${q5.map(fmtNum).join(", ")})</span> — Q5 holds none of θ yet; it is still waiting at B.`;
      moneyTitle.textContent = "";
      moneyWrap.replaceChildren();
    }
  }

  function descQ1(th) {
    return `⟨q⟩ = (${fmtNum(0)}, ${fmtNum(-Math.sin(th))}, ${fmtNum(-Math.cos(th))})`;
  }
}
