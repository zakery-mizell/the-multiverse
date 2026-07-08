/* Chapter 05 — Slicing the Multiverse (Deutsch 2001, arXiv:quant-ph/0104033)
   ONE objective structure: a braid of 48 world-tube strands (4 families of
   12, each family twisted internally and the families wound around each
   other) flowing along the x (time) axis. All geometry is built exactly
   once in buildBraid(); the slicing controls call only setSlicing(),
   which writes to material colors/opacities — no code path after init
   ever touches a vertex buffer, so the structure literally cannot change.
   Slicing A/B follow the braid's causally autonomous families (cyan
   hues); slicing C groups strands by their momentary cross-section
   position at the slicing plane, which cuts across the grain: the groups
   interleave everywhere else, rendered with violet re-mixing halos. */

import * as THREE from "../../vendor/three.module.js";

const FAMILIES = 4;
const PER_FAMILY = 12;
const STRANDS = FAMILIES * PER_FAMILY;
const LEN = 14;                 // world-tube bundle length along x (time)
const R1 = 1.5;                 // family-center orbit radius
const R2 = 0.42;                // strand orbit radius within its family
const W1 = 0.22;                // family winding rate (rad per unit x)
const W2 = 0.9;                 // internal twist rate (rad per unit x)
const CROSSFADE = 0.9;          // seconds

const BG = new THREE.Color('#0b0e17');
const VIOLET = 0xb48cff;

/* group palettes — universes are cyan-family; the bad slicing mixes in violet */
const PAL_A = ['#6fd3ff', '#3fa4e6', '#a5e8ff', '#2e86c9'].map((c) => new THREE.Color(c));
const PAL_B = ['#6fd3ff', '#2e86c9'].map((c) => new THREE.Color(c));
const PAL_C = ['#6fd3ff', '#b48cff', '#3fa4e6', '#d9c8ff'].map((c) => new THREE.Color(c));

/* deterministic per-strand jitter (pedagogically irrelevant, purely organic feel) */
function jitter(i) {
  const s = Math.sin(i * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}

/* analytic strand path — the single source of truth for the braid's shape.
   Used once to build geometry, and read-only afterwards by slicing C. */
function strandPoint(f, k, x, out) {
  const theta = f * (Math.PI * 2 / FAMILIES) + W1 * x;
  const cy = R1 * Math.cos(theta);
  const cz = R1 * Math.sin(theta);
  const r = R2 * (0.8 + 0.4 * jitter(f * PER_FAMILY + k));
  const phi = k * (Math.PI * 2 / PER_FAMILY) + W2 * x + jitter(f * PER_FAMILY + k) * 6.283;
  out.set(x, cy + r * Math.cos(phi), cz + r * Math.sin(phi));
  return out;
}

export default function init(sectionEl, harness) {
  if (!harness.webgl) {
    harness.showFallback(sectionEl);
    return;
  }

  const stage = sectionEl.querySelector('[data-fol-stage]');
  const sliceBtns = [...sectionEl.querySelectorAll('[data-fol-slice]')];
  const planeInput = sectionEl.querySelector('[data-fol-plane]');
  const statusEl = sectionEl.querySelector('[data-fol-status]');
  if (!stage) { harness.showFallback(sectionEl); return; }

  /* ---------- renderer / scene / camera ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(harness.dpr());
  renderer.setClearColor(BG, 1);
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(BG, 20, 38);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  let baseYaw = 0.42, pitch = 0.34;
  let yaw = baseYaw;
  const CAM_DIST = 13.5;
  function placeCamera() {
    const cp = Math.max(-1.2, Math.min(1.2, pitch));
    camera.position.set(
      CAM_DIST * Math.cos(cp) * Math.sin(yaw),
      CAM_DIST * Math.sin(cp),
      CAM_DIST * Math.cos(cp) * Math.cos(yaw)
    );
    camera.lookAt(0, 0, 0);
  }

  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x11131f, 1.0));
  const dir = new THREE.DirectionalLight(0xffffff, 1.4);
  dir.position.set(5, 9, 7);
  scene.add(dir);

  /* ---------- the braid: geometry built EXACTLY ONCE ---------- */
  const strandMeshes = [];   // 48 tube meshes, one material each
  const haloMeshes = [];     // 4 prebuilt violet halos, one per family
  let braidBuilt = false;

  function buildBraid() {
    if (braidBuilt) return;  // guard: geometry can never be rebuilt or mutated
    braidBuilt = true;
    for (let f = 0; f < FAMILIES; f++) {
      for (let k = 0; k < PER_FAMILY; k++) {
        const pts = [];
        for (let s = 0; s <= 96; s++) {
          const x = -LEN / 2 + (s / 96) * LEN;
          pts.push(strandPoint(f, k, x, new THREE.Vector3()));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const geo = new THREE.TubeGeometry(curve, 130, 0.052, 6, false);
        const mat = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.2 });
        const mesh = new THREE.Mesh(geo, mat);
        scene.add(mesh);
        strandMeshes.push(mesh);
      }
      /* violet re-mixing halo around this family's rope (opacity-only overlay) */
      const cpts = [];
      for (let s = 0; s <= 64; s++) {
        const x = -LEN / 2 + (s / 64) * LEN;
        const theta = f * (Math.PI * 2 / FAMILIES) + W1 * x;
        cpts.push(new THREE.Vector3(x, R1 * Math.cos(theta), R1 * Math.sin(theta)));
      }
      const halo = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cpts), 90, 0.66, 10, false),
        new THREE.MeshBasicMaterial({
          color: VIOLET, transparent: true, opacity: 0,
          blending: THREE.AdditiveBlending, depthWrite: false,
        })
      );
      scene.add(halo);
      haloMeshes.push(halo);
    }
  }
  buildBraid();

  /* ---------- slicing-plane indicator (UI overlay, not the structure) ---------- */
  const planeMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 5.4),
    new THREE.MeshBasicMaterial({
      color: 0xe8eaf2, transparent: true, opacity: 0.06,
      side: THREE.DoubleSide, depthWrite: false,
    })
  );
  planeMesh.rotation.y = Math.PI / 2;
  scene.add(planeMesh);
  const planeEdge = new THREE.LineSegments(
    new THREE.EdgesGeometry(planeMesh.geometry),
    new THREE.LineBasicMaterial({ color: 0xe8eaf2, transparent: true, opacity: 0.22 })
  );
  planeEdge.rotation.y = Math.PI / 2;
  scene.add(planeEdge);

  function planeX() {
    return -LEN / 2 + parseFloat(planeInput?.value ?? '0.35') * LEN;
  }
  function placePlane() {
    const x = planeX();
    planeMesh.position.x = x;
    planeEdge.position.x = x;
  }
  placePlane();

  /* ---------- slicings: pure regroupings, geometry untouched ---------- */
  const tmpV = new THREE.Vector3();

  function groupsFor(slicing) {
    const g = new Array(STRANDS);
    if (slicing === 'A') {
      for (let i = 0; i < STRANDS; i++) g[i] = Math.floor(i / PER_FAMILY);
      return { groups: g, palette: PAL_A, autonomous: true, label: 'Causally autonomous · 4 universes' };
    }
    if (slicing === 'B') {
      for (let i = 0; i < STRANDS; i++) g[i] = Math.floor(i / (PER_FAMILY * 2));
      return { groups: g, palette: PAL_B, autonomous: true, label: 'Causally autonomous · 2 coarse universes' };
    }
    /* C: group by absolute angular sector of the cross-section at the plane.
       Sector boundaries pass through the family centers, so every rope is
       split between two "universes" — coherent at the plane, re-mixed
       everywhere else. Reads geometry analytically; never writes. */
    const x0 = planeX();
    for (let f = 0; f < FAMILIES; f++) {
      for (let k = 0; k < PER_FAMILY; k++) {
        strandPoint(f, k, x0, tmpV);
        let a = Math.atan2(tmpV.z, tmpV.y) - W1 * x0;
        a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        g[f * PER_FAMILY + k] = Math.floor(a / (Math.PI / 2)) % 4;
      }
    }
    return { groups: g, palette: PAL_C, autonomous: false, label: 'Not autonomous · groups re-mix' };
  }

  /* crossfade state: per-strand from/to colors, single shared clock */
  const fromC = Array.from({ length: STRANDS }, () => new THREE.Color('#6fd3ff'));
  const toC = Array.from({ length: STRANDS }, () => new THREE.Color('#6fd3ff'));
  let fadeK = 1;                 // 0..1 progress of the current crossfade
  let haloTarget = 0;            // target opacity for the violet halos
  let currentSlicing = 'A';

  function setSlicing(slicing) {
    currentSlicing = slicing;
    const { groups, palette, autonomous, label } = groupsFor(slicing);
    for (let i = 0; i < STRANDS; i++) {
      fromC[i].copy(strandMeshes[i].material.color);
      toC[i].copy(palette[groups[i] % palette.length]);
    }
    fadeK = 0;
    haloTarget = autonomous ? 0 : 0.09;
    if (statusEl) {
      statusEl.textContent = label;
      statusEl.classList.toggle('is-mixing', !autonomous);
    }
    for (const b of sliceBtns) {
      b.setAttribute('aria-pressed', String(b.dataset.folSlice === slicing));
    }
    kick();
  }

  for (const b of sliceBtns) {
    b.addEventListener('click', () => setSlicing(b.dataset.folSlice));
  }
  planeInput?.addEventListener('input', () => {
    placePlane();
    if (currentSlicing === 'C') setSlicing('C'); // regroup at the new plane
    kick();
  });

  /* ---------- pointer drag to rotate ---------- */
  let dragging = false, lastPX = 0, lastPY = 0, idleT = 0;
  stage.addEventListener('pointerdown', (ev) => {
    dragging = true;
    lastPX = ev.clientX; lastPY = ev.clientY;
    stage.classList.add('is-dragging');
    stage.setPointerCapture(ev.pointerId);
  });
  stage.addEventListener('pointermove', (ev) => {
    if (!dragging) return;
    baseYaw -= (ev.clientX - lastPX) * 0.006;
    pitch += (ev.clientY - lastPY) * 0.005;
    lastPX = ev.clientX; lastPY = ev.clientY;
    idleT = 0;
    kick();
  });
  const endDrag = () => { dragging = false; stage.classList.remove('is-dragging'); };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  /* ---------- per-frame update: colors and camera only ---------- */
  function ease(k) { return k * k * (3 - 2 * k); }

  function step(dt, t) {
    if (fadeK < 1) fadeK = Math.min(1, fadeK + dt / CROSSFADE);
    const e = ease(fadeK);
    for (let i = 0; i < STRANDS; i++) {
      const m = strandMeshes[i].material;
      m.color.copy(fromC[i]).lerp(toC[i], e);
      m.emissive.copy(m.color).multiplyScalar(0.22);
    }
    for (const halo of haloMeshes) {
      const o = halo.material.opacity;
      halo.material.opacity = o + (haloTarget - o) * Math.min(1, dt * 4);
      halo.visible = halo.material.opacity > 0.004;
    }

    if (!harness.reducedMotion) {
      idleT += dt;
      if (!dragging && idleT > 2.5) yaw = baseYaw + 0.1 * Math.sin(t * 0.18);
      else yaw = baseYaw;
    } else {
      yaw = baseYaw;
    }

    placeCamera();
    renderer.render(scene, camera);
  }

  /* ---------- loop plumbing (harness-driven; bursts under reduced motion) ---------- */
  let rafId = 0, running = false, lastT = 0;

  function frame(now) {
    const t = now / 1000;
    const dt = Math.min(0.05, lastT ? t - lastT : 0.016);
    lastT = t;
    step(dt, t);
    if (running) {
      rafId = requestAnimationFrame(frame);
    } else if (fadeK < 1 || Math.abs(haloMeshes[0].material.opacity - haloTarget) > 0.005) {
      rafId = requestAnimationFrame(frame); // finish user-initiated crossfade, then stop
    }
  }

  function start() { if (running) return; running = true; lastT = 0; rafId = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(rafId); }

  function kick() {
    if (running) return;
    cancelAnimationFrame(rafId);
    lastT = 0;
    rafId = requestAnimationFrame(frame);
  }

  harness.register(stage, { start, stop });

  /* ---------- sizing ---------- */
  function resize() {
    const w = stage.clientWidth || 1, h = stage.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    kick();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  /* initial slicing + meaningful still frame (reduced motion never auto-starts) */
  setSlicing('A');
  fadeK = 1;
  for (let i = 0; i < STRANDS; i++) strandMeshes[i].material.color.copy(toC[i]);
  placeCamera();
  step(0, 0);
}
