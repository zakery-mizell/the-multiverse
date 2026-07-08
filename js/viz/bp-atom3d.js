/* bp-atom3d.js — ★ §5: atoms are multiversal objects.
 *
 * A nucleus at the centre; the electron is drawn as a SWARM of many instances
 * spread across "universes", sampled from a real 2p_z orbital density
 * (∝ r⁴e^{-r}·cos²θ) so the cloud is a genuine dumbbell orbital, not a decorative
 * blob. A slider runs "one world → full multiverse": near one world only a
 * handful of instances remain and they jitter, scattered and unstable-looking;
 * toward the full multiverse the swarm fills out into the smooth, stable orbital
 * cloud. The violet nucleus/halo marks the un-differentiated quantum interior;
 * the cyan swarm is the multiversal electron itself.
 *
 * Everett/Deutsch framing: the stable atom IS the whole multiversal swarm — it
 * holds together precisely because, inside it, the worlds never fully separate.
 * Positions are sampled once; the loop only shows/hides instances, jitters the
 * unstable ones, and eases rotation. Drag to orbit.
 */
import { createScene } from "../three-scene.js";
import {
  scaffold, orbit, glowSprite, dotTexture, kicker, legend,
  branch, entangle, info, inks, mulberry32, clamp01, lerp, REDUCED, h,
} from "./bp-common.js";
import { makeBadge } from "./kit.js";

const N = 1600;

export default function init(el, harness) {
  const rm = harness?.reducedMotion ?? REDUCED;
  const { stage } = scaffold(el, { ratio: 0.62, minH: 420, maxH: 580 });

  const slider = h("input", { type: "range", min: "0", max: "1", step: "0.01", value: "1",
    "aria-label": "resolve the atom from one world toward the full multiverse" });
  const count = h("span.live-readout");
  const badge = makeBadge("FULL MULTIVERSE · STABLE ORBITAL", "branch");
  const hint = h("p.viz-hint", {}, "Drag the slider from “one world” to the full multiverse. Drag the scene to orbit.");
  slider.style.cssText = "flex:1;min-width:12rem";
  const controls = h("div.viz-controls", {},
    h("label", { style: "flex:1;min-width:18rem" }, "one world", slider, "full multiverse"),
    count);
  const badgeRow = h("div.viz-controls", { style: "border-top:none;padding-top:.4rem" },
    badge.el,
    legend([["entangle", "quantum interior"], ["branch", "electron-instances (universes)"]]));
  el.append(hint, controls, badgeRow);
  el.setAttribute("role", "img");
  el.setAttribute("aria-label",
    "An electron drawn as a swarm of instances across many universes around a nucleus; at one world it is a single unstable scattered point, and toward the full multiverse the swarm fills out the smooth stable orbital cloud.");

  const scene = createScene(stage, ({ THREE, scene, camera, renderer }) => {
    camera.position.set(0, 0.4, 7.4);
    camera.lookAt(0, 0, 0);
    scene.fog = new THREE.Fog(new THREE.Color(inks().bg0).getHex(), 8, 16);
    scene.add(new THREE.AmbientLight(0xffffff, 0.6));

    const world = new THREE.Group();
    scene.add(world);

    const CYAN = new THREE.Color(branch());
    const CYAN_HI = new THREE.Color("#a5e8ff");
    const VIOLET = new THREE.Color(entangle());
    const AMBER = new THREE.Color(info());

    /* nucleus: bright amber core inside a violet quantum-interior halo */
    const nucleus = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 20),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: AMBER, emissiveIntensity: 0.9, roughness: 0.3 }));
    world.add(nucleus);
    world.add(glowSprite(THREE, AMBER.getHex(), 0.7, 0.7));
    const interior = new THREE.Mesh(new THREE.SphereGeometry(0.8, 24, 20),
      new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }));
    world.add(interior);
    world.add(glowSprite(THREE, VIOLET.getHex(), 1.7, 0.28));

    /* sample a 2p_z orbital: density ∝ r⁴ e^{-r} · cos²θ, lobes along +y/-y */
    const rnd = mulberry32(0xa70a32);
    const base = new Float32Array(N * 3);
    const fmax = Math.pow(4, 4) * Math.exp(-4);
    const SCALE = 0.42;
    for (let i = 0; i < N; i++) {
      let r = 4;
      for (let t = 0; t < 200; t++) { const rr = rnd() * 16; if (rnd() * fmax < Math.pow(rr, 4) * Math.exp(-rr)) { r = rr; break; } }
      let ct = rnd() < 0.5 ? 0.8 : -0.8;
      for (let t = 0; t < 100; t++) { const c = rnd() * 2 - 1; if (rnd() < c * c) { ct = c; break; } }
      const st = Math.sqrt(Math.max(0, 1 - ct * ct));
      const ph = rnd() * Math.PI * 2;
      base[i * 3] = r * st * Math.cos(ph) * SCALE;
      base[i * 3 + 1] = r * ct * SCALE;
      base[i * 3 + 2] = r * st * Math.sin(ph) * SCALE;
    }

    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    pos.set(base);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.16, map: dotTexture(THREE), vertexColors: true,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    });
    const swarm = new THREE.Points(geo, mat);
    world.add(swarm);

    const ctrl = orbit(renderer.domElement, world, { yaw: 0.5, pitch: 0.12, spin: 0.05, rm });

    return {
      onFrame(dt, elapsed) {
        ctrl.tick(dt);
        const sVal = +slider.value;
        // steep low-end curve so "one world" is genuinely ~1 point, not dozens
        const k = Math.max(1, Math.round(N * Math.pow(sVal, 2.4)));
        // unstable when few worlds: big jitter that vanishes as the swarm fills
        const jit = 0.55 * (1 - sVal) * (1 - sVal) + 0.02;
        for (let i = 0; i < N; i++) {
          if (i < k) {
            const wob = i >= k * 0.85 ? 1 : 0.25; // freshest instances wobble most
            const amp = jit * (0.4 + wob);
            pos[i * 3] = base[i * 3] + amp * Math.sin(elapsed * 2.7 + i * 1.3);
            pos[i * 3 + 1] = base[i * 3 + 1] + amp * Math.sin(elapsed * 2.1 + i * 2.1);
            pos[i * 3 + 2] = base[i * 3 + 2] + amp * Math.cos(elapsed * 2.4 + i * 0.7);
            // colour: cyan-family; a touch brighter/whiter when unstable-few
            const tint = clamp01(0.5 + 0.5 * Math.sin(i * 0.7));
            const cr = lerp(CYAN.r, CYAN_HI.r, tint), cg = lerp(CYAN.g, CYAN_HI.g, tint), cb = lerp(CYAN.b, CYAN_HI.b, tint);
            const bright = sVal < 0.25 ? 0.9 + 0.1 * Math.sin(elapsed * 8 + i) : 0.75;
            col[i * 3] = cr * bright; col[i * 3 + 1] = cg * bright; col[i * 3 + 2] = cb * bright;
          } else {
            col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; // hidden instance
          }
        }
        geo.attributes.position.needsUpdate = true;
        geo.attributes.color.needsUpdate = true;

        interior.material.opacity = 0.08 + 0.04 * Math.sin(elapsed * 1.8);
        nucleus.scale.setScalar(1 + 0.05 * Math.sin(elapsed * 2.5));

        count.innerHTML = `electron-instances: <span style="color:var(--cyan)">${k.toLocaleString()}</span> / ${N.toLocaleString()}`;
        const want = sVal < 0.22 ? ["ONE WORLD · UNSTABLE", "info"]
          : sVal < 0.7 ? ["RESOLVING INTO THE MULTIVERSE", "entangle"]
          : ["FULL MULTIVERSE · STABLE ORBITAL", "branch"];
        if (badge.el.textContent !== want[0]) badge.set(want[0], want[1]);
      },
      dispose() { ctrl.dispose(); },
    };
  }, { camera: { fov: 45, z: 7.4, far: 40 }, alpha: true });

  const kick = kicker(scene, rm, 900);
  slider.addEventListener("input", kick);
  return scene;
}
