/* bp-structure3d.js — §1 hero: the multiverse as ONE connected 3D structure of
 * worldline threads that repeatedly SPLIT and, in places, RE-FUSE — not a stack
 * of parallel sheets. Time runs left→right. A single cyan trunk differentiates
 * into a braided web of threads; at some junctions two threads re-merge (violet
 * re-mixing halos); wherever an outcome gets irreversibly recorded an amber
 * record bead sits on the thread. Glowing beads flow along every edge so the
 * whole object feels alive. Slow idle auto-drift + drag-orbit.
 *
 * Everett/Deutsch framing: the "worlds" are features of this one connected
 * quantum whole, carved out by where information flows — not separate universes
 * laid side by side. Built once; the loop only moves beads and eases rotation.
 */
import { createScene } from "../three-scene.js";
import {
  scaffold, orbit, glowSprite, makeLabel, legend, mulberry32,
  branch, info, entangle, inks, REDUCED,
} from "./bp-common.js";

const LAYERS = 9;
const X0 = -4.4, X1 = 4.4;

export default function init(el, harness) {
  const rm = harness?.reducedMotion ?? REDUCED;
  const { stage } = scaffold(el, { ratio: 0.6, minH: 400, maxH: 560 });

  const readout = document.createElement("span");
  readout.className = "live-readout";
  const controls = document.createElement("div");
  controls.className = "viz-controls";
  const hint = document.createElement("p");
  hint.className = "viz-hint";
  hint.textContent = "Drag to orbit the structure. It also drifts slowly on its own.";
  controls.append(
    legend([["branch", "worldline threads"], ["info", "information recorded"], ["entangle", "branches re-mix"]]),
    readout,
  );
  el.append(hint, controls);
  el.setAttribute("role", "img");
  el.setAttribute("aria-label",
    "A single connected three-dimensional structure of worldline threads that repeatedly split and, in places, re-fuse — one quantum whole, not parallel sheets.");

  /* ---------- build the branching graph (seeded, connected) ---------- */
  const rnd = mulberry32(0x5eed11);
  const xs = [];
  for (let k = 0; k < LAYERS; k++) xs.push(X0 + (X1 - X0) * (k / (LAYERS - 1)));

  const nodes = [];
  const edges = [];
  const mkNode = (layer) => { const n = { id: nodes.length, layer, y: 0, z: 0, split: false, merge: false, record: false }; nodes.push(n); return n; };

  let front = [mkNode(0)];
  const layerNodes = [front.slice()];
  for (let k = 1; k < LAYERS; k++) {
    const next = [];
    let i = 0;
    while (i < front.length) {
      const r = rnd();
      if (front.length >= 3 && i + 1 < front.length && r < 0.24) {
        // merge two adjacent threads into one (re-mixing) — violet junction
        const c = mkNode(k); c.merge = true;
        edges.push({ a: front[i], b: c }); edges.push({ a: front[i + 1], b: c });
        next.push(c); i += 2;
      } else if (front.length < 5 && r < 0.56) {
        // split into two threads (differentiation)
        front[i].split = true;
        const c1 = mkNode(k), c2 = mkNode(k);
        edges.push({ a: front[i], b: c1 }); edges.push({ a: front[i], b: c2 });
        next.push(c1, c2); i += 1;
      } else {
        const c = mkNode(k);
        edges.push({ a: front[i], b: c });
        next.push(c); i += 1;
      }
    }
    front = next;
    layerNodes.push(next.slice());
  }

  // assign y (spread evenly per layer) and z (smooth weave for depth)
  for (let k = 0; k < LAYERS; k++) {
    const arr = layerNodes[k];
    const m = arr.length;
    const spacing = Math.min(1.15, 4.4 / Math.max(1, m));
    arr.forEach((n, idx) => {
      n.y = (idx - (m - 1) / 2) * spacing;
      n.z = 0.95 * Math.sin(n.y * 1.25 + k * 0.6);
    });
  }
  // amber records: some children of split events get an irreversible record
  for (const n of nodes) {
    if (n.layer > 0 && n.layer < LAYERS - 1 && !n.merge && rnd() < 0.16) n.record = true;
  }

  const nSplit = nodes.filter((n) => n.split).length;
  const nMerge = nodes.filter((n) => n.merge).length;
  const nRec = nodes.filter((n) => n.record).length;
  readout.innerHTML =
    `<span style="color:var(--ink-faint)">one connected structure &middot;</span> ` +
    `${edges.length} threads &middot; ${nSplit} splits &middot; ` +
    `<span style="color:var(--violet)">${nMerge} re-fusions</span>`;

  const scenePromise = createScene(stage, ({ THREE, scene, camera }) => {
    camera.position.set(0, 1.2, 9.2);
    camera.lookAt(0, 0, 0);
    scene.fog = new THREE.Fog(new THREE.Color(inks().bg0).getHex(), 9, 17);
    scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x0a0e18, 0.55));
    scene.add(new THREE.AmbientLight(0xffffff, 0.4));
    const dir = new THREE.DirectionalLight(0xffffff, 0.7); dir.position.set(3, 5, 4); scene.add(dir);

    const world = new THREE.Group();
    scene.add(world);

    const CYAN = new THREE.Color(branch());
    const AMBER = new THREE.Color(info());
    const VIOLET = new THREE.Color(entangle());

    const V = (n) => new THREE.Vector3(xs[n.layer], n.y, n.z);
    const glowMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });

    // one curve per edge: horizontal tangents at both nodes -> braided tree
    const beads = [];
    for (const e of edges) {
      const a = V(e.a), b = V(e.b);
      const dx = (b.x - a.x) * 0.42;
      const curve = new THREE.CubicBezierCurve3(
        a, new THREE.Vector3(a.x + dx, a.y, a.z), new THREE.Vector3(b.x - dx, b.y, b.z), b);
      const core = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 34, 0.02, 8, false),
        new THREE.MeshStandardMaterial({ color: CYAN, emissive: CYAN, emissiveIntensity: 0.5, roughness: 0.4, transparent: true, opacity: 0.95 }));
      world.add(core);
      const glow = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.06, 6, false), glowMat(CYAN, 0.12));
      world.add(glow);
      // a glowing bead that flows along this thread
      const bead = glowSprite(THREE, CYAN.getHex(), 0.34, 0.85);
      world.add(bead);
      beads.push({ curve, spr: bead, phase: rnd() });
    }

    // nodes: input node (cyan), merge halos (violet), record beads (amber)
    const inNode = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 18),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: CYAN, emissiveIntensity: 0.8, roughness: 0.3 }));
    inNode.position.copy(V(nodes[0])); world.add(inNode);
    world.add((() => { const s = glowSprite(THREE, CYAN.getHex(), 0.7, 0.6); s.position.copy(V(nodes[0])); return s; })());

    const mergeHalos = [];
    const recordPulse = [];
    for (const n of nodes) {
      const p = V(n);
      if (n.merge) {
        const halo = glowSprite(THREE, VIOLET.getHex(), 0.9, 0.5);
        halo.position.copy(p); world.add(halo);
        const ring = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 16), glowMat(VIOLET, 0.16));
        ring.position.copy(p); world.add(ring);
        mergeHalos.push({ halo, ring, phase: rnd() * 6 });
      }
      if (n.record) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 16),
          new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: AMBER, emissiveIntensity: 0.9, roughness: 0.3 }));
        dot.position.copy(p); world.add(dot);
        const g = glowSprite(THREE, AMBER.getHex(), 0.55, 0.7); g.position.copy(p); world.add(g);
        recordPulse.push({ spr: g, phase: rnd() * 6 });
      }
    }

    // final answer nodes (rightmost layer) as amber records — the definite worlds
    for (const n of layerNodes[LAYERS - 1]) {
      const p = V(n);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: AMBER, emissiveIntensity: 0.7, roughness: 0.3 }));
      dot.position.copy(p); world.add(dot);
    }

    // faint floor grid for depth (hairline, like the reference 3D scenes)
    const grid = new THREE.GridHelper(14, 20, new THREE.Color(inks().faint), new THREE.Color(inks().faint));
    grid.position.y = -3.1; grid.material.transparent = true; grid.material.opacity = 0.16; world.add(grid);

    // "time →" axis label
    const axis = makeLabel(THREE, "time →", { color: inks().faint, worldH: 0.34, px: 40 });
    axis.position.set(0, -2.7, 0); world.add(axis);

    const ctrl = orbit(stage.querySelector("canvas") || stage, world, { yaw: -0.35, pitch: 0.14, spin: 0.05, rm });

    return {
      onFrame(dt, elapsed) {
        ctrl.tick(dt);
        const t = rm ? 0.42 : elapsed;
        for (const bd of beads) {
          const u = rm ? 0.5 : (((t * 0.16 + bd.phase) % 1) + 1) % 1;
          bd.spr.position.copy(bd.curve.getPoint(u));
          bd.spr.material.opacity = 0.35 + 0.55 * Math.sin(u * Math.PI);
        }
        for (const m of mergeHalos) {
          const p = rm ? 0.8 : 0.5 + 0.5 * Math.sin(elapsed * 1.7 + m.phase);
          m.halo.material.opacity = 0.3 + 0.3 * p;
          m.ring.material.opacity = 0.1 + 0.12 * p;
          m.ring.scale.setScalar(1 + 0.14 * p);
        }
        for (const r of recordPulse) {
          r.spr.material.opacity = 0.5 + (rm ? 0.2 : 0.3 * (0.5 + 0.5 * Math.sin(elapsed * 2.4 + r.phase)));
        }
      },
      dispose() { ctrl.dispose(); },
    };
  }, { camera: { fov: 46, z: 9.2, far: 60 }, alpha: true });

  return scenePromise;
}
