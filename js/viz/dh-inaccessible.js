/* dh-inaccessible.js — Interactive 3: locally inaccessible information (§6).
 *
 * The paper's own classical example: a one-time pad. Alice's text is XORed with
 * a shared random key to make a cyphertext. Region A then holds only the
 * cyphertext, region B only the key — each looks like pure noise. A live bit-
 * diff PROVES it: cyphertext vs text differ in many bits (A reveals nothing),
 * yet reunite the two regions and recovered-vs-original shows 0 of 8 bits
 * differ. The text was never in A alone or B alone; it lived in the correlation
 * between them — exactly like locally inaccessible quantum information. No
 * collapse, no jump — a cyphertext and its key.
 */
import { h, moneyShot, makeBadge, makeCallout, semanticLegend } from "./dh-common.js";

const N = 8;
const rnd = () => (Math.random() < 0.5 ? 0 : 1);
const bitStr = (bits) => bits.join("");

export default function init(el) {
  let text = [0, 1, 1, 0, 1, 0, 0, 1];
  let key = Array.from({ length: N }, rnd);
  let united = false;

  const root = h("div", { class: "dh-otp" });
  el.append(root);

  const bitRow = (bits, { editable } = {}) => {
    const row = h("div", { class: "dh-bits" });
    bits.forEach((b, i) => {
      const cell = h("span", { class: "bit" + (b ? " on" : "") }, String(b));
      if (editable) {
        cell.classList.add("dh-clickable");
        cell.addEventListener("click", () => { text[i] ^= 1; render(); });
      }
      row.append(cell);
    });
    return row;
  };

  const cipher = () => text.map((b, i) => b ^ key[i]);
  const recovered = () => cipher().map((c, i) => c ^ key[i]);

  const textWrap = h("div");
  const cipherWrap = h("div");
  const keyWrap = h("div");
  const recWrap = h("div");
  const badge = makeBadge("LOCALLY INACCESSIBLE", "entangle");

  const controls = h("div", { class: "dh-controls" },
    h("button", { class: "dh-btn", type: "button", onclick: () => { key = Array.from({ length: N }, rnd); render(); } }, "new random key"),
    h("button", { class: "dh-btn", type: "button", onclick: () => { united = !united; render(); } }, "reunite regions ⇄"));

  const regions = h("div", { style: "display:flex;flex-wrap:wrap;gap:var(--space-3);" },
    h("div", { class: "dh-region-card", style: "--qc:var(--cyan)" },
      h("h4", {}, "Region A — holds the cyphertext"),
      cipherWrap,
      h("p", { class: "hint" }, "Alice discarded the plain text. This is all A has: random-looking bits.")),
    h("div", { class: "dh-region-card", style: "--qc:var(--cyan)" },
      h("h4", {}, "Region B — holds the key"),
      keyWrap,
      h("p", { class: "hint" }, "Bob has only the shared random string. Also pure noise on its own.")));

  // money shots
  const noiseTitle = h("p", { class: "dh-panel-title" });
  const noiseWrap = h("div");
  const recTitle = h("p", { class: "dh-panel-title" });
  const recMoney = h("div");
  const verdict = h("div", { class: "dh-verdict" });

  root.append(
    h("p", { class: "dh-note" }, "Click the text bits to edit Alice's message, then watch where its information goes."),
    h("div", { class: "dh-region-card", style: "--qc:var(--amber)" },
      h("h4", {}, "Alice's text (editable)"), textWrap,
      h("p", { class: "hint" }, "encoded as text ⊕ key = cyphertext")),
    h("div", { class: "dh-badge-row" }, badge.el),
    controls, regions,
    noiseTitle, noiseWrap,
    h("div", { class: "dh-region-card", style: "--qc:var(--amber)" },
      h("h4", {}, "Reunited: cyphertext ⊕ key"), recWrap),
    recTitle, recMoney,
    verdict,
    makeCallout("The information lives in the correlation",
      "Neither region holds the text; it sits in the relationship between the cyphertext and the key. This is the classical twin of locally inaccessible quantum information — genuinely present, readable only when the two systems are brought together.", "entangle"),
    semanticLegend(["info", "active", "ent"]));

  function render() {
    textWrap.replaceChildren(bitRow(text, { editable: true }));
    cipherWrap.replaceChildren(bitRow(cipher()));
    keyWrap.replaceChildren(bitRow(key));

    // money shot 1: region A (cyphertext) vs Alice's text — many bits differ ⇒ noise
    noiseTitle.textContent = "Region A's bits vs Alice's text — how much does A reveal?";
    const { el: noiseEl, diffCount } = moneyShot(bitStr(text), bitStr(cipher()), { label: "bits" });
    noiseWrap.replaceChildren(noiseEl);

    const rec = recovered();
    recWrap.replaceChildren(united
      ? bitRow(rec)
      : h("p", { class: "hint", style: "margin:0" }, "— hidden until the two regions are brought together —"));

    if (united) {
      badge.set("TEXT RECOVERED", "info");
      recTitle.textContent = "Reunited (cyphertext ⊕ key) vs Alice's original text:";
      recMoney.replaceChildren(moneyShot(bitStr(text), bitStr(rec), { label: "bits" }).el);
      verdict.innerHTML = '<span class="ok">The text is back, bit for bit.</span> It was never in A alone or B alone — it lived in the <em>correlation</em> between them, exactly like locally inaccessible quantum information. Bringing the systems together is what makes it readable.';
    } else {
      badge.set("LOCALLY INACCESSIBLE", "entangle");
      recTitle.textContent = "";
      recMoney.replaceChildren();
      verdict.innerHTML = `Region A on its own differs from the text in <span class="num">${diffCount}</span> of ${N} bits — you learn nothing about the message. Region B alone: also pure noise. The information about the text is genuinely present — but it is <span style="color:var(--violet)">locally inaccessible</span> in each region.`;
    }
  }
  render();
}
