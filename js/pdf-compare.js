/* Compare-with-original: a side pane that shows the original PDF pages next to
 * the translated prose, follows the reading position, and links passages both
 * ways.
 *
 *   prose  → original :  scroll-follow, hover-peek, click-to-jump, and
 *                        text-selection all highlight the matching lines on the
 *                        original page.
 *   original → prose  :  clicking a spot on a page scrolls the prose to the
 *                        paragraph it was translated from and pulses it.
 *
 * Data comes from originals/<paper>/pdfmap.json (built by tools/build_pdfmap.py):
 *   { pages, pageW, pageH, imgW, imgH, units: { "<id>": {page, rects:[[p,x0,y0,x1,y1]]} } }
 * Page images live at originals/<paper>/pNNN.png. Rects are PDF points with a
 * top-left origin, so they map to page fractions by dividing by pageW/pageH.
 *
 * Everything is built lazily on first open; pages/highlights use fixed
 * aspect-ratio frames so scroll math is correct before images decode.
 */

const PAPERS = new Set(["dh", "mv", "rs"]);

export default function initPdfCompare() {
  const article = document.querySelector(".paper[data-paper]");
  if (!article) return;
  const paper = article.dataset.paper;
  if (!PAPERS.has(paper)) return;

  const base = `originals/${paper}`;
  let data = null;                 // pdfmap.json once loaded
  let built = false;               // pane DOM built?
  let open = false;
  let follow = true;               // scroll-follow enabled
  let activeId = null;             // currently linked unit id
  let unitEls = [];                // [{id, el, unit}] in document order
  const pageFrames = [];           // 1-based: pageFrames[n] = {frame, ov}
  let suppressFollowUntil = 0;     // ignore prose-scroll follow briefly after a manual jump

  /* ----- DOM scaffold (built once, before data) ----- */
  const toggle = el("button", "pdfc-toggle", {
    type: "button",
    "aria-expanded": "false",
    title: "Show the original paper side by side",
  });
  toggle.innerHTML = `<span class="pdfc-ico" aria-hidden="true">◫</span><span class="pdfc-label">Compare with original</span>`;
  toggle.addEventListener("click", () => setOpen(!open));
  document.body.appendChild(toggle);

  const pane = el("aside", "pdfc-pane", { "aria-label": "Original paper", hidden: "" });
  pane.innerHTML = `
    <div class="pdfc-head">
      <div class="pdfc-titles">
        <div class="pdfc-kicker">Original manuscript</div>
        <div class="pdfc-doc"></div>
      </div>
      <label class="pdfc-follow" title="Keep the page in sync as you read">
        <input type="checkbox" checked> Follow
      </label>
      <button class="pdfc-close" type="button" title="Close (Esc)" aria-label="Close original">✕</button>
    </div>
    <div class="pdfc-hint">Click a paragraph to jump · click the page to find it in the text</div>
    <div class="pdfc-scroll" tabindex="0"></div>`;
  document.body.appendChild(pane);

  const scroller = pane.querySelector(".pdfc-scroll");
  const followBox = pane.querySelector(".pdfc-follow input");
  pane.querySelector(".pdfc-close").addEventListener("click", () => setOpen(false));
  followBox.addEventListener("change", () => {
    follow = followBox.checked;
    if (follow) syncFromReadingLine(true);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && open) setOpen(false);
  });

  /* ----- Open / close ----- */
  async function setOpen(next) {
    if (next === open) return;
    if (next && !built) {
      try {
        await build();
      } catch (err) {
        console.error("[pdf-compare] failed to load original:", err);
        toggle.querySelector(".pdfc-label").textContent = "Original unavailable";
        return;
      }
    }
    open = next;
    document.body.classList.toggle("pdfc-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    if (open) {
      pane.hidden = false;
      // Jump straight to whatever the reader is currently looking at.
      requestAnimationFrame(() => syncFromReadingLine(true));
    } else {
      // Keep it in the DOM (transform-animated out) but let it settle hidden.
      setTimeout(() => { if (!open) pane.hidden = true; }, 340);
    }
  }

  /* ----- Build pane contents from data ----- */
  async function build() {
    const res = await fetch(`${base}/pdfmap.json`, { cache: "force-cache" });
    if (!res.ok) throw new Error(`pdfmap ${res.status}`);
    data = await res.json();
    built = true;

    pane.querySelector(".pdfc-doc").textContent = data.title || "";
    scroller.style.setProperty("--pdfc-ar", `${data.imgW} / ${data.imgH}`);

    // Collect linkable prose elements that have a mapping, in document order.
    unitEls = [];
    for (const [id, unit] of Object.entries(data.units)) {
      const node = document.getElementById(id);
      if (node) {
        node.classList.add("pdfc-linkable");
        unitEls.push({ id, el: node, unit });
      }
    }
    unitEls.sort((a, b) =>
      a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
    );

    // Page frames (1-based). Fixed aspect-ratio → correct height before decode.
    const frag = document.createDocumentFragment();
    for (let n = 1; n <= data.pages; n++) {
      const frame = el("div", "pdfc-page");
      frame.style.setProperty("--pdfc-ar", `${data.imgW} / ${data.imgH}`);
      frame.dataset.page = String(n);
      const img = el("img", null, {
        src: `${base}/${pad(n)}.png`,
        alt: `Original page ${n}`,
        loading: "lazy",
        decoding: "async",
        draggable: "false",
      });
      const ov = el("div", "pdfc-ov");
      const tag = el("div", "pdfc-pagenum");
      tag.textContent = `p. ${n}`;
      frame.append(img, ov, tag);
      frame.addEventListener("click", (e) => onPageClick(n, frame, e));
      frag.appendChild(frame);
      pageFrames[n] = { frame, ov };
    }
    scroller.appendChild(frag);

    wireProse();
  }

  /* ----- Prose-side interactions ----- */
  function wireProse() {
    for (const { id, el: node } of unitEls) {
      node.addEventListener("mouseenter", () => {
        if (open && id !== activeId) highlight(id, { scroll: true, soft: true });
      });
      node.addEventListener("click", (e) => {
        // Don't hijack clicks on links / math inside the paragraph.
        if (e.target.closest("a")) return;
        if (open) { highlight(id, { scroll: true, pulse: true }); markProse(id); }
      });
    }
    // Text selection in the prose → highlight the covering paragraph(s).
    document.addEventListener("selectionchange", () => {
      if (!open) return;
      const sel = document.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return;
      const node = sel.getRangeAt(0).commonAncestorContainer;
      const host = (node.nodeType === 1 ? node : node.parentElement)?.closest("[id].pdfc-linkable");
      if (host && host.id !== activeId) {
        suppressFollowUntil = performance.now() + 1200;
        highlight(host.id, { scroll: true, pulse: false });
        markProse(host.id);
      }
    });
  }

  /* ----- Original-side interaction: click a page → find the paragraph ----- */
  function onPageClick(pageNum, frame, e) {
    if (!data) return;
    const r = frame.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width;
    const fy = (e.clientY - r.top) / r.height;
    const xpt = fx * data.pageW;
    const ypt = fy * data.pageH;

    let best = null;
    let bestDist = Infinity;
    for (const item of unitEls) {
      for (const rect of item.unit.rects) {
        if (rect[0] !== pageNum) continue;
        const [, x0, y0, x1, y1] = rect;
        const inside = xpt >= x0 && xpt <= x1 && ypt >= y0 && ypt <= y1;
        // Distance to the rect's vertical band (columns matter less than lines).
        const dy = ypt < y0 ? y0 - ypt : ypt > y1 ? ypt - y1 : 0;
        const dx = xpt < x0 ? x0 - xpt : xpt > x1 ? xpt - x1 : 0;
        const dist = inside ? 0 : dy * 3 + dx;
        if (dist < bestDist) { bestDist = dist; best = item; }
        if (inside) break;
      }
    }
    // Only accept a reasonably close hit (within ~half a page vertically).
    if (!best || bestDist > data.pageH * 0.5) return;
    suppressFollowUntil = performance.now() + 1400;
    highlight(best.id, { scroll: false, pulse: true });
    markProse(best.id);
    best.el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
  }

  /* ----- Core: draw highlight for a unit, optionally scroll the pane ----- */
  function highlight(id, { scroll = false, pulse = false, soft = false } = {}) {
    const unit = data.units[id];
    if (!unit) return;
    activeId = id;

    // Clear previous overlays.
    for (const pf of pageFrames) if (pf) pf.ov.replaceChildren();

    let firstBox = null;
    for (const [p, x0, y0, x1, y1] of unit.rects) {
      const pf = pageFrames[p];
      if (!pf) continue;
      const box = el("div", "pdfc-hl on");
      box.style.left = pct(x0 / data.pageW);
      box.style.top = pct(y0 / data.pageH);
      box.style.width = pct((x1 - x0) / data.pageW);
      box.style.height = pct((y1 - y0) / data.pageH);
      if (pulse) box.classList.add("pulse");
      pf.ov.appendChild(box);
      if (!firstBox) firstBox = { page: p, y0 };
    }

    if (scroll && firstBox) scrollPaneTo(firstBox.page, firstBox.y0, soft);
    if (!soft) markProse(id);
  }

  function scrollPaneTo(page, y0pt, soft) {
    const pf = pageFrames[page];
    if (!pf) return;
    const frameTop = pf.frame.offsetTop; // relative to scroller content
    const yFrac = y0pt / data.pageH;
    const target = frameTop + yFrac * pf.frame.offsetHeight - scroller.clientHeight * 0.28;
    scroller.scrollTo({
      top: Math.max(0, target),
      behavior: soft || reducedMotion() ? "auto" : "smooth",
    });
  }

  /* ----- Prose "active source" marker ----- */
  let markedEl = null;
  function markProse(id) {
    const node = document.getElementById(id);
    if (markedEl && markedEl !== node) markedEl.classList.remove("pdfc-active-src");
    if (node) { node.classList.add("pdfc-active-src"); markedEl = node; }
  }

  /* ----- Scroll-follow: pick the unit at the reading line ----- */
  function currentUnitAtReadingLine() {
    if (!unitEls.length) return null;
    const line = window.innerHeight * 0.32;
    let current = unitEls[0];
    for (const item of unitEls) {
      if (item.el.getBoundingClientRect().top <= line) current = item;
      else break;
    }
    return current;
  }
  function syncFromReadingLine(force) {
    if (!open || !data) return;
    if (!force && !follow) return;
    if (!force && performance.now() < suppressFollowUntil) return;
    const item = currentUnitAtReadingLine();
    if (item && (force || item.id !== activeId)) {
      highlight(item.id, { scroll: true, soft: true });
    }
  }

  let ticking = false;
  window.addEventListener(
    "scroll",
    () => {
      if (!open || !follow || ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        syncFromReadingLine(false);
      });
    },
    { passive: true }
  );
}

/* ---------- tiny helpers ---------- */
function el(tag, cls, attrs) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (attrs) for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}
function pad(n) { return "p" + String(n).padStart(3, "0"); }
function pct(f) { return (f * 100).toFixed(3) + "%"; }
function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
