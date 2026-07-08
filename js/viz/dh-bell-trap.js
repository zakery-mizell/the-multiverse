/* dh-bell-trap.js — §7 aid: Bell's theorem refutes single-valued outcomes,
 * NOT locality (VAL-DH-003 aid f, part 1).
 *
 * Play the local hidden-variable theorist. In each run you must assign a single
 * definite outcome a ∈ {0,1} to each of three measurement settings 0°, 120°,
 * 240° (eqs. 44–46 use exactly these). Quantum theory forces every pair of
 * settings to DISAGREE with probability sin²(60°) = ¾, so the three
 * disagreement-probabilities should sum to 9/4 = 2.25. But in any single run at
 * most TWO of the three pairs can disagree — three single-valued bits can never
 * make all three pairs differ — so no mixture of runs can beat 2. The premise
 * that fails is single-valued outcomes; locality is never used. In the
 * multiverse there simply is no single actual triple: all outcomes are real.
 */
import { h, tex, makeBadge, makeCallout } from "./dh-common.js";

const SETTINGS = ["0°", "120°", "240°"];
const QM_TARGET = 2.25; // 3 × sin²(60°) = 3 × 3/4

export default function init(el) {
  let run = [0, 0, 0];
  const samples = []; // recorded runs

  const root = h("div", { class: "dh-trap" });
  el.append(root);

  // --- current run: three lamps ---
  const lamps = h("div", { class: "dh-bits", style: "gap:1rem" });
  const lampEls = SETTINGS.map((lbl, i) => {
    const val = h("span", { class: "bit dh-clickable" });
    const wrap = h("label", { style: "display:inline-flex;flex-direction:column;align-items:center;gap:.3rem;font-family:var(--font-ui);font-size:.75rem;color:var(--ink-muted)" },
      `setting ${lbl}`, val);
    val.addEventListener("click", () => { run[i] ^= 1; render(); });
    lamps.append(wrap);
    return val;
  });

  const pairLine = h("div", { class: "dh-verdict" });
  const badge = makeBadge("NO RUNS YET", "branch");

  // --- meters: the three forced pair-disagreement probabilities ---
  const pairNames = ["0° vs 120°", "120° vs 240°", "0° vs 240°"];
  const meters = pairNames.map((nm) => {
    const fill = h("span", { class: "fill" });
    const bar = h("span", { class: "bar" }, fill, h("span", { class: "target", style: "left:75%" }));
    const req = h("span", { class: "req" }, "¾");
    return { row: h("div", { class: "dh-meter" }, h("span", {}, nm), bar, req), fill };
  });

  // --- running sum meter vs QM 2.25 (max 3) ---
  const sumFill = h("span", { class: "fill" });
  const sumBar = h("span", { class: "bar" }, sumFill, h("span", { class: "target", style: "left:" + (QM_TARGET / 3 * 100) + "%" }));
  const sumVal = h("span", { class: "req" }, "0.00");
  const sumMeter = h("div", { class: "dh-meter" }, h("span", {}, "Σ disagreement (your runs)"), sumBar, sumVal);

  const controls = h("div", { class: "dh-controls" },
    h("button", { class: "dh-btn", type: "button", onclick: () => { samples.push(run.slice()); render(); } }, "record this run"),
    h("button", { class: "dh-btn", type: "button", onclick: () => { run = [Math.random() < .5 ? 0 : 1, Math.random() < .5 ? 0 : 1, Math.random() < .5 ? 0 : 1]; samples.push(run.slice()); render(); } }, "random run"),
    h("button", { class: "dh-btn", type: "button", onclick: () => { samples.length = 0; render(); } }, "clear"));

  const forced = h("div", { class: "formula-block" });
  tex(h("div", { class: "tex tex-display" }), ""); // ensure class present
  const f1 = h("div", { class: "tex tex-display" });
  tex(f1, "\\overline{a(\\theta_i)\\,a(\\theta_j)} = \\tfrac12\\cos^2\\tfrac12(\\theta_i-\\theta_j),\\qquad \\overline{a}=\\tfrac12", true);
  const f2 = h("div", { class: "tex tex-display" });
  tex(f2, "\\tfrac12 \\;\\le\\; \\tfrac38 \\quad(\\text{eq. 46}) \\;\\Rightarrow\\; \\text{contradiction}", true);
  forced.append(f1, f2);

  const verdict = h("div", { class: "dh-verdict" });

  root.append(
    h("p", { class: "dh-note" }, "Assign a single definite outcome to each setting (click to flip 0/1), then record the run. Try to make all three pairs disagree."),
    lamps, pairLine,
    h("p", { class: "dh-panel-title" }, "Quantum theory forces each pair to disagree ¾ of the time:"),
    ...meters.map((m) => m.row), sumMeter,
    h("div", { class: "dh-badge-row" }, badge.el),
    controls, forced, verdict,
    makeCallout("An interpretation — the Everett / Deutsch reading",
      "Bell's theorem refutes single-valued outcomes, not locality. The local theory of §2 never assigns a single actual triple: in the multiverse all three outcomes are real, so there is nothing here to assign in the first place. The world stays local.", "entangle"));

  function render() {
    lampEls.forEach((elm, i) => { elm.textContent = String(run[i]); elm.classList.toggle("on", !!run[i]); });
    const pairs = [[0, 1], [1, 2], [0, 2]];
    const nowDiffer = pairs.map(([a, b]) => run[a] !== run[b]);
    const nDiff = nowDiffer.filter(Boolean).length;
    pairLine.innerHTML = `This run disagrees on <span class="num">${nDiff}</span> of 3 pairs. ` +
      (nDiff < 3 ? "Notice you can never reach 3 — three single bits always leave at least one pair equal." : "");

    // achieved averages over recorded samples
    const M = samples.length;
    const pdiff = pairs.map(([a, b]) => M ? samples.filter((s) => s[a] !== s[b]).length / M : 0);
    meters.forEach((m, k) => {
      m.fill.style.width = (pdiff[k] * 100) + "%";
      m.fill.classList.toggle("ok", Math.abs(pdiff[k] - 0.75) < 0.06 && M > 0);
    });
    const sum = pdiff.reduce((s, v) => s + v, 0);
    sumFill.style.width = (sum / 3 * 100) + "%";
    sumFill.classList.toggle("ok", sum >= QM_TARGET - 1e-9);
    sumVal.textContent = sum.toFixed(2);
    if (M === 0) badge.set("NO RUNS YET", "branch");
    else if (sum <= 2 + 1e-9) badge.set(`Σ = ${sum.toFixed(2)} · CAPPED AT 2 (QM NEEDS 2.25)`, "entangle");
    else badge.set(`Σ = ${sum.toFixed(2)} · CHECK RUNS`, "info");

    verdict.innerHTML = M === 0
      ? "Record some runs. Quantum theory needs the three disagreement-probabilities to sum to <span class=\"num\">2.25</span>."
      : (sum <= 2 + 1e-9
        ? `Over ${M} run${M > 1 ? "s" : ""} the sum is <span class="num">${sum.toFixed(2)}</span> — <span class="bad">capped at 2</span>, and it always will be. No single-valued strategy, local or not, can reach quantum theory's 2.25. <strong>The false premise is single-valued outcomes</strong> (§7): the local theory of §2, §4 never assigns them, so Bell's theorem leaves its locality untouched. In the multiverse all three outcomes are actual — there is no single triple to assign.`
        : `Sum ${sum.toFixed(2)} — impossible for genuine single-valued runs; check your recorded runs.`);
  }
  render();
}
