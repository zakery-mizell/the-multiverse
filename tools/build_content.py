#!/usr/bin/env python3
"""build_content.py — bake paper body text into the shipped page HTML.

Reads library/<slug>/sections/*.json and splices generated STATIC HTML into
the page files between marker comments. Body prose ships as static HTML in
the page files themselves (never via JS data files) — mandated by VAL-TOOL-001.

Marker scheme (inside each page):

    <!-- gen:toc <alias> -->   ... generated section TOC ...   <!-- /gen:toc <alias> -->
    <!-- gen:paper <alias> --> ... generated sections ...      <!-- /gen:paper <alias> -->

Within the paper region every generated unit (one heading or one paragraph) is
individually fenced:

    <!-- gen:unit dh-1-3 -->
    <p class="para" id="dh-1-3">...</p>
    <!-- /gen:unit dh-1-3 -->

Stable ids are <alias>-<sectionIdx>-<paraIdx> (json section index, json
paragraph index; paragraph 0 is the spoken heading line and becomes the <h2>).

IDEMPOTENT RE-RUNS PRESERVE HAND-AUTHORED INSERTIONS: anything a page task
places between two unit fences (e.g. a <figure class="viz"> immediately after
the paragraph it explains) is captured, keyed to the id of the unit it follows,
and re-inserted after that unit when the region is regenerated. Orphaned
insertions (unit id no longer exists) are appended at the end of the paper
region with a warning rather than dropped.

Usage:
    python3 tools/build_content.py           # regenerate all papers
    python3 tools/build_content.py dh mv     # subset by alias
Paths resolve relative to this file; run it from any cwd.
"""

from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
SITE = TOOLS.parent
LIBRARY = SITE.parent / "library"

PAPERS = {
    "dh": {
        "slug": "1999-David-Deutsch-Information-FLow-9906007v2",
        "page": "information-flow.html",
    },
    "mv": {
        "slug": "2001-Deutsch-Multiverse-0104033v1",
        "page": "structure-of-multiverse.html",
    },
    "rs": {
        "slug": "2020-Sam-Kuypers-Everettian-Relative-States-2008-02328v3",
        "page": "relative-states.html",
    },
}

HEADING_RE = re.compile(
    r"^\s*(Section\s+[A-Za-z-]+)\.\s*(.+?)\.?\s*$", re.DOTALL
)


def load_sections(slug: str):
    secdir = LIBRARY / slug / "sections"
    files = sorted(secdir.glob("*.json"), key=lambda p: p.name)
    if not files:
        raise SystemExit(f"error: no section json under {secdir}")
    return [json.loads(p.read_text(encoding="utf-8")) for p in files]


def esc(text: str) -> str:
    return html.escape(text, quote=False)


def unit(uid: str, body: str) -> str:
    return f"<!-- gen:unit {uid} -->\n{body}\n<!-- /gen:unit {uid} -->"


def render_title_section(alias: str, sec: dict) -> str:
    """Section 0: title + byline paragraph, then abstract paragraphs."""
    idx = sec["index"]
    parts = [f'<section class="paper-section" id="{alias}-s{idx}" data-sec="{idx}">']
    paras = sec["paragraphs"]
    head = paras[0]["text"].strip()
    m = re.match(r"(.+?\.)\s+(By\s.+)$", head, re.DOTALL)
    if m:
        title, byline = m.group(1).strip(), m.group(2).strip()
    else:
        title, byline = head, ""
    hbody = ['<header class="paper-head">']
    hbody.append(f'<h1 id="{alias}-{idx}-0">{esc(title.rstrip("."))}</h1>')
    if byline:
        hbody.append(f'<p class="byline">{esc(byline)}</p>')
    hbody.append("</header>")
    parts.append(unit(f"{alias}-{idx}-0", "\n".join(hbody)))
    if len(paras) > 1:
        parts.append(unit(f"{alias}-{idx}-abs", '<h2 class="abstract-head">Abstract</h2>'))
    for p_i, para in enumerate(paras[1:], start=1):
        uid = f"{alias}-{idx}-{p_i}"
        parts.append(unit(uid, f'<p class="para" id="{uid}">{esc(para["text"].strip())}</p>'))
    parts.append("</section>")
    return "\n".join(parts)


def render_body_section(alias: str, sec: dict) -> str:
    idx = sec["index"]
    parts = [f'<section class="paper-section" id="{alias}-s{idx}" data-sec="{idx}">']
    paras = sec["paragraphs"]
    head = paras[0]["text"].strip()
    m = HEADING_RE.match(head)
    hid = f"{alias}-{idx}-0"
    if m:
        eyebrow, title = m.group(1), m.group(2)
        h2 = (
            f'<h2 id="{hid}"><span class="sec-eyebrow">{esc(eyebrow)}</span>'
            f'<span class="sec-title">{esc(title)}</span></h2>'
        )
    else:
        h2 = f'<h2 id="{hid}"><span class="sec-title">{esc(head.rstrip("."))}</span></h2>'
    parts.append(unit(hid, h2))
    for p_i, para in enumerate(paras[1:], start=1):
        uid = f"{alias}-{idx}-{p_i}"
        parts.append(unit(uid, f'<p class="para" id="{uid}">{esc(para["text"].strip())}</p>'))
    parts.append("</section>")
    return "\n".join(parts)


def render_paper(alias: str, sections) -> str:
    out = []
    for sec in sections:
        if sec["index"] == 0:
            out.append(render_title_section(alias, sec))
        else:
            out.append(render_body_section(alias, sec))
    return "\n\n".join(out)


def render_toc(alias: str, sections) -> str:
    items = []
    for sec in sections:
        label = esc(sec["title"])
        items.append(f'<li><a href="#{alias}-s{sec["index"]}">{label}</a></li>')
    return "<ol>\n" + "\n".join(items) + "\n</ol>"


UNIT_RE = re.compile(
    r"<!-- gen:unit (?P<id>[\w-]+) -->.*?<!-- /gen:unit (?P=id) -->", re.DOTALL
)
WRAPPER_RE = re.compile(r"</?section\b[^>]*>|</?header\b[^>]*>", re.IGNORECASE)


def harvest_insertions(old_region: str):
    """Return {unit_id_or_'__start__': [html chunks]} of hand-authored content
    found between generated unit fences in the previous region content."""
    insertions: dict[str, list[str]] = {}
    pos = 0
    prev_id = "__start__"
    for m in UNIT_RE.finditer(old_region):
        between = old_region[pos : m.start()]
        chunk = WRAPPER_RE.sub("", between).strip()
        if chunk:
            insertions.setdefault(prev_id, []).append(chunk)
        prev_id = m.group("id")
        pos = m.end()
    tail = WRAPPER_RE.sub("", old_region[pos:]).strip()
    if tail:
        insertions.setdefault(prev_id, []).append(tail)
    return insertions


def splice_insertions(new_region: str, insertions) -> str:
    if not insertions:
        return new_region
    used = set()
    out = new_region
    if "__start__" in insertions:
        out = "\n".join(insertions["__start__"]) + "\n" + out
        used.add("__start__")

    # Re-insert each chunk right after the closing fence of its anchor unit,
    # inside the same <section>.
    def repl_full(m):
        uid = m.group("id")
        block = m.group(0)
        if uid in insertions:
            used.add(uid)
            return block + "\n" + "\n".join(insertions[uid])
        return block

    out = UNIT_RE.sub(repl_full, out)
    orphans = [k for k in insertions if k not in used]
    for k in orphans:
        print(f"  warning: insertion anchored to missing unit '{k}' — appended at end")
        out += "\n<!-- orphaned insertions (anchor unit removed) -->\n" + "\n".join(
            insertions[k]
        )
    return out


def replace_region(page_html: str, kind: str, alias: str, new_content: str) -> str:
    open_m = f"<!-- gen:{kind} {alias} -->"
    close_m = f"<!-- /gen:{kind} {alias} -->"
    start = page_html.find(open_m)
    end = page_html.find(close_m)
    if start < 0 or end < 0:
        raise SystemExit(
            f"error: page is missing markers {open_m} ... {close_m}"
        )
    inner_start = start + len(open_m)
    old = page_html[inner_start:end]
    if kind == "paper":
        new_content = splice_insertions(new_content, harvest_insertions(old))
    return page_html[:inner_start] + "\n" + new_content + "\n" + page_html[end:]


def build(alias: str) -> None:
    cfg = PAPERS[alias]
    sections = load_sections(cfg["slug"])
    page_path = SITE / cfg["page"]
    if not page_path.exists():
        raise SystemExit(f"error: page shell {page_path} not found")
    page = page_path.read_text(encoding="utf-8")
    page = replace_region(page, "toc", alias, render_toc(alias, sections))
    page = replace_region(page, "paper", alias, render_paper(alias, sections))
    page_path.write_text(page, encoding="utf-8")
    npara = sum(len(s["paragraphs"]) for s in sections)
    print(f"{alias}: baked {len(sections)} sections / {npara} paragraphs into {cfg['page']}")


def main(argv):
    aliases = argv or list(PAPERS)
    for a in aliases:
        if a not in PAPERS:
            raise SystemExit(f"unknown paper alias '{a}' (choose from {', '.join(PAPERS)})")
    for a in aliases:
        build(a)


if __name__ == "__main__":
    main(sys.argv[1:])
