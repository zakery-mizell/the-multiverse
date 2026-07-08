/* bp-locality3d.js — §6: nothing jumps, information stays local.
 *
 * Two entangled particles (cyan) are created together at the centre and carried
 * apart along ±x. A violet ENTANGLEMENT link joins them (it is shared, but
 * nothing ever flows along it). A separate amber CLASSICAL-MESSAGE channel arcs
 * over the top. Measure particle A and a small amber information TOKEN travels
 * only along the message channel, at finite speed — particle B stays literally
 * unaffected until the token physically arrives, then the correlation appears.
 *
 * Toggle "show the myth" to draw the popular instantaneous red arrow straight
 * between the pair, with the badge "no such arrow exists (Deutsch–Hayden)": in
 * the Heisenberg picture that arrow is a fiction; the quantum information rides
 * inside the ordinary classical message. Drag to orbit.
 */
import { createScene } from "../three-scene.js";
import {
  scaffold, orbit, glowSprite, makeLabel, kicker, legend,
  branch, info, entangle, inks, clamp01, lerp, REDUCED, h,
} from "./bp-common.js";
import { makeBadge, makeCallout } from "./kit.js";

const AX = 3.1; // half-separation

export default function init(el, harness) {
  const rm = harness?.reducedMotion ?? REDUCED;
  const { stage } = scaffold(el, { ratio: 0.6, minH: 400, maxH: 560 });

  const statusBadge = makeBadge("ENTANGLED · SHARED, NOT SIGNALLING", "branch");
  const mythBadge = makeBadge("NO SUCH ARROW EXISTS · DEUTSCH–HAYDEN", "entangle");
  mythBadge.el.style.display = "none";
  const progress = h("span.live-readout");
  const bStatus = h("span.live-readout", { style: "margin-left:1rem" });

  const mythToggle = h("button", { type: "button", "aria-pressed": "false" }, "Show the myth");
  const hint = h("p.viz-hint", {}, "Measure A, then watch the information travel — only along the physical message, never jumping. Drag to orbit.");
  const controls = h("div.viz-controls", {},
    h("div.ctl-group", {},
      h("button", { type: "button" }, "Measure A"),
      h("button", { type: "button" }, "Reset")),
    mythToggle);
  const btnMeasure = controls.querySelectorAll("button")[0];
  const btnReset = controls.querySelectorAll("button")[1];

  const badgeRow = h("div.viz-controls", { style: "border-top:none;padding-top:.4rem" },
    statusBadge.el, mythBadge.el, progress, bStatus);
  const calloutWrap = h("div");
  el.append(hint, controls, badgeRow, calloutWrap,
    legend([["branch", "entangled particles"], ["entangle", "entanglement (nothing flows)"], ["info", "classical message (carries the info)"]]));
  el.setAttribute("role", "img");
  el.setAttribute("aria-label",
    "Two entangled particles carried apart in three dimensions; measuring one sends an amber information token only along the physical message channel to the other, arriving at finite speed — never leaping across the gap.");

  const S = { measure: null, reset: null, myth: false };

  const scene = createScene(stage, ({ THREE, scene, camera, renderer }) => {
    camera.position.set(0, 1.1, 9.0);
    camera.lookAt(0, 0, 0);
    scene.fog = new THREE.Fog(new THREE.Color(inks().bg0).getHex(), 10, 20);
    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const dir = new THREE.DirectionalLight(0xffffff, 0.5); dir.position.set(3, 5, 4); scene.add(dir);

    const world = new THREE.Group();
    scene.add(world);

    const CYAN = new THREE.Color(branch());
    const AMBER = new THREE.Color(info());
    const VIOLET = new THREE.Color(entangle());
    const RED = new THREE.Color("#ff5a6a");

    const qbez = (p0, p1, p2, t, out) => {
      const u = 1 - t;
      out.set(
        u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
        u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
        u * u * p0.z + 2 * u * t * p1.z + t * t * p2.z);
      return out;
    };

    // particles
    const mkParticle = (cx) => {
      const g = new THREE.Group();
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.22, 22, 22),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: CYAN, emissiveIntensity: 0.7, roughness: 0.3 }));
      g.add(s);
      g.add(glowSprite(THREE, CYAN.getHex(), 1.0, 0.6));
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.4, 32),
        new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      g.add(ring);
      g.position.x = cx;
      world.add(g);
      return { g, core: s, ring };
    };
    const A = mkParticle(-AX), B = mkParticle(AX);

    // creation flash at origin
    const birth = glowSprite(THREE, VIOLET.getHex(), 1.4, 0);
    world.add(birth);

    // links (rebuilt cheaply each frame from current particle positions)
    const entMat = new THREE.LineDashedMaterial({ color: VIOLET, dashSize: 0.16, gapSize: 0.12, transparent: true, opacity: 0.75 });
    const entLine = new THREE.Line(new THREE.BufferGeometry(), entMat); world.add(entLine);
    const msgMat = new THREE.LineBasicMaterial({ color: AMBER, transparent: true, opacity: 0.35 });
    const msgLine = new THREE.Line(new THREE.BufferGeometry(), msgMat); world.add(msgLine);
    const mythMat = new THREE.LineBasicMaterial({ color: RED, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const mythLine = new THREE.Line(new THREE.BufferGeometry(), mythMat); world.add(mythLine);

    // the travelling information token
    const token = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: AMBER, emissiveIntensity: 1.0, roughness: 0.3 }));
    token.visible = false; world.add(token);
    const tokenGlow = glowSprite(THREE, AMBER.getHex(), 0.7, 0); world.add(tokenGlow);

    // labels
    const mkL = (txt, color, pos, worldH = 0.26) => { const l = makeLabel(THREE, txt, { color, worldH, px: 40 }); l.position.copy(pos); world.add(l); return l; };
    mkL("particle A", inks().dim, new THREE.Vector3(-AX, -0.55, 0));
    mkL("particle B", inks().dim, new THREE.Vector3(AX, -0.55, 0));
    mkL("entanglement — nothing flows here", "#b48cff", new THREE.Vector3(0, -1.9, 0), 0.3);
    mkL("classical message carries the information", "#ffc36b", new THREE.Vector3(0, 2.15, 0), 0.3);
    const mythLabel = mkL("instantaneous ‘influence’ (myth)", "#ff8a94", new THREE.Vector3(0, 0.55, 0), 0.28);
    mythLabel.material.opacity = 0;

    const ctrl = orbit(renderer.domElement, world, { yaw: 0.0, pitch: 0.16, spin: 0.04, rm });

    // control points
    const entC = new THREE.Vector3(0, -1.35, 0);
    const msgC = new THREE.Vector3(0, 1.55, 0);
    const tmp = new THREE.Vector3();

    function updateLine(line, mat, p1, p2, ctrlPt, jagged) {
      const pts = [];
      const M = jagged ? 22 : 40;
      for (let i = 0; i <= M; i++) {
        const t = i / M;
        qbez(p1, ctrlPt, p2, t, tmp);
        if (jagged && i > 0 && i < M) {
          tmp.y += (Math.sin(i * 12.9 + jagged) * 0.5 + Math.sin(i * 4.1) * 0.3) * 0.28;
          tmp.z += Math.sin(i * 7.3 + jagged * 1.7) * 0.22;
        }
        pts.push(tmp.clone());
      }
      line.geometry.setFromPoints(pts);
      if (mat.isLineDashedMaterial) line.computeLineDistances();
    }

    // state
    let spread = rm ? 1 : 0;   // carry-apart animation
    let measured = false, tokenP = 0, delivered = false, flashA = 0, birthT = rm ? 1 : 0;
    // Snap the carry-apart to complete so an early first click still fires the
    // measurement (the token then travels), instead of silently no-op'ing.
    S.measure = () => { spread = 1; measured = true; tokenP = 0; delivered = false; flashA = 1; };
    S.reset = () => { spread = 0; measured = false; tokenP = 0; delivered = false; flashA = 0; birthT = 0; token.visible = false; B.ring.material.opacity = 0; };

    const posA = new THREE.Vector3(), posB = new THREE.Vector3();

    return {
      onFrame(dt, elapsed) {
        ctrl.tick(dt);
        S.myth = mythToggle.getAttribute("aria-pressed") === "true";

        // carry-apart + creation flash
        spread += (1 - spread) * Math.min(1, dt * 2.2);
        posA.set(lerp(0, -AX, spread), 0, 0);
        posB.set(lerp(0, AX, spread), 0, 0);
        A.g.position.copy(posA); B.g.position.copy(posB);
        birthT += (1 - birthT) * Math.min(1, dt * 3);
        birth.material.opacity = 0.6 * (1 - birthT) * (1 - spread) + 0.05 * Math.max(0, 1 - spread);

        // rebuild links between current positions
        updateLine(entLine, entMat, posA, posB, entC, 0);
        updateLine(msgLine, msgMat, posA, posB, msgC, 0);
        entMat.opacity = 0.55 + 0.25 * Math.sin(elapsed * 1.6);

        // measurement flash at A
        flashA = Math.max(0, flashA - dt * 1.6);
        A.core.material.emissive.copy(CYAN).lerp(AMBER, flashA);

        // token travels ONLY along the amber message arc, at finite speed
        if (measured && tokenP < 1) tokenP = clamp01(tokenP + dt * 0.55);
        if (measured) {
          qbez(posA, msgC, posB, tokenP, tmp);
          token.visible = true; token.position.copy(tmp);
          tokenGlow.position.copy(tmp); tokenGlow.material.opacity = 0.8;
          if (tokenP >= 1 && !delivered) delivered = true;
        }
        // B stays unaffected until the token arrives
        const wantRing = delivered ? 1 : 0;
        B.ring.material.opacity += (wantRing * (0.6 + 0.3 * Math.sin(elapsed * 4)) - B.ring.material.opacity) * Math.min(1, dt * 4);
        B.ring.lookAt(camera.position);
        B.core.material.emissive.copy(delivered ? AMBER : CYAN);

        // the myth arrow
        if (S.myth) {
          updateLine(mythLine, mythMat, posA, posB, new THREE.Vector3(0, 0.3, 0), 1 + Math.floor(elapsed * 12) % 5);
          mythMat.opacity = 0.5 + 0.4 * Math.abs(Math.sin(elapsed * 9));
          mythLabel.material.opacity = 0.9;
        } else {
          mythMat.opacity = 0; mythLabel.material.opacity = 0;
        }

        // readouts
        progress.innerHTML = measured
          ? `message en route: <span style="color:var(--amber)">${Math.round(tokenP * 100)}%</span>`
          : `<span style="color:var(--ink-faint)">idle — measure A to send the message</span>`;
        bStatus.innerHTML = delivered
          ? `B: <span style="color:var(--amber)">correlated (message delivered)</span>`
          : measured ? `B: <span style="color:var(--cyan)">still unaffected (message en route)</span>`
          : `B: <span style="color:var(--cyan)">undisturbed</span>`;
        const st = delivered ? ["INFORMATION DELIVERED LOCALLY", "info"] : ["ENTANGLED · SHARED, NOT SIGNALLING", "branch"];
        if (statusBadge.el.textContent !== st[0]) statusBadge.set(st[0], st[1]);
      },
      dispose() { ctrl.dispose(); },
    };
  }, { camera: { fov: 46, z: 9.0, far: 40 }, alpha: true });

  const kick = kicker(scene, rm, 2600);
  btnMeasure.addEventListener("click", () => { S.measure && S.measure(); kick(); });
  btnReset.addEventListener("click", () => { S.reset && S.reset(); kick(); });
  mythToggle.addEventListener("click", () => {
    const on = mythToggle.getAttribute("aria-pressed") !== "true";
    mythToggle.setAttribute("aria-pressed", String(on));
    mythBadge.el.style.display = on ? "" : "none";
    calloutWrap.replaceChildren(on ? makeCallout(
      "The popular myth",
      "The instantaneous red arrow drawn between the particles does not exist. Deutsch & Hayden (1999) showed that in the Heisenberg picture each piece of quantum information stays put and travels only through local contact — the correlation you measure rides inside the ordinary classical message.",
      "entangle") : null);
    kick();
  });
  return scene;
}
