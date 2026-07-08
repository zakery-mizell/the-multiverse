/* bp-computation3d.js — §7: computing across the multiverse.
 *
 * Deutsch's three-act picture of a quantum algorithm, in 3D, time left→right:
 *   Act I  — one amber ensemble holds the input, entering a violet quantum blur
 *            where there are no separate worlds at all;
 *   Act II — out of the blur condense several parallel CLASSICAL branches (cyan),
 *            each running one computation side by side;
 *   Act III— a final violet fold recombines them: interference makes the wrong-
 *            answer branches cancel (dim to nothing) while the surviving answer
 *            reinforces and reads out as a single amber output ensemble.
 *
 * A Step button walks the three acts; a badge names the current one. Semantic
 * colour is strict — amber = the ensemble that holds the answer, cyan = the
 * differentiated parallel branches, violet = the quantum episodes with no
 * separate worlds. Built once; the loop eases opacities and moves glow beads.
 * Drag to orbit.
 */
import { createScene } from "../three-scene.js";
import {
  scaffold, orbit, glowSprite, makeLabel, kicker, legend,
  branch, info, entangle, inks, clamp01, lerp, REDUCED, h,
} from "./bp-common.js";
import { makeBadge } from "./kit.js";

const NB = 6;                 // parallel branches
const SURV = 3;               // the surviving (right-answer) branch
const BX1 = -2.4, BX2 = 2.4;  // the two quantum-blur fold points
const XIN = -4.3, XOUT = 4.3;

const ACTS = [
  ["ACT I · ONE ENSEMBLE HOLDS THE INPUT", "info"],
  ["ACT II · PARALLEL CLASSICAL BRANCHES", "branch"],
  ["ACT III · INTERFERENCE — WRONG ANSWERS CANCEL", "entangle"],
];

export default function init(el, harness) {
  const rm = harness?.reducedMotion ?? REDUCED;
  const { stage } = scaffold(el, { ratio: 0.6, minH: 400, maxH: 560 });

  const badge = makeBadge(ACTS[0][0], ACTS[0][1]);
  const readout = h("span.live-readout");
  const hint = h("p.viz-hint", {}, "Step through the three acts. The power is in the recombination, not just the spreading. Drag to orbit.");
  const controls = h("div.viz-controls", {},
    h("div.ctl-group", {},
      h("button", { type: "button" }, "Step ▸"),
      h("button", { type: "button" }, "Reset")),
    badge.el, readout);
  const btnStep = controls.querySelectorAll("button")[0];
  const btnReset = controls.querySelectorAll("button")[1];
  el.append(hint, controls,
    legend([["info", "input / output ensemble"], ["branch", "parallel computations"], ["entangle", "quantum blur — no separate worlds"]]));
  el.setAttribute("role", "img");
  el.setAttribute("aria-label",
    "A computation that starts as one amber strand, blurs through a violet quantum region, fans into several parallel cyan branches, then folds back so interference cancels the wrong-answer branches and leaves a single amber output.");

  const S = { act: 0, step: null, reset: null };

  const scene = createScene(stage, ({ THREE, scene, camera, renderer }) => {
    camera.position.set(0, 1.3, 9.4);
    camera.lookAt(0, 0, 0);
    scene.fog = new THREE.Fog(new THREE.Color(inks().bg0).getHex(), 10, 20);
    scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x0a0e18, 0.5));
    scene.add(new THREE.AmbientLight(0xffffff, 0.45));
    const dir = new THREE.DirectionalLight(0xffffff, 0.7); dir.position.set(3, 5, 4); scene.add(dir);

    const world = new THREE.Group();
    scene.add(world);

    const CYAN = new THREE.Color(branch());
    const AMBER = new THREE.Color(info());
    const VIOLET = new THREE.Color(entangle());

    const tubeMat = (c, e) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.4, transparent: true, opacity: 1 });
    const mkTube = (curve, radius, c, e) => { const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, radius, 12, false), tubeMat(c, e)); world.add(m); return m; };

    // input + output strands (amber ensembles)
    const inCurve = new THREE.LineCurve3(new THREE.Vector3(XIN, 0, 0), new THREE.Vector3(BX1, 0, 0));
    const outCurve = new THREE.LineCurve3(new THREE.Vector3(BX2, 0, 0), new THREE.Vector3(XOUT, 0, 0));
    const inTube = mkTube(inCurve, 0.09, AMBER, 0.5);
    const outTube = mkTube(outCurve, 0.09, AMBER, 0.5);

    // parallel branch tubes
    const branches = [];
    for (let i = 0; i < NB; i++) {
      const yb = (i - (NB - 1) / 2) * 0.62;
      const zb = 0.55 * Math.sin(i * 1.9);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(BX1, 0, 0),
        new THREE.Vector3(-1.4, yb, zb),
        new THREE.Vector3(1.4, yb, zb),
        new THREE.Vector3(BX2, 0, 0),
      ]);
      const tube = mkTube(curve, 0.05, CYAN, 0.4);
      const bead = glowSprite(THREE, CYAN.getHex(), 0.34, 0);
      world.add(bead);
      branches.push({ curve, tube, bead, yb, phase: i * 0.16, surviving: i === SURV, op: 0.12, opT: 0.12, flash: 0 });
    }

    // input/output beads
    const inBead = glowSprite(THREE, AMBER.getHex(), 0.38, 0); world.add(inBead);
    const outBead = glowSprite(THREE, AMBER.getHex(), 0.4, 0); world.add(outBead);

    // violet blur zones (no separate worlds)
    const mkBlur = (x) => {
      const halo = glowSprite(THREE, VIOLET.getHex(), 1.5, 0.35); halo.position.set(x, 0, 0); world.add(halo);
      const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.6, 22, 18),
        new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
      bubble.position.set(x, 0, 0); world.add(bubble);
      return { halo, bubble };
    };
    const blur1 = mkBlur(BX1), blur2 = mkBlur(BX2);

    // endpoint nodes
    const nodeMat = (c) => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: c, emissiveIntensity: 0.8, roughness: 0.3 });
    const inNode = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 18), nodeMat(AMBER)); inNode.position.set(XIN, 0, 0); world.add(inNode);
    const outNode = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 18), nodeMat(AMBER)); outNode.position.set(XOUT, 0, 0); world.add(outNode);

    // labels
    const mkL = (t, c, x, y, wH = 0.28) => { const l = makeLabel(THREE, t, { color: c, worldH: wH, px: 40 }); l.position.set(x, y, 0); world.add(l); return l; };
    mkL("input", "#ffc36b", XIN, -0.5);
    mkL("answer", "#ffc36b", XOUT, -0.5);
    mkL("no separate worlds", "#b48cff", BX1, -1.7, 0.26);
    mkL("interference", "#b48cff", BX2, -1.7, 0.26);
    mkL("time →", inks().faint, 0, -2.5, 0.32);

    const ctrl = orbit(renderer.domElement, world, { yaw: -0.28, pitch: 0.14, spin: 0.05, rm });

    let curAct = 0, actT = 0;
    S.step = () => { curAct = (curAct + 1) % 3; actT = 0; };
    S.reset = () => { curAct = 0; actT = 0; };

    const easeOp = (o, t, dt) => o + (t - o) * Math.min(1, dt * 4);
    const tmp = new THREE.Vector3();

    return {
      onFrame(dt, elapsed) {
        ctrl.tick(dt);
        actT += dt;
        S.act = curAct;

        // per-act targets
        const inT = curAct === 0 ? 1.0 : curAct === 1 ? 0.32 : 0.16;
        const outT = curAct === 2 ? 1.0 : 0.0;
        inTube.material.opacity = easeOp(inTube.material.opacity, inT, dt);
        inTube.material.emissiveIntensity = 0.3 + 0.5 * inTube.material.opacity;
        outTube.material.opacity = easeOp(outTube.material.opacity, outT, dt);
        outTube.material.emissiveIntensity = 0.3 + 0.6 * outTube.material.opacity;
        outNode.material.emissiveIntensity = 0.4 + 0.6 * outTube.material.opacity;

        for (const b of branches) {
          let opT;
          if (curAct === 0) opT = 0.12;
          else if (curAct === 1) opT = 1.0;
          else opT = b.surviving ? 1.0 : 0.05;
          b.op = easeOp(b.op, opT, dt);
          b.tube.material.opacity = b.op;
          // cancel flash: non-survivors bloom violet then die as Act III opens
          if (curAct === 2 && !b.surviving) {
            const f = clamp01(1 - actT / 0.9) * clamp01(actT / 0.15);
            b.tube.material.emissive.copy(CYAN).lerp(VIOLET, 0.6 * f + (1 - b.op) * 0.4);
            b.tube.material.emissiveIntensity = 0.2 + 0.9 * f;
          } else {
            b.tube.material.emissive.copy(CYAN);
            b.tube.material.emissiveIntensity = b.surviving && curAct === 2 ? 0.9 : 0.25 + 0.4 * b.op;
          }
          // beads
          const u = rm ? 0.5 : (((elapsed * 0.22 + b.phase) % 1) + 1) % 1;
          b.bead.position.copy(b.curve.getPoint(u));
          const beadOn = curAct === 1 ? b.op : (curAct === 2 && b.surviving ? 1 : 0);
          b.bead.material.opacity = beadOn * (0.4 + 0.5 * Math.sin(u * Math.PI));
        }

        // input / output beads
        const uin = rm ? 0.6 : ((elapsed * 0.4) % 1 + 1) % 1;
        inBead.position.copy(inCurve.getPoint(uin));
        inBead.material.opacity = (curAct === 0 ? 1 : 0) * (0.4 + 0.5 * Math.sin(uin * Math.PI));
        const uout = rm ? 0.5 : ((elapsed * 0.4) % 1 + 1) % 1;
        outBead.position.copy(outCurve.getPoint(uout));
        outBead.material.opacity = (curAct === 2 ? 1 : 0) * (0.4 + 0.5 * Math.sin(uout * Math.PI));

        // blur pulsing: strong at the active fold
        const p = 0.5 + 0.5 * Math.sin(elapsed * 2);
        blur1.halo.material.opacity = (curAct === 0 ? 0.5 : 0.28) + 0.12 * p;
        blur1.bubble.material.opacity = (curAct === 0 ? 0.16 : 0.08) + 0.05 * p;
        blur2.halo.material.opacity = (curAct === 2 ? 0.55 : 0.18) + 0.14 * p;
        blur2.bubble.material.opacity = (curAct === 2 ? 0.18 : 0.06) + 0.06 * p;
        blur2.bubble.scale.setScalar(1 + (curAct === 2 ? 0.25 * p : 0));

        if (badge.el.textContent !== ACTS[curAct][0]) badge.set(ACTS[curAct][0], ACTS[curAct][1]);
        readout.innerHTML = curAct === 2
          ? `branches: <span style="color:var(--cyan)">${NB} parallel</span> → <span style="color:var(--amber)">1 survives</span>`
          : `branches: <span style="color:var(--cyan)">${NB} parallel computations</span>`;
        void tmp;
      },
      dispose() { ctrl.dispose(); },
    };
  }, { camera: { fov: 46, z: 9.4, far: 40 }, alpha: true });

  const kick = kicker(scene, rm, 1400);
  btnStep.addEventListener("click", () => { S.step && S.step(); kick(); });
  btnReset.addEventListener("click", () => { S.reset && S.reset(); kick(); });
  return scene;
}
