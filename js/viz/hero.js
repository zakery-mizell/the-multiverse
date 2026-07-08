/* Hero — one objective structure, many slicings.
   A braided bundle of luminous information-flow filaments drifts along
   one axis. A translucent slicing plane sweeps the bundle; where it
   passes, the filaments resolve into distinct strand-groups (universes),
   then dissolve back into the whole. Amber = information, cyan =
   branches, violet = entanglement between them. */

import * as THREE from "../../vendor/three.module.js";

const STRANDS = 180;
const POINTS = 160;
const LENGTH = 40;
const GROUPS = 5;

const GROUP_COLORS = [
  new THREE.Color('#6fd3ff'), // cyan — branches
  new THREE.Color('#ffc36b'), // amber — information
  new THREE.Color('#6fd3ff'),
  new THREE.Color('#b48cff'), // violet — entanglement
  new THREE.Color('#ffc36b'),
];

export default function init(heroEl, harness) {
  const container = heroEl.querySelector('#hero-scene');
  if (!harness.webgl) {
    container.style.display = 'none';
    harness.showFallback(heroEl);
    return;
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(harness.dpr());
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  camera.position.set(0, 0, 26);

  const bundle = new THREE.Group();
  scene.add(bundle);

  /* ---- filaments as merged line segments with a slicing-aware shader ---- */

  const segCount = STRANDS * (POINTS - 1) * 2;
  const positions = new Float32Array(segCount * 3);
  const colors = new Float32Array(segCount * 3);
  const seeds = new Float32Array(segCount);

  let ptr = 0;
  for (let s = 0; s < STRANDS; s++) {
    const group = s % GROUPS;
    const color = GROUP_COLORS[group];
    const seed = Math.random();
    /* braid parameters: group sets the phase cluster, strand adds jitter */
    const phase = (group / GROUPS) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
    const radius = 1.6 + group * 0.55 + (Math.random() - 0.5) * 0.6;
    const twist = 0.28 + (Math.random() - 0.5) * 0.04;
    const wobble = 0.4 + Math.random() * 0.5;

    const pt = (i) => {
      const t = i / (POINTS - 1);
      const x = (t - 0.5) * LENGTH;
      const a = x * twist + phase;
      const y = Math.sin(a) * radius + Math.sin(x * 0.45 + seed * 9) * wobble;
      const z = Math.cos(a) * radius + Math.cos(x * 0.31 + seed * 7) * wobble;
      return [x, y, z];
    };

    for (let i = 0; i < POINTS - 1; i++) {
      for (const p of [pt(i), pt(i + 1)]) {
        positions[ptr * 3] = p[0];
        positions[ptr * 3 + 1] = p[1];
        positions[ptr * 3 + 2] = p[2];
        colors[ptr * 3] = color.r;
        colors[ptr * 3 + 1] = color.g;
        colors[ptr * 3 + 2] = color.b;
        seeds[ptr] = seed;
        ptr++;
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));

  const uniforms = {
    uPlane: { value: 0 },
    uTime: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute float seed;
      uniform float uTime;
      varying vec3 vColor;
      varying float vX;
      varying float vSeed;
      void main() {
        vColor = color;
        vX = position.x;
        vSeed = seed;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPlane;
      uniform float uTime;
      varying vec3 vColor;
      varying float vX;
      varying float vSeed;
      void main() {
        float d = abs(vX - uPlane);
        float slice = smoothstep(3.2, 0.0, d);          /* resolve near the plane */
        float pulse = 0.85 + 0.15 * sin(uTime * 0.7 + vSeed * 12.0);
        float ends = smoothstep(0.0, 4.0, 20.0 - abs(vX)); /* fade the bundle tips */
        vec3 base = mix(vColor * 0.35, vColor, slice);   /* unsliced: dim, undifferentiated */
        float alpha = (0.10 + 0.45 * slice) * pulse * ends;
        gl_FragColor = vec4(base, alpha);
      }
    `,
  });

  bundle.add(new THREE.LineSegments(geometry, material));

  /* the slicing plane itself — barely-there, cyan */
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshBasicMaterial({
      color: 0x6fd3ff,
      transparent: true,
      opacity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  plane.rotation.y = Math.PI / 2;
  bundle.add(plane);

  /* ---- sizing ---- */

  function resize() {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    renderer.setPixelRatio(harness.dpr());
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();

  /* ---- pointer parallax ---- */

  const pointer = { x: 0, y: 0 };
  heroEl.addEventListener('pointermove', (e) => {
    const r = heroEl.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    pointer.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    if (harness.reducedMotion) renderFrame(performance.now());
  });

  /* ---- animation ---- */

  let raf = 0;
  const t0 = performance.now();

  function renderFrame(now) {
    const t = (now - t0) / 1000;
    uniforms.uTime.value = t;
    /* the plane sweeps the bundle, pausing gently at the turnarounds */
    const sweep = Math.sin(t * 0.22);
    uniforms.uPlane.value = sweep * (LENGTH * 0.36);
    plane.position.x = uniforms.uPlane.value;
    bundle.rotation.x = t * 0.05;
    bundle.rotation.y = Math.sin(t * 0.045) * 0.18;
    camera.position.x += (pointer.x * 1.6 - camera.position.x) * 0.04;
    camera.position.y += (-pointer.y * 1.0 - camera.position.y) * 0.04;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }

  function loop(now) {
    renderFrame(now);
    raf = requestAnimationFrame(loop);
  }

  harness.register(container, {
    start() { raf = requestAnimationFrame(loop); },
    stop() { cancelAnimationFrame(raf); },
  });

  /* Reduced motion: a single meaningful still frame (plane mid-bundle),
     re-rendered only on pointer interaction. */
  if (harness.reducedMotion) {
    uniforms.uPlane.value = LENGTH * 0.18;
    plane.position.x = uniforms.uPlane.value;
    renderFrame(t0 + 1);
  }
}
