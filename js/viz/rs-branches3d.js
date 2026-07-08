/* rs-branches3d.js — genuine three.js scene: the relative-state branch tree of
 * the two-qubit measurement (paper §3–§4), rendered in 3D through time. A single
 * trunk (the un-split measurer, its z-observable not yet sharp) runs along the
 * time axis; at the measurement event (the cnot) it forks into two autonomously
 * evolving branches — the relative descriptors q̂_{M,+1} (record +1, green) and
 * q̂_{M,-1} (record −1, violet). A small Bloch sphere sits at each branch tip: a
 * solid arrow marks the SHARP z-value of that universe (±1), while a faint
 * equatorial arrow, driven by the θ slider, shows the locally inaccessible
 * information a later Rz(θ) writes into the instance (eq. 4.5) — present in the
 * descriptor, absent from every local expectation value. Drag to orbit.
 *
 * Uses the shared createScene wrapper (lazy init, pixel-ratio cap, offscreen
 * pause, WebGL-failure fallback). Zero extra libraries.
 */
import { createScene } from "../three-scene.js";
import { h, cssVar, REDUCED } from "./rs-common.js";

export default function init(el) {
  el.classList.add("rs-branches3d");

  /* ---------- controls ---------- */
  let theta = 0.9;
  let spin = !REDUCED;
  const range = h("input", { type: "range", min: "0", max: "6.283", step: "0.01", value: String(theta),
    "aria-label": "Post-measurement rotation angle theta" });
  const thVal = h("span", { class: "rs-slider-val" });
  const btnSpin = h("button", { class: "rs-btn" + (spin ? " active" : ""), type: "button",
    "aria-pressed": String(spin) }, "auto-orbit");
  const controls = h("div", { class: "rs-controls" },
    h("label", { class: "rs-slider" }, "later Rz(θ):", range, thVal), btnSpin);
  el.append(controls);

  /* ---------- 3D host + overlay labels ---------- */
  const host = h("div", { class: "rs-3d-wrap" });
  host.style.height = "380px";
  el.append(host);

  const legend = h("div", { class: "legend" },
    h("span", { class: "chip chip--branch-a" }, "universe: record +1 (z sharp at +1)"),
    h("span", { class: "chip chip--branch-b" }, "universe: record −1 (z sharp at −1)"),
    h("span", { class: "chip chip--inaccessible" }, "hidden θ-information (locally inaccessible)"));
  el.append(legend);

  const note = h("div", { class: "rs-readout" },
    "Before the cnot the measurer is one system whose z-observable has no sharp value — the trunk. The measurement forks it into two relative descriptors, each a fully-fledged qubit with its record sharp (+1 up, −1 down). Slide θ: a later rotation on a branch spins the faint equatorial arrow, writing information into the instance's own x–y descriptors — yet the solid z-arrow, the only thing a local measurement can read, never moves. Definiteness is a within-universe fact; the extra information is real, local, and hidden. Drag to orbit.");
  el.append(note);

  range.addEventListener("input", () => { theta = parseFloat(range.value); });
  btnSpin.addEventListener("click", () => {
    spin = !spin;
    btnSpin.classList.toggle("active", spin);
    btnSpin.setAttribute("aria-pressed", String(spin));
  });

  return createScene(host, ({ THREE, scene, camera, renderer, container }) => {
    const colA = new THREE.Color(cssVar("--branch-a", "#6fd3ff"));
    const colB = new THREE.Color(cssVar("--branch-b", "#4aa8e0"));
    const colTrunk = new THREE.Color(cssVar("--ink-faint", "#5c6478"));
    const colHidden = new THREE.Color(cssVar("--locally-inaccessible-info", "#b48cff"));
    const colEdge = new THREE.Color(cssVar("--edge-strong", "rgba(232,234,242,0.16)"));
    const colAccent = new THREE.Color(cssVar("--accent", "#ffc36b"));

    camera.position.set(0, 1.4, 6.4);
    camera.lookAt(0, 0, 0);

    // Fog matched to the near-black page base, per the DNA (depth without chrome).
    scene.fog = new THREE.Fog(new THREE.Color(cssVar("--bg-0", "#05060a")).getHex(), 7.5, 13);

    const root = new THREE.Group();
    scene.add(root);

    scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x0a0e18, 0.7));
    scene.add(new THREE.AmbientLight(0xffffff, 0.5));
    const dir = new THREE.DirectionalLight(0xffffff, 0.85);
    dir.position.set(3, 5, 4);
    scene.add(dir);

    /* additive-glow halo sprite (the no-shadow glow look), reused at tips + fork */
    function glowSprite(color, size) {
      const cnv = document.createElement("canvas");
      cnv.width = cnv.height = 128;
      const g = cnv.getContext("2d");
      const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      const hex = "#" + color.getHexString();
      grd.addColorStop(0, hex); grd.addColorStop(0.25, hex);
      grd.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
      const tex = new THREE.CanvasTexture(cnv);
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex, blending: THREE.AdditiveBlending, transparent: true,
        depthWrite: false, opacity: 0.5,
      }));
      spr.scale.set(size, size, 1);
      return spr;
    }

    /* time axis */
    const axisMat = new THREE.LineBasicMaterial({ color: colEdge });
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-2.9, -1.55, 0), new THREE.Vector3(2.9, -1.55, 0),
    ]);
    root.add(new THREE.Line(axisGeo, axisMat));

    const FORK_X = -0.4, END_X = 2.4, START_X = -2.6;

    /* trunk tube (single, un-split measurer) */
    function tube(curve, color, radius) {
      const geo = new THREE.TubeGeometry(curve, 40, radius, 12, false);
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.1,
        emissive: color.clone().multiplyScalar(0.18) });
      return new THREE.Mesh(geo, mat);
    }
    root.add(tube(new THREE.LineCurve3(
      new THREE.Vector3(START_X, 0, 0), new THREE.Vector3(FORK_X, 0, 0)), colTrunk, 0.075));

    /* two branch tubes */
    root.add(tube(new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(FORK_X, 0, 0), new THREE.Vector3(0.7, 1.05, 0.35),
      new THREE.Vector3(END_X, 1.05, 0.35)), colA, 0.07));
    root.add(tube(new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(FORK_X, 0, 0), new THREE.Vector3(0.7, -1.05, -0.35),
      new THREE.Vector3(END_X, -1.05, -0.35)), colB, 0.07));

    /* fork marker (the cnot / measurement event) — pulsing amber with glow */
    const fork = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 20, 20),
      new THREE.MeshStandardMaterial({ color: colAccent, emissive: colAccent.clone().multiplyScalar(0.6) }));
    fork.position.set(FORK_X, 0, 0);
    root.add(fork);
    const forkGlow = glowSprite(colAccent, 0.9);
    forkGlow.position.set(FORK_X, 0, 0);
    root.add(forkGlow);

    /* Bloch sphere + arrows at a branch tip; returns the hidden equatorial arrow */
    function blochTip(pos, color, zUp) {
      const g = new THREE.Group();
      g.position.copy(pos);
      root.add(g);
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 24, 18),
        new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.14,
          roughness: 1, metalness: 0 }));
      g.add(sphere);
      g.add(glowSprite(color, 1.5));
      const wire = new THREE.LineSegments(
        new THREE.WireframeGeometry(new THREE.SphereGeometry(0.42, 10, 7)),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.35 }));
      g.add(wire);
      // solid sharp-z arrow
      const zArrow = new THREE.ArrowHelper(
        new THREE.Vector3(0, zUp ? 1 : -1, 0), new THREE.Vector3(0, 0, 0),
        0.6, color.getHex(), 0.18, 0.11);
      g.add(zArrow);
      // faint equatorial (hidden-info) arrow, rotated in x–z plane by theta
      const hArrow = new THREE.ArrowHelper(
        new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 0),
        0.5, colHidden.getHex(), 0.14, 0.09);
      hArrow.setLength(0.5, 0.14, 0.09);
      g.add(hArrow);
      return hArrow;
    }
    const hA = blochTip(new THREE.Vector3(END_X, 1.05, 0.35), colA, true);
    const hB = blochTip(new THREE.Vector3(END_X, -1.05, -0.35), colB, false);

    /* trunk-start Bloch sphere: the not-yet-sharp measurer */
    const trunkBloch = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 20, 14),
      new THREE.MeshStandardMaterial({ color: colTrunk, transparent: true, opacity: 0.16 }));
    trunkBloch.position.set(START_X, 0, 0);
    root.add(trunkBloch);

    /* ---------- overlay labels ---------- */
    function mkLabel(text, cssColorVar) {
      const d = h("div", { class: "rs-3d-label" }, text);
      if (cssColorVar) d.style.setProperty("--lc", cssVar(cssColorVar, "#ccc"));
      container.appendChild(d);
      return d;
    }
    const labels = [
      { el: mkLabel("t = 0", "--ink-muted"), pos: new THREE.Vector3(START_X, -0.55, 0) },
      { el: mkLabel("cnot", "--accent"), pos: new THREE.Vector3(FORK_X, 0.32, 0) },
      { el: mkLabel("q̂ₘ,₊₁", "--branch-a"), pos: new THREE.Vector3(END_X, 1.7, 0.35) },
      { el: mkLabel("q̂ₘ,₋₁", "--branch-b"), pos: new THREE.Vector3(END_X, -1.7, -0.35) },
    ];

    /* ---------- pointer-drag orbit ---------- */
    let dragging = false, px = 0, py = 0;
    let yaw = 0.5, pitch = 0.15;
    const onDown = (e) => { dragging = true; const p = pt(e); px = p.x; py = p.y; };
    const onMove = (e) => {
      if (!dragging) return;
      const p = pt(e);
      yaw += (p.x - px) * 0.01; pitch += (p.y - py) * 0.01;
      pitch = Math.max(-1.1, Math.min(1.1, pitch));
      px = p.x; py = p.y;
    };
    const onUp = () => { dragging = false; };
    function pt(e) { const t = e.touches ? e.touches[0] : e; return { x: t.clientX, y: t.clientY }; }
    renderer.domElement.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    const v = new THREE.Vector3();
    function projectLabels() {
      const w = container.clientWidth, hgt = container.clientHeight || 380;
      for (const L of labels) {
        v.copy(L.pos).applyEuler(root.rotation);
        v.project(camera);
        const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * hgt;
        L.el.style.left = x + "px";
        L.el.style.top = y + "px";
        L.el.style.opacity = v.z < 1 ? "1" : "0";
      }
    }

    let clock = 0;
    return {
      onFrame(dt) {
        clock += dt;
        if (spin && !dragging) yaw += dt * 0.25;
        root.rotation.y = yaw;
        root.rotation.x = pitch;
        // measurement-marker pulse (the DNA's marker idiom)
        const pulse = 1 + 0.12 * Math.sin(clock * 3);
        fork.scale.setScalar(pulse);
        forkGlow.scale.set(0.9 * pulse, 0.9 * pulse, 1);
        forkGlow.material.opacity = 0.4 + 0.15 * Math.sin(clock * 3);
        // hidden-info arrow twists with theta, in the branch's local x–z plane
        hA.setDirection(new THREE.Vector3(Math.cos(theta), 0, Math.sin(theta)));
        hB.setDirection(new THREE.Vector3(Math.cos(theta), 0, Math.sin(theta)));
        thVal.textContent = theta.toFixed(2) + " rad";
        projectLabels();
      },
      onResize() { projectLabels(); },
      dispose() {
        renderer.domElement.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        labels.forEach((L) => L.el.remove());
      },
    };
  }, { camera: { fov: 45, z: 6.4 }, alpha: true });
}
