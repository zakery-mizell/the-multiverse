/* three-scene.js — shared wrapper around vendored three.module.js.
 *
 * Guarantees for every 3D scene on the site:
 *   - three.js is imported lazily (dynamic import) only when the scene's
 *     container first approaches the viewport;
 *   - devicePixelRatio is capped at 2;
 *   - the render loop pauses whenever the container is offscreen and when the
 *     document is hidden;
 *   - WebGL/renderer failures are caught: the container is marked failed and
 *     the surrounding <figure class="viz"> caption remains visible (site.js
 *     styles .viz-failed; here we also add the fallback note when used
 *     standalone).
 *
 * Usage from a viz module (js/viz/*.js):
 *
 *   import { createScene } from "../three-scene.js";
 *
 *   export default function init(el) {
 *     return createScene(el, ({ THREE, scene, camera, renderer, width, height }) => {
 *       // build the scene...
 *       return {
 *         onFrame(dt, elapsed) { ... },        // called per animation frame
 *         onResize(w, h) { ... },              // optional
 *         dispose() { ... },                   // optional
 *       };
 *     }, { camera: { fov: 45, z: 6 }, alpha: true });
 *   }
 *
 * createScene resolves once the scene is running (or throws, letting the
 * site.js dispatcher run its fallback path). It may also be called directly
 * on a container that is already visible (e.g. the landing hero).
 */

const PIXEL_RATIO_CAP = 2;
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function whenVisible(el) {
  return new Promise((resolve) => {
    if (!("IntersectionObserver" in window)) return resolve();
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          resolve();
        }
      },
      { rootMargin: "250px 0px 250px 0px" }
    );
    io.observe(el);
  });
}

export async function createScene(container, setup, opts = {}) {
  await whenVisible(container);

  let THREE;
  try {
    THREE = await import("../vendor/three.module.js");

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight || Math.round(width * 0.62));

    // Probe WebGL ourselves first: THREE.WebGLRenderer logs its own
    // console.error if context creation fails, so detect unavailability here
    // and route straight to the graceful fallback in the catch below.
    const probe = document.createElement("canvas");
    if (!(probe.getContext("webgl2") || probe.getContext("webgl") ||
          probe.getContext("experimental-webgl"))) {
      throw new Error("WebGL unavailable");
    }

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: opts.alpha !== false,
      ...(opts.renderer || {}),
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PIXEL_RATIO_CAP));
    renderer.setSize(width, height);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "auto";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const cam = opts.camera || {};
    const camera = new THREE.PerspectiveCamera(
      cam.fov ?? 50,
      width / height,
      cam.near ?? 0.1,
      cam.far ?? 100
    );
    camera.position.z = cam.z ?? 5;

    const hooks =
      (await setup({ THREE, scene, camera, renderer, container, width, height })) || {};

    /* ----- run/pause management ----- */
    let running = false;
    let rafId = 0;
    let last = performance.now();
    const t0 = last;

    const frame = (now) => {
      if (!running) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      try {
        hooks.onFrame && hooks.onFrame(dt, (now - t0) / 1000);
        renderer.render(scene, camera);
      } catch (err) {
        console.error("[three-scene] frame error, stopping loop:", err);
        stop();
        return;
      }
      rafId = requestAnimationFrame(frame);
    };
    const start = () => {
      if (running) return;
      running = true;
      last = performance.now();
      rafId = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(rafId);
    };

    /* Render one meaningful still frame now (used as the initial paint and as
       the whole render path under reduced motion). */
    const renderStill = () => {
      try {
        hooks.onFrame && hooks.onFrame(0, 0);
        renderer.render(scene, camera);
      } catch (err) {
        console.error("[three-scene] still-frame render failed:", err);
      }
    };

    // Under reduced motion we NEVER autoplay: paint a meaningful still and let
    // interaction/resize re-render. Otherwise, pause when offscreen or hidden.
    if (REDUCED_MOTION) {
      renderStill();
    } else if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        (entries) => {
          entries.some((e) => e.isIntersecting) ? start() : stop();
        },
        { rootMargin: "100px 0px 100px 0px" }
      ).observe(container);
    } else {
      start();
    }
    // Pause when the tab is hidden.
    document.addEventListener("visibilitychange", () => {
      if (REDUCED_MOTION) return;
      if (document.hidden) stop();
      else if (isNearViewport(container)) start();
    });

    // Resize with the container.
    if ("ResizeObserver" in window) {
      new ResizeObserver(() => {
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight || Math.round(w * 0.62));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        hooks.onResize && hooks.onResize(w, h);
        if (!running) renderStill(); // keep the still crisp after a resize
      }).observe(container);
    }

    if (!REDUCED_MOTION) start();
    return {
      THREE,
      scene,
      camera,
      renderer,
      start,
      stop,
      dispose() {
        stop();
        hooks.dispose && hooks.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      },
    };
  } catch (err) {
    // WebGL unavailable, vendored module missing, or setup threw: keep the
    // page readable. Mark the figure and surface the standard fallback note.
    console.warn("[three-scene] init failed (graceful fallback shown):", err);
    const fig = container.closest("figure.viz") || container;
    fig.classList.add("viz-failed");
    if (!fig.querySelector(".viz-fallback-note")) {
      const note = document.createElement("p");
      note.className = "viz-fallback-note";
      note.textContent =
        "3D view unavailable in this browser; the caption describes what it shows.";
      container.insertAdjacentElement("afterend", note);
    }
    throw err;
  }
}

function isNearViewport(el) {
  const r = el.getBoundingClientRect();
  return r.bottom > -100 && r.top < window.innerHeight + 100;
}
