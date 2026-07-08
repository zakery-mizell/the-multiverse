/* multiverse-site shared runtime (ES module).
 *
 * Responsibilities:
 *  1. Top-nav current-page highlight.
 *  2. Sticky TOC scroll-spy + smooth jump.
 *  3. Lazy-init dispatcher for visualization modules (IntersectionObserver).
 *  4. KaTeX auto-render over elements carrying TeX (vendored KaTeX only).
 *
 * Visualization module contract (page tasks follow this):
 *   - Mark the mount element:  <div class="viz-panel" data-viz="dh-bell-gate"></div>
 *     (usually inside a <figure class="viz"> whose <figcaption> must remain
 *     readable even if the module fails to initialize).
 *   - Provide the module at    js/viz/<name>.js   exporting:
 *        export default function init(el) { ... }   // el = the [data-viz] element
 *     init may be async and may return a teardown function (currently unused).
 *   - The dispatcher imports the module the first time the element scrolls
 *     within 250px of the viewport, calls init(el) once, and sets
 *     el.dataset.vizState = "ready" | "failed". On failure it adds the class
 *     "viz-failed" to the closest <figure class="viz"> (or the element itself)
 *     and appends a .viz-fallback-note — the figure caption stays visible.
 *   - Modules needing three.js should use js/three-scene.js (see that file).
 */

const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- Viz harness ----------
 * A small services object passed to every viz module as an optional second
 * argument:  init(el, harness).  Single-arg modules keep working unchanged
 * (JS ignores extra arguments).  The harness centralizes the four concerns
 * every figure shares: WebGL availability, reduced-motion policy, DPR capping,
 * offscreen pause, and revealing a text fallback.
 */
const _webgl = (() => {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch (_) {
    return false;
  }
})();

const _registrations = new Map();
const _runObserver =
  "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const rec = _registrations.get(entry.target);
            if (!rec) continue;
            const wantRun =
              entry.isIntersecting && !document.hidden && !harness.reducedMotion;
            if (wantRun && !rec.running) {
              rec.running = true;
              try { rec.start(); } catch (e) { console.error("[harness] start() threw", e); }
            } else if (!wantRun && rec.running) {
              rec.running = false;
              try { rec.stop(); } catch (e) { console.error("[harness] stop() threw", e); }
            }
          }
        },
        { rootMargin: "120px 0px 120px 0px", threshold: 0.05 }
      )
    : null;

// Pause every registered animation when the tab is hidden; resume the ones
// still on-screen when it returns (unless reduced-motion).
document.addEventListener("visibilitychange", () => {
  for (const [el, rec] of _registrations) {
    if (document.hidden && rec.running) {
      rec.running = false;
      try { rec.stop(); } catch (_) {}
    } else if (!document.hidden && !rec.running && !harness.reducedMotion) {
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight) {
        rec.running = true;
        try { rec.start(); } catch (_) {}
      }
    }
  }
});

const harness = {
  /* WebGL available in this browser? (detected once) */
  webgl: _webgl,
  /* Snapshot of the reduced-motion media query. */
  reducedMotion: REDUCED_MOTION.matches,
  /* Capped device pixel ratio for canvas backing stores. */
  dpr() { return Math.min(window.devicePixelRatio || 1, 2); },
  /* Wire an element's animation to its visibility: start() on-screen,
     stop() offscreen.  Under reduced-motion, start() is never auto-called —
     modules must render a meaningful still and only advance on interaction. */
  register(el, { start, stop }) {
    _registrations.set(el, { start, stop, running: false });
    if (_runObserver) _runObserver.observe(el);
    else if (!harness.reducedMotion) { _registrations.get(el).running = true; start(); }
  },
  /* Reveal a figure's text fallback and hide its interactive apparatus. */
  showFallback(el, message) {
    const fig = el.closest("figure.viz") || el;
    fig.classList.add("viz-failed");
    const fb = fig.querySelector(".viz-fallback");
    if (fb) {
      fb.hidden = false;
      if (message) {
        const cap = fb.querySelector("figcaption") || fb;
        cap.textContent = message;
      }
    } else if (!fig.querySelector(".viz-fallback-note")) {
      const note = document.createElement("p");
      note.className = "viz-fallback-note";
      note.textContent =
        message ||
        "This interactive figure could not start in this browser; the caption below describes what it shows.";
      (el.querySelector(".viz-stage") || el).insertAdjacentElement("afterend", note);
    }
    const stage = fig.querySelector(".viz-stage");
    if (stage) stage.hidden = true;
    const controls = fig.querySelector(".viz-controls");
    if (controls) controls.hidden = true;
  },
};

// Keep the reduced-motion snapshot fresh if the user changes the setting.
if (REDUCED_MOTION.addEventListener) {
  REDUCED_MOTION.addEventListener("change", (e) => { harness.reducedMotion = e.matches; });
}

/* ---------- 1. Nav highlight ---------- */
function initNav() {
  const here = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".site-nav a[href]").forEach((a) => {
    const target = a.getAttribute("href").split("#")[0] || "index.html";
    if (target === here) a.setAttribute("aria-current", "page");
  });
}

/* ---------- 2. TOC scroll-spy ---------- */
function initToc() {
  const toc = document.querySelector(".toc");
  if (!toc) return;
  const links = Array.from(toc.querySelectorAll('a[href^="#"]'));
  if (!links.length) return;

  const byId = new Map();
  const targets = [];
  for (const link of links) {
    const id = decodeURIComponent(link.getAttribute("href").slice(1));
    const el = document.getElementById(id);
    if (el) {
      byId.set(id, link);
      targets.push(el);
    }
  }
  if (!targets.length) return;

  let activeLink = null;
  const setActive = (link) => {
    if (link === activeLink) return;
    if (activeLink) activeLink.classList.remove("active");
    activeLink = link;
    if (activeLink) {
      activeLink.classList.add("active");
      // Keep the highlighted entry in view inside a long TOC.
      const box = toc.getBoundingClientRect();
      const item = activeLink.getBoundingClientRect();
      if (item.top < box.top || item.bottom > box.bottom) {
        activeLink.scrollIntoView({ block: "nearest" });
      }
    }
  };

  // Pick the last target whose top has passed the reading line (~30% down).
  const update = () => {
    const line = window.innerHeight * 0.3;
    let current = targets[0];
    for (const el of targets) {
      if (el.getBoundingClientRect().top <= line) current = el;
      else break;
    }
    setActive(byId.get(current.id));
  };

  // IntersectionObserver wakes us cheaply; a scroll fallback covers fast jumps.
  const io = new IntersectionObserver(update, {
    rootMargin: "-20% 0px -60% 0px",
    threshold: 0,
  });
  targets.forEach((el) => io.observe(el));
  window.addEventListener("scroll", update, { passive: true });
  update();

  /* Jump-on-click that CHASES the target. Lazy-init viz panels grow the
     document while a jump is animating, so a destination computed once (native
     smooth scroll) lands short. Instead we re-measure the target every frame
     and ease toward it, which absorbs any layout shift and converges exactly. */
  const navEl = document.querySelector(".site-nav");
  const navH = () => {
    // Measure the sticky nav's real pixel height (var(--nav-h) is in rem, so
    // parsing the custom property would give a unitless number, not px).
    const h = navEl ? navEl.getBoundingClientRect().height : 52;
    return h + 20; // gap below the sticky nav
  };
  let chasing = 0;
  const chaseTo = (el) => {
    const token = ++chasing;
    const offset = navH();
    const maxMs = 1800;
    const t0 = performance.now();
    let stable = 0;
    const step = (now) => {
      if (token !== chasing) return; // superseded by a newer click
      const delta = el.getBoundingClientRect().top - offset;
      if (Math.abs(delta) < 1.2) {
        stable++;
      } else {
        stable = 0;
        window.scrollTo({ top: window.scrollY + delta * 0.3, behavior: "auto" });
      }
      if (stable < 3 && now - t0 < maxMs) {
        requestAnimationFrame(step);
      } else {
        // final exact snap once layout has settled
        window.scrollTo({
          top: window.scrollY + (el.getBoundingClientRect().top - offset),
          behavior: "auto",
        });
        update();
      }
    };
    requestAnimationFrame(step);
  };
  for (const link of links) {
    link.addEventListener("click", (e) => {
      const id = decodeURIComponent(link.getAttribute("href").slice(1));
      const el = document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      history.replaceState(null, "", "#" + id);
      setActive(byId.get(id));
      chaseTo(el);
    });
  }
}

/* ---------- 3. Lazy-init viz dispatcher ---------- */
function vizFail(el, err) {
  console.warn(`[viz] init failed for "${el.dataset.viz}" (graceful fallback shown):`, err);
  el.dataset.vizState = "failed";
  const fig = el.closest("figure.viz") || el;
  fig.classList.add("viz-failed");
  if (!fig.querySelector(".viz-fallback-note")) {
    const note = document.createElement("p");
    note.className = "viz-fallback-note";
    note.textContent =
      "This interactive figure could not start in this browser; the caption below describes what it shows.";
    el.insertAdjacentElement("afterend", note);
  }
}

function initVizDispatcher() {
  const hosts = document.querySelectorAll("[data-viz]");
  if (!hosts.length) return;

  const start = (el) => {
    if (el.dataset.vizState) return;
    el.dataset.vizState = "loading";
    const name = el.dataset.viz;
    import(`./viz/${name}.js`)
      .then((mod) => {
        if (typeof mod.default !== "function") {
          throw new Error(`js/viz/${name}.js has no default-export init(el)`);
        }
        // init(el) still works; init(el, harness) opts into the shared services.
        return mod.default(el, harness);
      })
      .then(() => {
        el.dataset.vizState = "ready";
      })
      .catch((err) => vizFail(el, err));
  };

  if (!("IntersectionObserver" in window)) {
    hosts.forEach(start);
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          io.unobserve(entry.target);
          start(entry.target);
        }
      }
    },
    { rootMargin: "250px 0px 250px 0px" }
  );
  hosts.forEach((el) => io.observe(el));
}

/* ---------- 4. KaTeX auto-render (vendored, offline) ---------- */
/* TeX conventions:
 *   <span class="tex">q_x(t)</span>                inline math
 *   <div class="tex tex-display">\hat H = ...</div> display math
 *   Optionally data-tex="..." overrides textContent (useful when the visible
 *   text should stay human-readable for the coverage checker).
 */
function initKatex() {
  const els = document.querySelectorAll(".tex");
  if (!els.length) return;
  if (typeof window.katex === "undefined") {
    console.warn("[math] vendor/katex.min.js not loaded; TeX left as source text.");
    return;
  }
  els.forEach((el) => {
    const src = el.dataset.tex ?? el.textContent;
    try {
      window.katex.render(src, el, {
        displayMode: el.classList.contains("tex-display"),
        throwOnError: false,
        strict: "ignore",
      });
    } catch (err) {
      console.error("[math] KaTeX render failed:", err, src);
      // Leave the TeX source visible rather than blanking the element.
    }
  });
}

/* ---------- 5. Compare-with-original pane ----------
 * Only papers with a source PDF map (dh / mv / rs) get the side-by-side
 * original. Loaded lazily so other pages pay nothing; the stylesheet is
 * injected here so per-page <head>s don't each need to list it. */
function initPdfCompare() {
  const paper = document.querySelector(".paper[data-paper]");
  if (!paper) return;
  if (!["dh", "mv", "rs"].includes(paper.dataset.paper)) return;

  if (!document.querySelector('link[data-pdfc]')) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "css/pdf-compare.css";
    link.setAttribute("data-pdfc", "");
    document.head.appendChild(link);
  }
  import("./pdf-compare.js")
    .then((mod) => mod.default())
    .catch((err) => console.warn("[pdf-compare] not loaded:", err));
}

/* ---------- 6. Collapsible TOC ----------
 * Injects a collapse toggle (and a vertical rail label for the collapsed
 * desktop state) into the sticky TOC without touching per-page markup. State
 * is a class on .layout and persists across pages via localStorage. */
function initTocCollapse() {
  const toc = document.querySelector(".layout > .toc");
  if (!toc) return;
  const layout = toc.closest(".layout");

  // Header row: existing .toc-title (if any) + the toggle button.
  const head = document.createElement("div");
  head.className = "toc-head";
  toc.insertBefore(head, toc.firstChild);
  const title = toc.querySelector(".toc-title");
  if (title) head.appendChild(title);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "toc-toggle";
  btn.innerHTML =
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3 L5 8 L10 13"/></svg>';
  head.appendChild(btn);

  // Vertical "Sections" label, shown only in the collapsed desktop rail.
  const vlabel = document.createElement("button");
  vlabel.type = "button";
  vlabel.className = "toc-vlabel";
  vlabel.textContent = "Sections";
  vlabel.tabIndex = -1;
  vlabel.setAttribute("aria-hidden", "true");
  toc.appendChild(vlabel);

  const KEY = "mv-toc-collapsed";
  const apply = (collapsed) => {
    layout.classList.toggle("toc-collapsed", collapsed);
    btn.setAttribute("aria-expanded", String(!collapsed));
    const label = collapsed ? "Expand sections" : "Collapse sections";
    btn.setAttribute("aria-label", label);
    btn.title = label;
  };

  let collapsed = false;
  try { collapsed = localStorage.getItem(KEY) === "1"; } catch (_) {}
  apply(collapsed);

  const toggle = () => {
    collapsed = !collapsed;
    apply(collapsed);
    try { localStorage.setItem(KEY, collapsed ? "1" : "0"); } catch (_) {}
  };
  btn.addEventListener("click", toggle);
  vlabel.addEventListener("click", toggle);
}

/* ---------- 7. Reveal-on-scroll (reference-format pages) ----------
 * On pages wrapped in .reffmt, prose blocks and section heads fade/slide in as
 * they enter view (ported from the reference site's revealObserver). No-op
 * elsewhere and under reduced motion (everything shown immediately). */
function initReveals() {
  const scope = document.querySelector(".reffmt");
  if (!scope) return;
  scope.querySelectorAll(".prose > *, .chapter-head").forEach((el) => el.classList.add("reveal"));
  const targets = scope.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window) || REDUCED_MOTION.matches) {
    targets.forEach((el) => el.classList.add("revealed"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add("revealed"); io.unobserve(e.target); }
      }
    },
    { threshold: 0.08 }
  );
  targets.forEach((el) => io.observe(el));
}

/* ---------- 8. Progress-dot nav (reference-format pages) ----------
 * Builds the fixed right-side dot nav from the numbered .chapter sections and
 * marks the current one as you scroll (ported from the reference buildNav). */
function initProgressNav() {
  const nav = document.getElementById("progress-nav");
  if (!nav) return;
  const sections = Array.from(document.querySelectorAll(".reffmt .chapter"));
  if (!sections.length) return;

  const buttons = new Map();
  for (const section of sections) {
    const title = section.querySelector(".chapter-title")?.textContent.trim() || section.id;
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", title);
    b.title = title;
    b.addEventListener("click", () =>
      section.scrollIntoView({ behavior: REDUCED_MOTION.matches ? "auto" : "smooth" })
    );
    nav.appendChild(b);
    buttons.set(section, b);
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        nav.querySelectorAll("button").forEach((x) => x.removeAttribute("aria-current"));
        buttons.get(entry.target)?.setAttribute("aria-current", "true");
      }
    },
    { rootMargin: "-45% 0px -45% 0px" }
  );
  sections.forEach((s) => io.observe(s));
}

/* ---------- boot ---------- */
function boot() {
  initNav();
  initToc();
  initTocCollapse();
  initKatex();
  initVizDispatcher();
  initPdfCompare();
  initReveals();
  initProgressNav();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}

export { REDUCED_MOTION, harness };
