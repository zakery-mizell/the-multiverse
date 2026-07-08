/* dh-epr.js — Figure 2 remade + information-flow aid (VAL-DH-002 Fig 2 / VAL-DH-003 c; §4).
 *
 * The four-qubit EPR network of Fig. 2, run tick by tick with live descriptors.
 * Two angles are chosen locally — θ at region A (on Q2), φ at region B (on Q3) —
 * and the aid tracks WHERE each angle's information sits and how φ physically
 * reaches A: carried inside Q4 as it travels from B to A (there is no jump).
 * At every step it also shows that ⟨q3⟩ = (0,0,0) whatever φ is: the information
 * is really there yet locally inaccessible. The measurable correlation comes out
 * cos²½(θ−φ), eq. (28). All numbers are from the dh-quantum engine.
 */
import {
  makeNetwork, gateBellInv, gateRx, gateCnot, blochVector, probOne,
  pauliDecompose, termsToTex, maxAbsDiff,
} from "./dh-quantum.js";
import { h, timeDiagram, descriptorPanel, stepper, tex, fmtNum, moneyShot, makeBadge, semanticLegend } from "./dh-common.js";
import { fmtSci } from "./kit.js";

const N = 4; // Q1..Q4 = idx 0..3
const SLOT = ["1", "2", "3", "4"];

/* apply the schedule up to `step` at the given angles */
function netAt(step, theta, phi) {
  const net = makeNetwork(N);
  const ops = [
    (nw) => gateBellInv(nw, 1, 2),                       // t0->1 entangle Q2,Q3
    (nw) => { gateRx(nw, 1, theta); gateRx(nw, 2, phi); }, // t1->2 local rotations
    (nw) => { gateCnot(nw, 0, 1); gateCnot(nw, 3, 2); }, // t2->3 perfect measurements
    (nw) => gateCnot(nw, 0, 3),                          // t3->4 compare (Q4 travels to A)
  ];
  for (let i = 0; i < step; i++) ops[i](net);
  return net;
}

function dependsOnAngle(step, theta, phi, which, a) {
  const d = 0.37;
  const base = netAt(step, theta, phi);
  const pert = which === "theta" ? netAt(step, theta + d, phi) : netAt(step, theta, phi + d);
  return ["x", "y", "z"].some((c) => maxAbsDiff(base.q[a][c], pert.q[a][c]) > 1e-7);
}

export default function init(el) {
  let theta = 0.9, phi = 1.9;

  const diagram = timeDiagram({
    width: 440, ticks: 4,
    cols: [
      { id: "q1", label: "Q1", wire: 1, x: 70 },
      { id: "q2", label: "Q2", wire: 1, x: 140 },
      { id: "q3", label: "Q3", wire: 2, x: 250 },
      { id: "q4", label: "Q4", wire: 2, x: 320 },
    ],
    region: { at: 195, aLabel: "A", bLabel: "B" },
    gates: [
      { tick: 0, kind: "box", on: ["q2", "q3"], label: "Bell⁻¹" },
      { tick: 1, kind: "box", on: ["q2"], label: "Rx(θ)" },
      { tick: 1, kind: "box", on: ["q3"], label: "Rx(φ)" },
      { tick: 2, kind: "cnot", control: "q2", target: "q1" },
      { tick: 2, kind: "cnot", control: "q3", target: "q4" },
      { tick: 3, kind: "cnot", control: "q4", target: "q1" },
    ],
    aria: "EPR experiment: entangle Q2 and Q3, rotate locally, measure, then bring Q4 to A",
  });

  const panel = descriptorPanel(
    ["Q1 (A, apparatus)", "Q2 (A)", "Q3 (B)", "Q4 (B, apparatus)"],
    ["--qubit-1", "--qubit-1", "--qubit-2", "--qubit-2"]);

  const narr = h("p", { class: "dh-note" });
  const corr = h("div", { class: "dh-verdict" });
  const badge = makeBadge("CLEAN", "branch");
  const moneyTitle = h("p", { class: "dh-panel-title" });
  const moneyWrap = h("div");
  const moneyNote = h("div", { class: "dh-verdict" });

  // angle sliders
  const thV = h("span", { class: "dh-value" }), phV = h("span", { class: "dh-value" });
  const thS = h("input", { type: "range", min: "0", max: "360", step: "5", value: String(Math.round(theta * 180 / Math.PI)) });
  const phS = h("input", { type: "range", min: "0", max: "360", step: "5", value: String(Math.round(phi * 180 / Math.PI)) });
  const angles = h("div", { class: "dh-controls" },
    h("label", {}, "θ at A ", thS, thV),
    h("label", {}, "φ at B ", phS, phV));
  const draw = () => render(step.get());
  thS.addEventListener("input", () => { theta = +thS.value * Math.PI / 180; draw(); });
  phS.addEventListener("input", () => { phi = +phS.value * Math.PI / 180; draw(); });

  const STEP_NARR = [
    "t = 0 — four clean qubits in the standard state. Each triple sits alone in its own slot.",
    "t = 1 — the inverse Bell operation entangles Q2 and Q3 (eq. 21–23). Their triples are now woven together; the pair is then carried apart, Q1,Q2 to A and Q3,Q4 to B.",
    "t = 2 — θ is chosen at A and written into Q2, φ is chosen at B and written into Q3 (eq. 25). All of θ lives in Q2, all of φ lives in Q3 — yet ⟨q2⟩ = ⟨q3⟩ = (0,0,0): both are locally inaccessible (eq. 26).",
    "t = 3 — cnot 'perfect measurements' copy Q2 into Q1 at A and Q3 into Q4 at B (eq. 27). Each angle's information is still confined to its own region, still locally unreadable.",
    "t = 4 — Q4 is physically carried from B to A and compared with Q1. φ rode along inside Q4; nothing jumped. The correlation is now measurable: cos²½(θ−φ), eq. (28).",
  ];

  const step = stepper(5, (i) => render(i),
    ["t=0", "t=1", "t=2", "t=3", "t=4"]);

  el.append(step.bar, angles,
    h("div", { class: "dh-badge-row" }, badge.el),
    h("div", { class: "dh-split" },
      h("div", { class: "dh-net" }, diagram.svg),
      h("div", {}, panel.el)),
    narr, corr, moneyTitle, moneyWrap, moneyNote,
    semanticLegend(["active", "info", "ent"]));

  function render(i) {
    diagram.setNow(i);
    thV.textContent = Math.round(theta * 180 / Math.PI) + "°";
    phV.textContent = Math.round(phi * 180 / Math.PI) + "°";
    const net = netAt(i, theta, phi);

    const rows = [0, 1, 2, 3].map((a) => {
      const tags = [];
      const hasTheta = i >= 2 && dependsOnAngle(i, theta, phi, "theta", a);
      const hasPhi = i >= 2 && dependsOnAngle(i, theta, phi, "phi", a);
      if (hasTheta) tags.push({ cls: "dh-tag-theta", text: "carries θ" });
      if (hasPhi) tags.push({ cls: "dh-tag-phi", text: "carries φ" });
      const bv = blochVector(net, a);
      const readable = Math.hypot(bv[0], bv[1], bv[2]) > 1e-6;
      if (hasTheta || hasPhi) tags.push(readable
        ? { cls: "dh-tag-open", text: "locally readable" }
        : { cls: "dh-tag-hidden", text: "locally inaccessible" });
      return {
        x: termsToTex(pauliDecompose(net.q[a].x, N), { maxTerms: 3 }),
        y: termsToTex(pauliDecompose(net.q[a].y, N), { maxTerms: 3 }),
        z: termsToTex(pauliDecompose(net.q[a].z, N), { maxTerms: 3 }),
        tags: tags.length ? tags : [{ cls: "dh-tag-quiet", text: SLOT[a] === "1" || SLOT[a] === "4" ? "apparatus" : "clean" }],
      };
    });
    panel.update(rows);
    narr.textContent = STEP_NARR[i];

    // measurable EPR correlation (matches eq. 28)
    const c = 1 - probOne(net, 0);
    if (i >= 4) {
      badge.set("CORRELATION MEASURABLE", "info");
      corr.innerHTML = `Measurable correlation of the two outcomes: <span class="num">cos²½(θ−φ) = ${fmtNum(c)}</span> ` +
        `(θ−φ = ${Math.round((theta - phi) * 180 / Math.PI)}°). This is eq. (28) — and every dependence on θ−φ arrived by Q4 travelling, not by any influence leaping the gap.`;
    } else if (i >= 2) {
      badge.set("θ, φ LOCALLY INACCESSIBLE", "entangle");
      corr.innerHTML = `Nothing measurable links A and B yet — no gate has bridged the regions. ` +
        `(At t = 4 the correlation will be <span class="num">cos²½(θ−φ)</span>.)`;
    } else {
      badge.set(i === 0 ? "CLEAN" : "ENTANGLED PAIR", i === 0 ? "branch" : "entangle");
      corr.innerHTML = `Nothing measurable links A and B yet — no gate has bridged the regions.`;
    }

    // MONEY SHOT: at t≥2, Q3 carries all of φ, yet a local measurement on Q3
    // alone is byte-for-byte identical for φ vs φ+90° — while the descriptor
    // matrix genuinely differs. Locally inaccessible information, proven.
    if (i >= 2) {
      const netA = netAt(i, theta, phi);
      const netB = netAt(i, theta, phi + Math.PI / 2);
      const rd = (nw) => { const b = blochVector(nw, 2); return `local readout ⟨q3⟩ = (${fmtNum(b[0])}, ${fmtNum(b[1])}, ${fmtNum(b[2])})`; };
      const sA = rd(netA), sB = rd(netB);
      const mdiff = Math.max(
        maxAbsDiff(netA.q[2].x, netB.q[2].x),
        maxAbsDiff(netA.q[2].y, netB.q[2].y),
        maxAbsDiff(netA.q[2].z, netB.q[2].z));
      moneyTitle.textContent = "What a local measurement on Q3 sees — at φ vs at φ+90°:";
      moneyWrap.replaceChildren(moneyShot(sA, sB, { label: "characters" }).el);
      moneyNote.innerHTML = `Every local outcome on Q3 is unchanged — yet Q3's descriptor matrix moved by ` +
        `<span class="num">${fmtSci(Math.max(mdiff, 1e-6), 1)}</span> when φ changed. ` +
        `<span style="color:var(--violet)">The information about φ really is in Q3 — it is just locally inaccessible.</span>`;
    } else {
      moneyTitle.textContent = "";
      moneyWrap.replaceChildren();
      moneyNote.textContent = "";
    }
  }
}
