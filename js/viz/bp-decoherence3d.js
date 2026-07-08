/* bp-decoherence3d.js — ★ FLAGSHIP (§2): differentiation spreads like a wave.
 *
 * A central qubit (violet, un-differentiated) is measured; a DIFFERENTIATION
 * WAVEFRONT expands outward at finite speed, reaching concentric labelled shells
 * — detector, lab wall, Earth, Moon — later the farther out they sit. Ahead of
 * the front each shell is a single neutral point; behind it every point DOUBLES
 * into two cyan-family instances (the branch pair). A faint reference LIGHT
 * sphere expands at exactly c so the differentiation front visibly never outruns
 * light. Fire measurements at several places at once (button, or click in the
 * scene) — each grows its own front.
 *
 * Live readouts: "differentiated out to: <shell>", a light-travel clock (Earth
 * ≈ 21 ms, Moon ≈ +1.28 s after Earth), and a reversibility badge that flips
 * from REVERSIBLE (violet) to RECORDED · irreversible (amber) the moment a front
 * reaches the detector and makes the first irreversible record.
 *
 * Everett/Deutsch framing (Kuypers & Deutsch 2020): "the Everett multiplicity
 * can only spread at the speed of light or less" — a spatially finite, growing
 * region, not a cosmic flash. Geometry is built once; the loop integrates each
 * front's radius (+= speed·dt), the sole mechanism that flips a shell.
 */
import { createScene } from "../three-scene.js";
import {
  scaffold, orbit, glowSprite, dotTexture, makeLabel, onCanvasClick, kicker,
  branch, info, entangle, inks, fibSphere, smoothstep, clamp01, lerp, REDUCED, h,
} from "./bp-common.js";
import { makeBadge } from "./kit.js";

const SPEED_C = 2.15;          // scene units / s for the reference light sphere
const RMAX = 6.6;              // freeze fronts a little past the Moon shell
const BAND = 0.5;              // thickness of the "just differentiated" ramp
const MAXEV = 6;

// shells: scene radius + honest light-travel figures for the clock/labels
const SHELLS = [
  { name: "detector", r: 1.2, t: "≈ 3 ns", tArr: 3e-9, n: 90, records: true },
  { name: "lab wall", r: 2.0, t: "≈ 10 ns", tArr: 1e-8, n: 130 },
  { name: "Earth", r: 3.25, t: "≈ 21 ms", tArr: 0.021, n: 210 },
  { name: "Moon", r: 4.7, t: "≈ 1.28 s", tArr: 1.301, n: 260, sub: "+1.28 s after Earth" },
];

export default function init(el, harness) {
  const rm = harness?.reducedMotion ?? REDUCED;
  const { stage } = scaffold(el, { ratio: 0.62, minH: 420, maxH: 580 });

  /* ---------- controls + readouts ---------- */
  const outReadout = h("span.live-readout");
  const clockReadout = h("span.live-readout", { style: "margin-left:1rem" });
  const badge = makeBadge("REVERSIBLE · FRONT HASN'T RECORDED", "entangle");
  const speedVal = h("span.readout", {}, "0.75 c");
  const speed = h("input", { type: "range", min: "0.4", max: "1", step: "0.05", value: "0.75",
    "aria-label": "differentiation front speed as a fraction of c" });

  const hint = h("p.viz-hint", {},
    "Fire a measurement, then watch the split spread outward. Click anywhere in the scene to fire another one. Drag to orbit.");

  const controls = h("div.viz-controls", {},
    h("div.ctl-group", {},
      h("button", { type: "button" }, "Fire measurement"),
      h("button", { type: "button" }, "Fire 3 at once"),
      h("button", { type: "button" }, "Reset")),
    h("label", {}, "front speed", speed, speedVal),
  );
  const btnFire = controls.querySelectorAll("button")[0];
  const btnBurst = controls.querySelectorAll("button")[1];
  const btnReset = controls.querySelectorAll("button")[2];

  const readoutRow = h("div.viz-controls", { style: "border-top:none;padding-top:.4rem" },
    badge.el, outReadout, clockReadout);

  el.append(hint, controls, readoutRow);
  el.setAttribute("role", "img");
  el.setAttribute("aria-label",
    "A measurement at a central qubit sends a differentiation wavefront outward at finite speed, reaching the detector, lab wall, Earth and Moon shells in time order; behind the front each shell's points double into a branch pair, and the front never outruns a reference light sphere.");

  speed.addEventListener("input", () => { speedVal.textContent = (+speed.value).toFixed(2) + " c"; });

  // shared mutable state read by the scene loop; handlers set below (after
  // createScene, so `kick` exists) — the setup callbacks fill in doFire etc.
  const S = { speedFrac: 0.75, doFire: null, doBurst: null, doReset: null };

  const scene = createScene(stage, ({ THREE, scene, camera, renderer }) => {
    camera.position.set(0, 2.4, 12.9);
    camera.lookAt(0, 0.3, 0);
    scene.fog = new THREE.Fog(new THREE.Color(inks().bg0).getHex(), 13, 26);
    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const dir = new THREE.DirectionalLight(0xffffff, 0.5); dir.position.set(4, 6, 5); scene.add(dir);

    const world = new THREE.Group();
    scene.add(world);

    const CYAN = new THREE.Color(branch());
    const CYAN2 = new THREE.Color("#2e86c9");   // second cyan-family tint (branch pair)
    const NEUTRAL = new THREE.Color("#454e63"); // single / not-yet-differentiated
    const AMBER = new THREE.Color(info());
    const VIOLET = new THREE.Color(entangle());

    /* central qubit — violet, un-differentiated quantum */
    const qubit = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 20),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: VIOLET, emissiveIntensity: 0.9, roughness: 0.3 }));
    world.add(qubit);
    const qGlow = glowSprite(THREE, VIOLET.getHex(), 0.9, 0.7); world.add(qGlow);

    /* concentric shells: faint wireframe + a doubling point cloud + label */
    const shellObjs = SHELLS.map((sh) => {
      const wire = new THREE.LineSegments(
        new THREE.WireframeGeometry(new THREE.SphereGeometry(sh.r, 22, 14)),
        new THREE.LineBasicMaterial({ color: new THREE.Color(inks().faint), transparent: true, opacity: 0.32 }));
      world.add(wire);

      const dirs = fibSphere(sh.n);
      const tang = dirs.map((d) => {
        // a tangent unit vector (perp to the radial direction)
        const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        const tx = up[1] * d[2] - up[2] * d[1];
        const ty = up[2] * d[0] - up[0] * d[2];
        const tz = up[0] * d[1] - up[1] * d[0];
        const L = Math.hypot(tx, ty, tz) || 1;
        return [tx / L, ty / L, tz / L];
      });
      const N = sh.n;
      const pos = new Float32Array(N * 2 * 3);
      const col = new Float32Array(N * 2 * 3);
      for (let i = 0; i < N; i++) {
        const bx = dirs[i][0] * sh.r, by = dirs[i][1] * sh.r, bz = dirs[i][2] * sh.r;
        pos[i * 6] = bx; pos[i * 6 + 1] = by; pos[i * 6 + 2] = bz;
        pos[i * 6 + 3] = bx; pos[i * 6 + 4] = by; pos[i * 6 + 5] = bz;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      const mat = new THREE.PointsMaterial({
        size: sh.r > 3 ? 0.16 : 0.2, map: dotTexture(THREE), vertexColors: true,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
      });
      const pts = new THREE.Points(geo, mat);
      world.add(pts);

      const label = makeLabel(THREE, sh.name, { color: inks().dim, worldH: 0.42, px: 52, sub: sh.t + (sh.sub ? "  ·  " + sh.sub : ""), subColor: inks().faint });
      // stagger the anchor angle so the four labels don't stack near the top
      const ang = { detector: -0.34, "lab wall": 0.34, Earth: -0.2, Moon: 0.15 }[sh.name] || 0;
      const lr = sh.r + 0.45;
      label.position.set(Math.sin(ang) * lr, Math.cos(ang) * lr, 0);
      world.add(label);

      return { sh, dirs, tang, pos, col, geo, N, bx: dirs };
    });

    /* per-event front + reference light sphere pool */
    const events = [];
    for (let k = 0; k < MAXEV; k++) {
      const front = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18),
        new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      world.add(front);
      const light = new THREE.LineSegments(
        new THREE.WireframeGeometry(new THREE.SphereGeometry(1, 20, 12)),
        new THREE.LineBasicMaterial({ color: 0xdfe7ff, transparent: true, opacity: 0 }));
      world.add(light);
      const marker = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 14),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: CYAN, emissiveIntensity: 0.9, roughness: 0.3 }));
      marker.visible = false; world.add(marker);
      const mGlow = glowSprite(THREE, CYAN.getHex(), 0.55, 0); world.add(mGlow);
      events.push({ active: false, pos: new THREE.Vector3(), age: 0, front, light, marker, mGlow });
    }

    /* invisible pick sphere for click-to-fire (in the rotating group space) */
    const pick = new THREE.Mesh(new THREE.SphereGeometry(2.3, 12, 8),
      new THREE.MeshBasicMaterial({ visible: false }));
    world.add(pick);
    const ray = new THREE.Raycaster();

    function fire(localPos) {
      const ev = events.find((e) => !e.active) || events[0];
      ev.active = true; ev.age = 0; ev.pos.copy(localPos);
      ev.marker.visible = true; ev.marker.position.copy(localPos);
      ev.mGlow.position.copy(localPos);
    }
    S.doFire = () => fire(new THREE.Vector3(0, 0, 0));
    S.doBurst = () => {
      const spots = [[1.4, 0.6, 0.5], [-1.5, -0.4, -0.7], [0.3, 1.4, -0.6]];
      spots.forEach((s) => fire(new THREE.Vector3(s[0], s[1], s[2])));
    };
    S.doReset = () => { events.forEach((e) => { e.active = false; e.age = 0; e.marker.visible = false; }); };

    const unclick = onCanvasClick(renderer.domElement, (nx, ny) => {
      ray.setFromCamera({ x: nx, y: ny }, camera);
      const hit = ray.intersectObject(pick, false)[0];
      if (hit) { fire(world.worldToLocal(hit.point.clone())); kick(); }
    });

    const ctrl = orbit(renderer.domElement, world, { yaw: 0.4, pitch: 0.2, spin: 0.04, rm });

    // seed a meaningful still under reduced motion: one front already at Earth
    if (rm) { S.doFire(); events[0].age = SHELLS[2].r / (SPEED_C * 1); }

    function shellNameReached(maxR) {
      let name = "the qubit only";
      for (const sh of SHELLS) if (maxR >= sh.r - 0.02) name = sh.name;
      return name;
    }
    function clockSeconds(fr) {
      // piecewise light-travel time from the primary front's radius
      const rs = [0, ...SHELLS.map((s) => s.r)];
      const ts = [0, ...SHELLS.map((s) => s.tArr)];
      if (fr <= 0) return 0;
      for (let i = 1; i < rs.length; i++) {
        if (fr <= rs[i]) return lerp(ts[i - 1], ts[i], (fr - rs[i - 1]) / (rs[i] - rs[i - 1]));
      }
      return ts[ts.length - 1];
    }
    function fmtClock(s) {
      if (s < 1e-6) return (s * 1e9).toFixed(0) + " ns";
      if (s < 1e-1) return (s * 1e3).toFixed(0) + " ms";
      return s.toFixed(2) + " s";
    }

    let lastBadge = "";
    return {
      onFrame(dt, elapsed) {
        ctrl.tick(dt);
        S.speedFrac = +speed.value;
        qGlow.material.opacity = 0.5 + 0.2 * Math.sin(elapsed * 2);

        // integrate each active front; the ONLY mechanism that differentiates a shell
        let maxFront = 0, primaryFront = 0, firstActive = null;
        for (const ev of events) {
          if (!ev.active) { ev.front.material.opacity = 0; ev.light.material.opacity = 0; ev.mGlow.material.opacity = 0; continue; }
          ev.age += dt;
          const lightR = Math.min(RMAX, SPEED_C * ev.age);
          const frontR = Math.min(lightR, SPEED_C * S.speedFrac * ev.age); // never outruns light
          const prog = clamp01(frontR / RMAX);
          ev.front.scale.setScalar(Math.max(0.001, frontR));
          ev.front.material.opacity = 0.11 * (1 - prog * 0.7);
          ev.light.scale.setScalar(Math.max(0.001, lightR));
          ev.light.material.opacity = 0.16 * (1 - prog * 0.6);
          ev.marker.position.copy(ev.pos); ev.mGlow.position.copy(ev.pos);
          ev.mGlow.material.opacity = 0.5;
          if (frontR > maxFront) maxFront = frontR;
          if (!firstActive) { firstActive = ev; primaryFront = frontR; }
        }

        // recompute per-shell point doubling from the active fronts
        for (const so of shellObjs) {
          const { dirs, tang, pos, col, geo, N, sh } = so;
          const r = sh.r;
          for (let i = 0; i < N; i++) {
            const bx = dirs[i][0] * r, by = dirs[i][1] * r, bz = dirs[i][2] * r;
            let split = 0;
            for (const ev of events) {
              if (!ev.active) continue;
              const frontR = Math.min(SPEED_C * ev.age, SPEED_C * S.speedFrac * ev.age);
              const d = Math.hypot(bx - ev.pos.x, by - ev.pos.y, bz - ev.pos.z);
              const s = clamp01((frontR - d) / BAND);
              if (s > split) split = s;
            }
            const off = 0.28 * split;   // tangential branch-pair separation (visible doubling)
            const tx = tang[i][0] * off, ty = tang[i][1] * off, tz = tang[i][2] * off;
            pos[i * 6] = bx + tx; pos[i * 6 + 1] = by + ty; pos[i * 6 + 2] = bz + tz;
            pos[i * 6 + 3] = bx - tx; pos[i * 6 + 4] = by - ty; pos[i * 6 + 5] = bz - tz;
            // colour: neutral single -> cyan / deep-cyan branch pair
            const ca_r = lerp(NEUTRAL.r, CYAN.r, split), ca_g = lerp(NEUTRAL.g, CYAN.g, split), ca_b = lerp(NEUTRAL.b, CYAN.b, split);
            const cb_r = lerp(NEUTRAL.r, CYAN2.r, split), cb_g = lerp(NEUTRAL.g, CYAN2.g, split), cb_b = lerp(NEUTRAL.b, CYAN2.b, split);
            const bright = 0.5 + 0.5 * split;
            col[i * 6] = ca_r * bright; col[i * 6 + 1] = ca_g * bright; col[i * 6 + 2] = ca_b * bright;
            col[i * 6 + 3] = cb_r * bright; col[i * 6 + 4] = cb_g * bright; col[i * 6 + 5] = cb_b * bright;
          }
          geo.attributes.position.needsUpdate = true;
          geo.attributes.color.needsUpdate = true;
        }

        // central qubit tints toward cyan once its own front has started
        const centreFired = events.some((e) => e.active && e.pos.lengthSq() < 0.02);
        qubit.material.emissive.copy(centreFired ? CYAN : VIOLET);

        // readouts
        const reached = shellNameReached(maxFront);
        outReadout.innerHTML = `differentiated out to: <span style="color:var(--cyan)">${reached}</span>`;
        clockReadout.innerHTML = `light-travel time: <span style="color:var(--amber)">${maxFront > 0 ? fmtClock(clockSeconds(primaryFront || maxFront)) : "0 ns"}</span>`;
        const recorded = maxFront >= SHELLS[0].r - 0.02;
        const want = recorded ? "RECORDED · IRREVERSIBLE" : "REVERSIBLE · FRONT HASN'T RECORDED";
        if (want !== lastBadge) { badge.set(want, recorded ? "info" : "entangle"); lastBadge = want; }
      },
      dispose() { ctrl.dispose(); unclick(); },
    };
  }, { camera: { fov: 46, z: 11.5, far: 60 }, alpha: true });

  // wired after createScene so `kick` is initialized before setup runs (async)
  const kick = kicker(scene, rm, 2600);
  btnFire.addEventListener("click", () => { S.doFire && S.doFire(); kick(); });
  btnBurst.addEventListener("click", () => { S.doBurst && S.doBurst(); kick(); });
  btnReset.addEventListener("click", () => { S.doReset && S.doReset(); kick(); });
  return scene;
}
