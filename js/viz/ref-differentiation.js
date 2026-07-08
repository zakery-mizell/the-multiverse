/* Chapter 02 — The Wave of Differentiation (Beginning of Infinity, ch. 11)
   A lattice of sites, each rendered as FOUR coincident fungible instances.
   A triggered event differentiates its site and expands a spherical front
   at finite speed: a site differentiates ONLY when the front's radius
   (integrated as radius += speed * dt) reaches its distance from the
   event origin — there is no code path that differentiates a site any
   other way, so instantaneous/global splitting is impossible by
   construction. Overlapping fronts compound: first passage splits a site
   into 2 variants, second passage into 4. */

import * as THREE from "../../vendor/three.module.js";

const NX = 14, NY = 14, NZ = 6;
const N = NX * NY * NZ;
const SPACING = 1.0;
const MAX_EVENTS = 8;

const CYAN = new THREE.Color('#6fd3ff');       // fungible
const WARM = new THREE.Color('#ffc36b');       // first split, warm group
const DEEP = new THREE.Color('#2e86c9');       // first split, cool group
const PALETTE2 = [                              // second split, 4 hues
  new THREE.Color('#ffc36b'),
  new THREE.Color('#f7854e'),
  new THREE.Color('#2e86c9'),
  new THREE.Color('#a5e8ff'),
];
const AMBER_HEX = 0xffc36b;
const BG = new THREE.Color('#0b0e17');

const AXIS1 = new THREE.Vector3(0.9, 1.0, 0.55).normalize();
const AXIS2 = new THREE.Vector3(1.0, -0.85, 0.4).normalize();
const OFF1 = 0.17, OFF2 = 0.12;
const SPLIT_TIME = 0.6; // seconds for a site's visual split transition

export default function init(sectionEl, harness) {
  if (!harness.webgl) {
    harness.showFallback(sectionEl);
    return;
  }

  const stage = sectionEl.querySelector('[data-diff-stage]');
  const triggerBtn = sectionEl.querySelector('[data-diff-trigger]');
  const speedInput = sectionEl.querySelector('[data-diff-speed]');
  const resetBtn = sectionEl.querySelector('[data-diff-reset]');
  if (!stage) { harness.showFallback(sectionEl); return; }

  /* ---------- renderer / scene / camera ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(harness.dpr());
  renderer.setClearColor(BG, 1);
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(BG, 22, 40);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  const camTarget = new THREE.Vector3(0, 0, 0);
  let yaw = 0.6, pitch = 0.42;
  const CAM_DIST = 17.5;

  function placeCamera() {
    const cp = Math.max(-1.2, Math.min(1.2, pitch));
    camera.position.set(
      CAM_DIST * Math.cos(cp) * Math.sin(yaw),
      CAM_DIST * Math.sin(cp),
      CAM_DIST * Math.cos(cp) * Math.cos(yaw)
    );
    camera.lookAt(camTarget);
  }

  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x11131f, 1.1));
  const dir = new THREE.DirectionalLight(0xffffff, 1.5);
  dir.position.set(6, 10, 8);
  scene.add(dir);

  /* ---------- lattice state ---------- */
  const posX = new Float32Array(N), posY = new Float32Array(N), posZ = new Float32Array(N);
  {
    let i = 0;
    for (let z = 0; z < NZ; z++)
      for (let y = 0; y < NY; y++)
        for (let x = 0; x < NX; x++, i++) {
          posX[i] = (x - (NX - 1) / 2) * SPACING;
          posY[i] = (y - (NY - 1) / 2) * SPACING;
          posZ[i] = (z - (NZ - 1) / 2) * SPACING;
        }
  }
  const level = new Uint8Array(N);   // 0 fungible, 1 split once, 2 split twice
  const p1 = new Float32Array(N);    // visual progress of first split, 0..1
  const p2 = new Float32Array(N);    // visual progress of second split, 0..1

  /* ---------- four coincident instanced meshes (the fungible stacks) ---------- */
  const geo = new THREE.IcosahedronGeometry(0.165, 1);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.15 });
  const variants = [];
  for (let v = 0; v < 4; v++) {
    const m = new THREE.InstancedMesh(geo, mat, N);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(m);
    variants.push(m);
  }
  const tmpM = new THREE.Matrix4();
  const tmpC = new THREE.Color();

  function setAllColors(color) {
    for (const m of variants) {
      for (let i = 0; i < N; i++) m.setColorAt(i, color);
      m.instanceColor.needsUpdate = true;
    }
  }
  setAllColors(CYAN);

  /* ---------- wavefront shells (pooled; geometry never rebuilt) ---------- */
  const shellGeo = new THREE.SphereGeometry(1, 40, 26);
  const shells = [];
  for (let e = 0; e < MAX_EVENTS; e++) {
    const sm = new THREE.Mesh(shellGeo, new THREE.MeshBasicMaterial({
      color: AMBER_HEX, transparent: true, opacity: 0.13,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
    }));
    sm.visible = false;
    scene.add(sm);
    shells.push(sm);
  }

  /* active events: front radius grows by speed*dt each frame — the ONLY
     mechanism that flips a site from fungible to differentiated. */
  const events = []; // {i, radius, maxR, visited: Uint8Array, shell}

  function siteMaxDist(i) {
    const ax = Math.abs(posX[i]) + (NX - 1) / 2 * SPACING;
    const ay = Math.abs(posY[i]) + (NY - 1) / 2 * SPACING;
    const az = Math.abs(posZ[i]) + (NZ - 1) / 2 * SPACING;
    return Math.hypot(ax, ay, az);
  }

  function triggerEvent(i) {
    const shell = shells.find((s) => !s.visible);
    if (!shell) return; // pool exhausted; ignore until a front completes
    shell.visible = true;
    shell.position.set(posX[i], posY[i], posZ[i]);
    shell.scale.setScalar(0.001);
    shell.material.opacity = 0.13;
    events.push({ i, radius: 0, maxR: siteMaxDist(i) + 1.5, visited: new Uint8Array(N), shell });
    // the origin site itself differentiates immediately (radius 0 covers dist 0)
    kick();
  }

  /* ---------- default-site marker for the keyboard trigger ---------- */
  const PRESETS = [
    idx(7, 7, 3), idx(2, 3, 1), idx(11, 10, 4), idx(11, 2, 1),
  ];
  function idx(x, y, z) { return x + NX * (y + NY * z); }
  let presetCursor = 0;
  const marker = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.34, 1),
    new THREE.MeshBasicMaterial({ color: AMBER_HEX, wireframe: true, transparent: true, opacity: 0.85 })
  );
  scene.add(marker);
  function placeMarker() {
    const i = PRESETS[presetCursor];
    marker.position.set(posX[i], posY[i], posZ[i]);
  }
  placeMarker();

  /* ---------- controls ---------- */
  let speed = parseFloat(speedInput?.value ?? '2'); // lattice cells per second
  speedInput?.addEventListener('input', () => { speed = parseFloat(speedInput.value); });

  triggerBtn?.addEventListener('click', () => {
    triggerEvent(PRESETS[presetCursor]);
    presetCursor = (presetCursor + 1) % PRESETS.length;
    placeMarker();
    kick();
  });

  resetBtn?.addEventListener('click', () => {
    level.fill(0); p1.fill(0); p2.fill(0);
    events.length = 0;
    for (const s of shells) s.visible = false;
    presetCursor = 0;
    placeMarker();
    setAllColors(CYAN);
    kick();
  });

  /* ---------- pointer: drag to rotate, click to trigger at a site ---------- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let dragging = false, moved = 0, lastPX = 0, lastPY = 0, downT = 0;
  let idleT = 0;

  stage.addEventListener('pointerdown', (ev) => {
    dragging = true; moved = 0;
    lastPX = ev.clientX; lastPY = ev.clientY; downT = performance.now();
    stage.classList.add('is-dragging');
    stage.setPointerCapture(ev.pointerId);
  });
  stage.addEventListener('pointermove', (ev) => {
    if (!dragging) return;
    const dx = ev.clientX - lastPX, dy = ev.clientY - lastPY;
    moved += Math.abs(dx) + Math.abs(dy);
    lastPX = ev.clientX; lastPY = ev.clientY;
    yaw -= dx * 0.006;
    pitch += dy * 0.005;
    idleT = 0;
    kick();
  });
  stage.addEventListener('pointerup', (ev) => {
    dragging = false;
    stage.classList.remove('is-dragging');
    if (moved < 6 && performance.now() - downT < 400) {
      const r = stage.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObject(variants[0])[0];
      if (hit && hit.instanceId != null) triggerEvent(hit.instanceId);
    }
    kick();
  });
  stage.addEventListener('pointercancel', () => {
    dragging = false;
    stage.classList.remove('is-dragging');
  });

  /* ---------- per-frame update ---------- */
  let animatingSites = 0;

  function step(dt, t) {
    // advance fronts at finite speed: radius grows by speed*dt, nothing else
    for (let e = events.length - 1; e >= 0; e--) {
      const ev = events[e];
      ev.radius += speed * SPACING * dt;
      const r2 = ev.radius * ev.radius;
      const ox = posX[ev.i], oy = posY[ev.i], oz = posZ[ev.i];
      for (let i = 0; i < N; i++) {
        if (ev.visited[i]) continue;
        const dx = posX[i] - ox, dy = posY[i] - oy, dz = posZ[i] - oz;
        if (dx * dx + dy * dy + dz * dz <= r2) {
          ev.visited[i] = 1;
          if (level[i] < 2) level[i]++;
        }
      }
      ev.shell.scale.setScalar(Math.max(ev.radius, 0.001));
      const fade = Math.min(1, Math.max(0, (ev.maxR - ev.radius) / (ev.maxR * 0.2)));
      ev.shell.material.opacity = 0.13 * fade;
      if (ev.radius >= ev.maxR) {
        ev.shell.visible = false;
        events.splice(e, 1);
      }
    }

    // visual state: progress p1/p2 chase level; breathing for fungible sites
    const breath = 1 + 0.05 * Math.sin(t * 2.3);
    const dp = dt / SPLIT_TIME;
    animatingSites = 0;

    for (let i = 0; i < N; i++) {
      let colorDirty = false;
      if (level[i] >= 1 && p1[i] < 1) { p1[i] = Math.min(1, p1[i] + dp); colorDirty = true; }
      if (level[i] >= 2 && p2[i] < 1) { p2[i] = Math.min(1, p2[i] + dp); colorDirty = true; }
      if (colorDirty) animatingSites++;

      const s = (level[i] === 0 && !harness.reducedMotion) ? breath : 1;
      const q1 = p1[i], q2 = p2[i];
      for (let v = 0; v < 4; v++) {
        const s1 = v < 2 ? 1 : -1;
        const s2 = (v % 2 === 0) ? 1 : -1;
        const oxv = AXIS1.x * OFF1 * s1 * q1 + AXIS2.x * OFF2 * s2 * q2;
        const oyv = AXIS1.y * OFF1 * s1 * q1 + AXIS2.y * OFF2 * s2 * q2;
        const ozv = AXIS1.z * OFF1 * s1 * q1 + AXIS2.z * OFF2 * s2 * q2;
        tmpM.makeScale(s, s, s);
        tmpM.setPosition(posX[i] + oxv, posY[i] + oyv, posZ[i] + ozv);
        variants[v].setMatrixAt(i, tmpM);

        if (colorDirty) {
          tmpC.copy(CYAN).lerp(v < 2 ? WARM : DEEP, q1);
          if (q2 > 0) tmpC.lerp(PALETTE2[v], q2);
          variants[v].setColorAt(i, tmpC);
        }
      }
    }
    for (const m of variants) {
      m.instanceMatrix.needsUpdate = true;
      if (animatingSites > 0) m.instanceColor.needsUpdate = true;
    }

    // marker pulse + slow auto-orbit while idle
    if (!harness.reducedMotion) {
      marker.rotation.y += dt * 0.8;
      marker.scale.setScalar(1 + 0.1 * Math.sin(t * 3));
      idleT += dt;
      if (!dragging && idleT > 3) yaw += dt * 0.06;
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
    } else if (harness.reducedMotion && (events.length > 0 || animatingSites > 0)) {
      rafId = requestAnimationFrame(frame); // finish user-initiated fronts, then stop
    }
  }

  function start() { if (running) return; running = true; lastT = 0; rafId = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(rafId); }

  /* under reduced motion (or when paused) render on demand after interaction */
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

  /* meaningful still frame for reduced motion / before first start */
  placeCamera();
  step(0, 0);
}
