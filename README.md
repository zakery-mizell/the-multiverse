# The Multiverse Papers

A static, offline-capable explanatory website for the Everett/Deutsch multiverse papers,
with full plain-language text, live interactive visualizations, and a side-by-side
"Compare with original" view of the source manuscripts.

Papers covered:

- **Information Flow in Entangled Quantum Systems** — Deutsch & Hayden, 1999
- **The Structure of the Multiverse** — Deutsch, 2001
- **The Everettian Relative States Formulation** — Kuypers & Deutsch, 2020
- **Foundations** — supplemental (The ABC of Deutsch–Hayden Descriptors, Hayden 2012)

## Hosting on GitHub Pages

This repository **is** the site — every file at the root is served as-is. No build step,
no server-side code, no dependencies to install.

1. Push this folder to a new GitHub repository.
2. Repo **Settings → Pages → Build and deployment → Source: Deploy from a branch**,
   branch `main`, folder `/ (root)`.
3. The site goes live at `https://<username>.github.io/<repo-name>/`.

The `.nojekyll` file tells GitHub Pages to serve the files directly (skipping Jekyll).

> **Why a web server is needed at all:** the pages use native ES modules
> (`<script type="module">`), which browsers refuse to load over `file://` for security
> reasons. GitHub Pages (or any static host) serves over `https://`, which satisfies this.
> There is no backend — it's purely static files.

## Running locally

Double-click **`Open Locally.command`** (macOS) — it starts a tiny local web server and
opens your browser. Leave the Terminal window open while reading; close it to stop.

Or from a terminal, in this folder:

```sh
python3 -m http.server 8000
# then open http://localhost:8000/
```

## What's in here

| Path | What it is |
|------|------------|
| `index.html`, `*.html` | The overview page and one page per paper |
| `css/`, `js/` | Styles and the site runtime (nav, TOC, math, visualizations, PDF-compare) |
| `vendor/` | Vendored, offline copies of three.js and KaTeX (no CDNs) |
| `originals/` | Rendered page images + `pdfmap.json` powering the side-by-side original view |
| `papers/` | The original source PDFs, for download/reference |
| `tools/build_pdfmap.py` | Dev script that generated `originals/` from the source library (not needed to host) |

Everything is self-contained and works fully offline.
