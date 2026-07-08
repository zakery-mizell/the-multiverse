/* dh-gates-3d.js — GENUINE three.js scene (the required 3D aid; §3).
 *
 * A Bloch-style stage carrying the descriptor (expectation) vectors ⟨q⟩ of TWO
 * qubits, each an additively-glowing arrow. Gates from the paper act on the
 * descriptors in the Heisenberg picture (not/√not/Hadamard/R_x(θ); cnot). Two
 * lessons are visible at once:
 *   • a gate on the selected qubit moves ONLY its arrow — and the bystander
 *     qubit's WHOLE descriptor is diffed before/after, proving 0 characters
 *     change (Einstein's criterion, eq. 7);
 *   • entangling the pair with cnot collapses each local arrow to the origin
 *     and lights a violet ENTANGLED badge: the information is still there, but
 *     it has become locally inaccessible.
 * The arrows are driven by the dh-quantum engine; nothing is decorative.
 */
import { createScene } from "../three-scene.js";
import {
  makeNetwork, gateNot, gateSqrtNot, gateH, gateRx, gateCnot,
  blochVector, cloneNetwork, pauliDecompose,
} from "./dh-quantum.js";
import { h, button, cssVar, fmtNum, moneyShot, makeBadge, makeCallout, descPlain, semanticLegend } from "./dh-common.js";

export default function init(el) {
  let net = makeNetwork(2);
  let sel = 0; // selected qubit index
  const state = { target: [blochVector(net, 0), blochVector(net, 1)], entangled: false };

  const stage = h("div", { class: "dh-3d-stage" });
  const selWrap = h("span", {});
  const readout = h("div", { class: "dh-verdict" });
  const badge = makeBadge("PRODUCT STATE · LOCAL", "branch");
  const thetaVal = h("span", { class: "dh-value" }, "90°");
  const thetaSlider = h("input", { type: "range", min: "0", max: "360", value: "90", step: "5" });

  const moneyTitle = h("p", { class: "dh-panel-title" });
  const moneyWrap = h("div");
  const calloutWrap = h("div");

  const bystander = () => 1 - sel;

  const applyGate = (fn, label) => {
    const o = bystander();
    const before = descPlain(net, o, net.n, pauliDecompose);
    fn(net, sel);
    const after = descPlain(net, o, net.n, pauliDecompose);
    state.entangled = false;
    moneyTitle.textContent = `Bystander Q${o + 1}'s complete descriptor, before vs after ${label} on Q${sel + 1}:`;
    moneyWrap.replaceChildren(moneyShot(before, after, { label: "characters" }).el);
    calloutWrap.replaceChildren();
    refresh();
  };
  const applyCnot = () => {
    gateCnot(net, 1, 0); // target Q2, control Q1
    state.entangled = true;
    moneyTitle.textContent = "Both local descriptors now reference the other qubit:";
    moneyWrap.replaceChildren();
    calloutWrap.replaceChildren(makeCallout(
      "Entanglement, described locally",
      "cnot wove the two triples together. Each qubit's descriptor now carries a factor of the other's observables — that mutual reference IS the entanglement. Both Bloch arrows have collapsed to the centre: every local measurement reads 50/50. The information is still here; it has just become locally inaccessible.",
      "entangle"));
    refresh();
  };

  const controls = h("div", { class: "dh-controls" },
    h("label", {}, "act on ", selWrap),
    button("not", () => applyGate(gateNot, "not")),
    button("√not", () => applyGate(gateSqrtNot, "√not")),
    button("Hadamard", () => applyGate(gateH, "Hadamard")),
    button("Rx(θ)", () => applyGate((nw, k) => gateRx(nw, k, (+thetaSlider.value) * Math.PI / 180), "Rx(θ)")),
    h("label", {}, "θ ", thetaSlider, thetaVal),
    button("cnot (entangle)", () => applyCnot()),
    button("reset", () => {
      net = makeNetwork(2); state.entangled = false;
      moneyTitle.textContent = ""; moneyWrap.replaceChildren(); calloutWrap.replaceChildren();
      refresh();
    }));

  thetaSlider.addEventListener("input", () => { thetaVal.textContent = thetaSlider.value + "°"; });

  el.append(controls, stage,
    h("div", { class: "dh-badge-row" }, badge.el),
    readout, calloutWrap, moneyTitle, moneyWrap,
    semanticLegend(["active", "info", "ent"]));

  function buildSel() {
    selWrap.textContent = "";
    ["Q1", "Q2"].forEach((lbl, i) =>
      selWrap.append(button(lbl, () => { sel = i; refresh(); }, { pressed: i === sel })));
  }
  buildSel();

  function refresh() {
    Array.from(selWrap.children).forEach((b, i) => b.setAttribute("aria-pressed", String(i === sel)));
    state.target = [blochVector(net, 0), blochVector(net, 1)];
    const [b1, b2] = state.target;
    const mag = (v) => Math.hypot(v[0], v[1], v[2]);
    const anyHidden = mag(b1) < 1e-6 || mag(b2) < 1e-6;
    if (state.entangled || anyHidden) badge.set("ENTANGLED · LOCALLY INACCESSIBLE", "entangle");
    else badge.set("PRODUCT STATE · LOCALLY READABLE", "branch");
    const tag = (v) => mag(v) < 1e-6
      ? '<span style="color:var(--violet)">locally inaccessible (arrow at origin)</span>'
      : '<span style="color:var(--amber)">locally readable</span>';
    readout.innerHTML =
      `Q1 ⟨q⟩ = <span class="num">(${b1.map(fmtNum).join(", ")})</span> — ${tag(b1)}<br>` +
      `Q2 ⟨q⟩ = <span class="num">(${b2.map(fmtNum).join(", ")})</span> — ${tag(b2)}`;
  }
  refresh();

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return createScene(stage, ({ THREE, scene, camera }) => {
    camera.position.set(2.4, 1.8, 3.0);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const key = new THREE.DirectionalLight(0xffffff, 0.6); key.position.set(3, 4, 5); scene.add(key);

    const col = (name, fb) => new THREE.Color(cssVar(name, fb));

    // wire sphere
    const sph = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.MeshBasicMaterial({ color: col("--ink-faint", "#5c6478"), wireframe: true, transparent: true, opacity: 0.14 }));
    scene.add(sph);

    // axes qx (x, right), qz (y, up), qy (z, toward viewer)
    const axeslen = 1.35;
    const mkAxis = (dir) => {
      const g = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-dir.x * axeslen, -dir.y * axeslen, -dir.z * axeslen),
        new THREE.Vector3(dir.x * axeslen, dir.y * axeslen, dir.z * axeslen)]);
      return new THREE.Line(g, new THREE.LineBasicMaterial({ color: col("--ink-faint", "#5c6478"), transparent: true, opacity: 0.5 }));
    };
    scene.add(mkAxis(new THREE.Vector3(1, 0, 0)));
    scene.add(mkAxis(new THREE.Vector3(0, 1, 0)));
    scene.add(mkAxis(new THREE.Vector3(0, 0, 1)));

    const makeLabel = (txt, pos, color) => {
      const cv = document.createElement("canvas"); cv.width = 64; cv.height = 64;
      const c = cv.getContext("2d");
      c.fillStyle = color; c.font = "600 40px Inter, system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(txt, 32, 32);
      const tx = new THREE.CanvasTexture(cv);
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true }));
      spr.position.copy(pos); spr.scale.set(0.32, 0.32, 0.32); scene.add(spr);
    };
    const faint = cssVar("--ink-dim", "#98a0b5");
    makeLabel("qx", new THREE.Vector3(1.5, 0, 0), faint);
    makeLabel("qz", new THREE.Vector3(0, 1.5, 0), faint);
    makeLabel("qy", new THREE.Vector3(0, 0, 1.5), faint);

    // soft additive glow sprite (radial gradient) — the no-shadow glow look
    const glowTex = (() => {
      const cv = document.createElement("canvas"); cv.width = cv.height = 64;
      const c = cv.getContext("2d");
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.4, "rgba(255,255,255,0.4)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g; c.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(cv);
    })();

    const mkArrow = (colorHex) => {
      const a = new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 0), 1, colorHex, 0.22, 0.13);
      a.line.material.linewidth = 3;
      scene.add(a);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, color: colorHex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9,
      }));
      glow.scale.set(0.55, 0.55, 0.55);
      scene.add(glow);
      return { arrow: a, glow };
    };
    const arrows = [
      mkArrow(col("--cyan", "#6fd3ff").getHex()),
      mkArrow(col("--violet", "#b48cff").getHex()),
    ];
    const cur = [new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, -1, 0)];

    // violet halo ring that blooms when the pair is entangled (arrows at origin)
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.2, 40),
      new THREE.MeshBasicMaterial({ color: col("--violet", "#b48cff"), transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(halo);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12),
      new THREE.MeshBasicMaterial({ color: col("--ink-faint", "#5c6478") }));
    scene.add(dot);

    let ang = 0, haloA = 0;
    return {
      onFrame(dt) {
        ang += dt * 0.25;
        camera.position.x = Math.cos(ang * 0.4 + 0.7) * 3.9;
        camera.position.z = Math.sin(ang * 0.4 + 0.7) * 3.9;
        camera.position.y = 1.8;
        camera.lookAt(0, 0, 0);
        halo.quaternion.copy(camera.quaternion);
        let collapsed = false;
        for (let i = 0; i < 2; i++) {
          const b = state.target[i];
          const tgt = new THREE.Vector3(b[0], b[2], b[1]);
          if (reduced) cur[i].copy(tgt);
          else cur[i].lerp(tgt, Math.min(1, dt * 6));
          const len = cur[i].length();
          const A = arrows[i];
          if (len < 6e-2) {
            A.arrow.visible = false; A.glow.visible = false; collapsed = true;
          } else {
            A.arrow.visible = true; A.glow.visible = true;
            A.arrow.setDirection(cur[i].clone().normalize());
            A.arrow.setLength(len, 0.22 * Math.min(1, len + 0.4), 0.12);
            A.glow.position.copy(cur[i]);
            const pulse = reduced ? 0.9 : 0.75 + 0.25 * Math.sin(ang * 3 + i);
            A.glow.material.opacity = 0.85 * pulse;
          }
        }
        const wantHalo = state.entangled || collapsed;
        haloA += ((wantHalo ? 1 : 0) - haloA) * Math.min(1, dt * 4);
        const p = reduced ? 1 : 0.7 + 0.3 * Math.sin(ang * 2);
        halo.material.opacity = 0.7 * haloA * p;
        halo.scale.setScalar(1 + 0.12 * Math.sin(ang * 2) * haloA);
      },
    };
  }, { camera: { fov: 42, z: 4 }, alpha: true });
}
