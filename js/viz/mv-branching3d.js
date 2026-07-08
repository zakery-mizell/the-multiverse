/* mv-branching3d.js — a genuine three.js scene of the branching structure of
 * the multiverse through time (the fail-listed 3D aid; VAL-MV-003).
 *
 * Time runs left to right. A single homogeneous ensemble (one worldline)
 * DIFFERENTIATES, during an episode of quantum motion, into four fungible
 * classical universes (a cyan family — four shades of the one "universe"
 * colour); the universes run in parallel through the classical middle; then a
 * second episode of quantum motion makes them INTERFERE and RE-FUSE pairwise
 * into definite answers (amber records). The out-of-plane wiggle during the two
 * quantum periods says: there, the strands are one coherent quantum motion with
 * no separate identity; VIOLET re-mixing halos bloom over those regions to mark
 * the interference. In the classical middle the strands straighten into
 * genuine, individually measurable universes.
 *
 * Upgrades to reference craft: additive-glow strands + halos (no box-shadow),
 * strict semantic colour (cyan universes / amber records / violet interference),
 * a TIME → axis label, and a live phase badge that names what the sweep is
 * currently doing (differentiate / 4 universes / re-fuse). Drag to orbit; it
 * also drifts slowly on its own (paused for reduced motion / offscreen / hidden
 * tab — all handled by createScene).
 */

import { createScene } from "../three-scene.js";
import { COLORS, BRANCH_KEYS, MULT, GREEK, REDUCED, buildViz, branchColor } from "./mv-common.js";
import { makeBadge } from "./kit.js";

const SPAN_X = 6;
const BRANCH_Y = [-1.5, -0.5, 0.5, 1.5];
const PAIR = [0, 0, 1, 1];
const MERGE_Y = [-1.0, 1.0];

export default function init(host, harness) {
  const rm = harness?.reducedMotion ?? REDUCED;

  const api = buildViz(host, {
    ariaLabel: "3D world-lines: one ensemble differentiates into four parallel universes, then interferes and re-fuses into two definite outcomes.",
    hint: "Drag to orbit. Watch the phase badge as the glowing beads sweep along time.",
    caption: "<strong>The branching structure through time.</strong> One worldline <span style=\"color:var(--violet)\">differentiates</span> into four <span style=\"color:var(--cyan)\">universes</span> (widths ∝ multiplicity 2, 4, 1, 5), which run in parallel, then <span style=\"color:var(--violet)\">interfere and re-fuse</span> into definite <span style=\"color:var(--amber)\">answers</span>. The wiggle marks the quantum episodes, where the strands have no separate identity — a mere heap of classical worlds could never re-join like this.",
    fallback: "A 3D diagram in which a single strand splits into four parallel world-lines, which later merge pairwise into two, with the quantum regions shown wavering out of plane.",
  });

  const legend = document.createElement("div");
  legend.className = "mv3d-legend";
  legend.innerHTML =
    `<span class="mv3d-phase mv3d-phase--q1">quantum U · differentiate</span>` +
    `<span class="mv3d-phase mv3d-phase--c">classical · 4 universes</span>` +
    `<span class="mv3d-phase mv3d-phase--q2">quantum U⁻¹ · interfere &amp; re-fuse</span>`;
  api.stage.appendChild(legend);

  const badge = makeBadge("QUANTUM · DIFFERENTIATING", "entangle");
  const badgeWrap = document.createElement("div");
  badgeWrap.className = "mv3d-badge";
  badgeWrap.appendChild(badge.el);
  api.stage.appendChild(badgeWrap);

  const axis = document.createElement("div");
  axis.className = "mv3d-axis";
  axis.textContent = "time →";
  api.stage.appendChild(axis);

  return createScene(api.stage, ({ THREE, scene, camera }) => {
    camera.position.set(0, 1.5, 6.6);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const key = new THREE.DirectionalLight(0xffffff, 0.95);
    key.position.set(3, 5, 4);
    scene.add(key);

    const world = new THREE.Group();
    scene.add(world);

    const col = {
      alpha: new THREE.Color(branchColor("alpha")),
      beta: new THREE.Color(branchColor("beta")),
      gamma: new THREE.Color(branchColor("gamma")),
      delta: new THREE.Color(branchColor("delta")),
    };
    const VIOLET = new THREE.Color(COLORS.violet());
    const AMBER = new THREE.Color(COLORS.amber());

    const clamp01 = (x) => Math.min(1, Math.max(0, x));
    const smooth = (e0, e1, x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
    const q = (u) => clamp01((0.22 - u) / 0.22) + clamp01((u - 0.78) / 0.22);

    function yAt(u, i) {
      const startY = 0, midY = BRANCH_Y[i], endY = MERGE_Y[PAIR[i]];
      if (u < 0.22) return startY + (midY - startY) * smooth(0, 0.22, u);
      if (u > 0.78) return midY + (endY - midY) * smooth(0.78, 1, u);
      return midY;
    }
    const xAt = (u) => (u - 0.5) * SPAN_X;
    const zAt = (u, phase) => 0.55 * q(u) * Math.sin(u * 9 + phase);

    const branches = BRANCH_KEYS.map((k, i) => ({ key: k, i, mult: MULT[k], color: col[k] }));
    const SAMPLES = 90;
    const markers = [];
    const curvePts = [];

    for (const br of branches) {
      const phase = br.i * 1.7;
      const pts = [];
      for (let s = 0; s <= SAMPLES; s++) {
        const u = s / SAMPLES;
        pts.push(new THREE.Vector3(xAt(u), yAt(u, br.i), zAt(u, phase)));
      }
      curvePts[br.i] = pts;
      const curve = new THREE.CatmullRomCurve3(pts);
      const radius = 0.035 + br.mult * 0.013;
      const geo = new THREE.TubeGeometry(curve, 150, radius, 12, false);
      const mat = new THREE.MeshStandardMaterial({
        color: br.color, roughness: 0.4, metalness: 0.1,
        emissive: br.color, emissiveIntensity: 0.35,
        transparent: true, opacity: 0.97,
      });
      world.add(new THREE.Mesh(geo, mat));

      // additive-glow shell around each strand (no shadows — pure glow)
      const glowGeo = new THREE.TubeGeometry(curve, 120, radius + 0.05, 10, false);
      const glowMat = new THREE.MeshBasicMaterial({
        color: br.color, transparent: true, opacity: 0.14,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      world.add(new THREE.Mesh(glowGeo, glowMat));

      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(radius + 0.06, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: br.color, emissiveIntensity: 0.85, roughness: 0.3 })
      );
      world.add(bead);
      markers.push({ bead, mat: bead.material, phase, i: br.i, color: br.color });
    }

    // violet re-mixing halos over the two quantum regions (interference marks)
    const haloGeo = new THREE.SphereGeometry(1, 24, 20);
    const makeHalo = (x, r) => {
      const m = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({
        color: VIOLET, transparent: true, opacity: 0.10,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      m.position.set(x, 0, 0);
      m.scale.setScalar(r);
      world.add(m);
      return m;
    };
    const haloIn = makeHalo(xAt(0.11), 1.1);
    const haloOut = makeHalo(xAt(0.89), 1.35);

    // endpoint nodes: single cyan input, two re-fused AMBER answer-records
    const nodeMat = (c, e) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.3 });
    const inNode = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 20), nodeMat(col.beta, 0.6));
    inNode.position.set(xAt(0), 0, 0);
    world.add(inNode);
    for (let p = 0; p < MERGE_Y.length; p++) {
      const out = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 20), nodeMat(AMBER, 0.7));
      out.position.set(xAt(1), MERGE_Y[p], 0);
      world.add(out);
    }

    const grid = new THREE.GridHelper(8, 16, new THREE.Color(COLORS.edgeStrong()), new THREE.Color(COLORS.edge()));
    grid.position.y = -2.15;
    grid.material.opacity = 0.3;
    grid.material.transparent = true;
    world.add(grid);

    // ----- manual orbit + gentle auto-drift -----
    let targetRotY = -0.5, targetRotX = 0.18, dragging = false, lastX = 0, lastY = 0;
    const dragTarget = api.stage.querySelector("canvas") || api.stage;
    dragTarget.style.touchAction = "none";
    dragTarget.style.cursor = "grab";
    const onDown = (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; dragTarget.style.cursor = "grabbing"; dragTarget.setPointerCapture?.(e.pointerId); };
    const onMove = (e) => {
      if (!dragging) return;
      targetRotY += (e.clientX - lastX) * 0.007;
      targetRotX = Math.max(-0.5, Math.min(0.7, targetRotX + (e.clientY - lastY) * 0.005));
      lastX = e.clientX; lastY = e.clientY;
    };
    const onUp = (e) => { dragging = false; dragTarget.style.cursor = "grab"; dragTarget.releasePointerCapture?.(e.pointerId); };
    dragTarget.addEventListener("pointerdown", onDown);
    dragTarget.addEventListener("pointermove", onMove);
    dragTarget.addEventListener("pointerup", onUp);
    dragTarget.addEventListener("pointerleave", onUp);

    world.rotation.set(targetRotX, targetRotY, 0);

    let lastPhase = "";
    function phaseFor(u) {
      if (u < 0.22) return ["QUANTUM · DIFFERENTIATING", "entangle"];
      if (u > 0.78) return ["QUANTUM · INTERFERING & RE-FUSING", "entangle"];
      return ["CLASSICAL · 4 PARALLEL UNIVERSES", "branch"];
    }

    return {
      onFrame(dt, elapsed) {
        if (!rm && !dragging) targetRotY += dt * 0.12;
        world.rotation.y += (targetRotY - world.rotation.y) * 0.12;
        world.rotation.x += (targetRotX - world.rotation.x) * 0.12;

        const u = rm ? 0.5 : ((elapsed * 0.14) % 1 + 1) % 1;
        const idx = Math.max(0, Math.min(SAMPLES, Math.floor(u * SAMPLES)));
        const qq = q(u);
        for (const m of markers) {
          m.bead.position.copy(curvePts[m.i][idx]);
          // beads glow brighter (more "alive") in the classical middle;
          // tint toward violet during the quantum episodes
          m.mat.emissiveIntensity = 0.5 + (1 - qq) * 0.7;
          m.mat.emissive.copy(m.color).lerp(VIOLET, qq * 0.7);
        }
        // pulse the interference halos on a slow sine
        const pulse = 0.08 + 0.06 * (0.5 + 0.5 * Math.sin(elapsed * 1.6));
        haloIn.material.opacity = pulse;
        haloOut.material.opacity = pulse * 1.15;

        const [text, kind] = phaseFor(u);
        if (text !== lastPhase) { badge.set(text, kind); lastPhase = text; }
      },
      dispose() {
        dragTarget.removeEventListener("pointerdown", onDown);
        dragTarget.removeEventListener("pointermove", onMove);
        dragTarget.removeEventListener("pointerup", onUp);
        dragTarget.removeEventListener("pointerleave", onUp);
      },
    };
  }, { camera: { fov: 50, z: 6.6 }, alpha: true });
  void GREEK;
}
