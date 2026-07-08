#!/usr/bin/env python3
"""check_coverage.py — the full-text oracle (VAL-TOOL-001).

Verifies that the COMPLETE text of each paper, as recorded in
library/<slug>/sections/*.txt, is present as READER-VISIBLE static HTML in the
shipped page files.

Algorithm (stated, paraphrase-resistant):
  1. Parse the shipped page HTML (stdlib HTMLParser). Extract reader-visible
     text only, excluding:
       - <script>, <style>, <template>, <noscript>, <head> subtrees;
       - any element with a `hidden` attribute;
       - any element with aria-hidden="true";
       - any element whose inline style contains display:none or
         visibility:hidden;
       - any element carrying a class that the site's own stylesheet
         (css/site.css) defines as hiding content (a rule whose declarations
         include display:none or visibility:hidden and whose selector is a
         simple class selector). Resolved from the stylesheet at run time.
  2. Normalize both sides identically: Unicode NFKC, lower-case, smart
     quotes/dashes folded, spelled-out number words mapped to digits
     ("three" -> "3"), all remaining punctuation removed, whitespace collapsed.
  3. Split each section's reference .txt into sentences. For every reference
     sentence compute n-gram RECALL against the page's token stream:
     a sentence of k tokens counts as covered iff the fraction of its
     n-grams (n = min(8, k)) that occur verbatim in the page text is >= 0.8
     (for sentences of <= 8 tokens this requires the whole sentence verbatim).
     Paraphrase shares almost no 8-grams with the original, so paraphrased or
     compressed text FAILS; benign reflow (splitting a paragraph around a
     figure) passes because sentences are kept intact.
  4. Report per-section: percentage of covered sentences, PASS/FAIL against
     the 95% threshold, and the specific missing sentences.

The 95% headroom exists only for normalization/reflow noise, never for
content omission.

Usage:
    python3 tools/check_coverage.py                # all three papers
    python3 tools/check_coverage.py dh rs          # subset (alias or slug)
    python3 tools/check_coverage.py --selftest     # run fixture self-test

All paths resolve relative to this file; run it from any cwd.
Exit status: 0 if every checked section passes, 1 otherwise.
"""

from __future__ import annotations

import re
import sys
import unicodedata
from html.parser import HTMLParser
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
SITE = TOOLS.parent
LIBRARY = SITE.parent / "library"
CSS_FILE = SITE / "css" / "site.css"
FIXTURES = TOOLS / "fixtures"

THRESHOLD = 95.0          # per-section pass threshold (percent of sentences)
NGRAM = 8                 # n-gram order for long sentences
SENT_RECALL = 0.8         # fraction of a sentence's n-grams that must appear
MIN_TOKENS = 3            # ignore reference "sentences" shorter than this

PAPERS = {
    "dh": ("1999-David-Deutsch-Information-FLow-9906007v2", "information-flow.html"),
    "mv": ("2001-Deutsch-Multiverse-0104033v1", "structure-of-multiverse.html"),
    "rs": ("2020-Sam-Kuypers-Everettian-Relative-States-2008-02328v3", "relative-states.html"),
}

# ---------------------------------------------------------------------------
# CSS hide-class resolution
# ---------------------------------------------------------------------------

HIDE_DECL_RE = re.compile(r"display\s*:\s*none|visibility\s*:\s*hidden", re.I)
RULE_RE = re.compile(r"([^{}]+)\{([^{}]*)\}", re.S)
CLASS_SEL_RE = re.compile(r"^\.([A-Za-z_][\w-]*)$")


def css_hide_classes(css_path: Path) -> set[str]:
    """Class names the site stylesheet uses to hide content from readers."""
    classes: set[str] = set()
    if not css_path.exists():
        return classes
    css = re.sub(r"/\*.*?\*/", " ", css_path.read_text(encoding="utf-8"), flags=re.S)
    for sel_group, body in RULE_RE.findall(css):
        if not HIDE_DECL_RE.search(body):
            continue
        for sel in sel_group.split(","):
            m = CLASS_SEL_RE.match(sel.strip())
            if m:
                classes.add(m.group(1))
    return classes


# ---------------------------------------------------------------------------
# Visible-text extraction
# ---------------------------------------------------------------------------

SKIP_TAGS = {"script", "style", "template", "noscript", "head", "title"}
VOID_TAGS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "param", "source", "track", "wbr",
}
INLINE_HIDE_RE = re.compile(r"display\s*:\s*none|visibility\s*:\s*hidden", re.I)


class VisibleTextParser(HTMLParser):
    def __init__(self, hide_classes: set[str]):
        super().__init__(convert_charrefs=True)
        self.hide_classes = hide_classes
        self.chunks: list[str] = []
        self.stack: list[tuple[str, bool]] = []  # (tag, subtree_hidden)
        self.hidden_depth = 0

    def _is_hidden(self, tag: str, attrs) -> bool:
        if tag in SKIP_TAGS:
            return True
        a = dict(attrs)
        if "hidden" in a:
            return True
        if (a.get("aria-hidden") or "").strip().lower() == "true":
            return True
        style = a.get("style") or ""
        if INLINE_HIDE_RE.search(style):
            return True
        cls = (a.get("class") or "").split()
        if any(c in self.hide_classes for c in cls):
            return True
        return False

    def handle_starttag(self, tag, attrs):
        if tag in VOID_TAGS:
            return
        hidden = self._is_hidden(tag, attrs)
        self.stack.append((tag, hidden))
        if hidden:
            self.hidden_depth += 1

    def handle_endtag(self, tag):
        # pop until matching tag (tolerates minor malformation)
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                for _, h in self.stack[i:]:
                    if h:
                        self.hidden_depth -= 1
                del self.stack[i:]
                break

    def handle_startendtag(self, tag, attrs):
        pass  # void/self-closing: contributes no text

    def handle_data(self, data):
        if self.hidden_depth == 0 and data.strip():
            self.chunks.append(data)


def visible_text(html_path: Path, hide_classes: set[str]) -> str:
    parser = VisibleTextParser(hide_classes)
    parser.feed(html_path.read_text(encoding="utf-8"))
    return " ".join(parser.chunks)


# ---------------------------------------------------------------------------
# Normalization
# ---------------------------------------------------------------------------

NUMBER_WORDS = {
    "zero": "0", "one": "1", "two": "2", "three": "3", "four": "4",
    "five": "5", "six": "6", "seven": "7", "eight": "8", "nine": "9",
    "ten": "10", "eleven": "11", "twelve": "12", "thirteen": "13",
    "fourteen": "14", "fifteen": "15", "sixteen": "16", "seventeen": "17",
    "eighteen": "18", "nineteen": "19", "twenty": "20", "thirty": "30",
    "forty": "40", "fifty": "50", "sixty": "60", "seventy": "70",
    "eighty": "80", "ninety": "90", "hundred": "100", "thousand": "1000",
}

TRANSLATE = {
    "‘": "'", "’": "'", "“": '"', "”": '"',
    "–": "-", "—": "-", "−": "-", " ": " ",
    "…": "...",
}


def normalize_tokens(text: str) -> list[str]:
    text = unicodedata.normalize("NFKC", text)
    for k, v in TRANSLATE.items():
        text = text.replace(k, v)
    text = text.lower()
    text = re.sub(r"[^a-z0-9]+", " ", text)
    toks = text.split()
    return [NUMBER_WORDS.get(t, t) for t in toks]


SENT_SPLIT_RE = re.compile(r"(?<=[.!?])\s+")


def reference_sentences(txt: str) -> list[str]:
    sents = []
    for raw in SENT_SPLIT_RE.split(txt):
        raw = raw.strip()
        if raw and len(normalize_tokens(raw)) >= MIN_TOKENS:
            sents.append(raw)
    return sents


# ---------------------------------------------------------------------------
# Recall computation
# ---------------------------------------------------------------------------

class PageIndex:
    """n-gram lookup over the normalized visible page text."""

    def __init__(self, tokens: list[str]):
        self.tokens = tokens
        self._grams: dict[int, set[tuple[str, ...]]] = {}

    def grams(self, n: int) -> set[tuple[str, ...]]:
        if n not in self._grams:
            t = self.tokens
            self._grams[n] = {tuple(t[i : i + n]) for i in range(len(t) - n + 1)}
        return self._grams[n]

    def sentence_covered(self, sent_tokens: list[str]) -> bool:
        k = len(sent_tokens)
        if k == 0:
            return True
        n = min(NGRAM, k)
        grams = self.grams(n)
        total = k - n + 1
        hits = sum(
            1 for i in range(total) if tuple(sent_tokens[i : i + n]) in grams
        )
        needed = total if k <= NGRAM else SENT_RECALL * total
        return hits >= needed


def check_section(name: str, ref_txt: str, page: PageIndex):
    sents = reference_sentences(ref_txt)
    missing = [s for s in sents if not page.sentence_covered(normalize_tokens(s))]
    total = len(sents)
    pct = 100.0 if total == 0 else 100.0 * (total - len(missing)) / total
    return {"name": name, "total": total, "missing": missing, "pct": pct,
            "ok": pct >= THRESHOLD}


def report_sections(results, verbose_missing=True) -> bool:
    all_ok = True
    for r in results:
        mark = "PASS" if r["ok"] else "FAIL"
        print(f"  [{mark}] {r['pct']:6.2f}%  ({r['total'] - len(r['missing'])}/{r['total']} sentences)  {r['name']}")
        if r["missing"] and verbose_missing:
            for s in r["missing"]:
                snippet = " ".join(s.split())
                print(f"         missing: {snippet}")
        all_ok = all_ok and r["ok"]
    return all_ok


# ---------------------------------------------------------------------------
# Paper check
# ---------------------------------------------------------------------------

def check_paper(alias: str, hide_classes: set[str]) -> bool:
    slug, page_name = PAPERS[alias]
    page_path = SITE / page_name
    secdir = LIBRARY / slug / "sections"
    if not page_path.exists():
        print(f"{alias}: ERROR — page {page_path} not found")
        return False
    txt_files = sorted(secdir.glob("*.txt"), key=lambda p: p.name)
    if not txt_files:
        print(f"{alias}: ERROR — no reference sections under {secdir}")
        return False
    page = PageIndex(normalize_tokens(visible_text(page_path, hide_classes)))
    print(f"\n== {alias} — {page_name}  vs  {slug}/sections/*.txt ==")
    results = [
        check_section(t.stem, t.read_text(encoding="utf-8"), page) for t in txt_files
    ]
    ok = report_sections(results)
    print(f"  => {'ALL SECTIONS PASS' if ok else 'COVERAGE FAILURE'} (threshold {THRESHOLD:.0f}%)")
    return ok


# ---------------------------------------------------------------------------
# Self-test against fixtures
# ---------------------------------------------------------------------------

def selftest() -> bool:
    hide_classes = css_hide_classes(CSS_FILE)
    print(f"hide-classes resolved from {CSS_FILE.relative_to(SITE)}: "
          f"{sorted(hide_classes) or '(none)'}")
    if "visually-hidden" not in hide_classes:
        print("SELFTEST FAIL: expected 'visually-hidden' to be resolved from css/site.css")
        return False
    ref = (FIXTURES / "reference.txt").read_text(encoding="utf-8")
    cases = [
        ("verbatim.html", True,  "verbatim visible text must PASS"),
        ("truncated.html", False, "truncated section must FAIL"),
        ("paraphrased.html", False, "paraphrased section must FAIL"),
        ("hidden.html", False,
         "text concealed via aria-hidden + CSS hide-class must FAIL"),
    ]
    all_ok = True
    for fname, expect_pass, why in cases:
        page = PageIndex(normalize_tokens(visible_text(FIXTURES / fname, hide_classes)))
        r = check_section(fname, ref, page)
        got_pass = r["ok"]
        verdict_ok = got_pass == expect_pass
        all_ok = all_ok and verdict_ok
        print(f"  [{'ok' if verdict_ok else 'SELFTEST FAIL'}] {fname}: "
              f"coverage {r['pct']:.1f}% -> {'PASS' if got_pass else 'FAIL'} "
              f"(expected {'PASS' if expect_pass else 'FAIL'}) — {why}")
        if r["missing"] and not expect_pass:
            print(f"         e.g. missing: {r['missing'][0][:90]}")
    print(f"selftest: {'OK — checker behaves as specified' if all_ok else 'FAILED'}")
    return all_ok


# ---------------------------------------------------------------------------

def main(argv):
    if "--selftest" in argv:
        return 0 if selftest() else 1
    aliases = argv or list(PAPERS)
    resolved = []
    for a in aliases:
        if a in PAPERS:
            resolved.append(a)
        else:
            by_slug = [k for k, (slug, _) in PAPERS.items() if slug == a]
            if not by_slug:
                print(f"unknown paper '{a}' (aliases: {', '.join(PAPERS)})")
                return 2
            resolved.append(by_slug[0])
    hide_classes = css_hide_classes(CSS_FILE)
    print(f"hide-classes from css/site.css: {sorted(hide_classes) or '(none)'}")
    ok = True
    for a in resolved:
        ok = check_paper(a, hide_classes) and ok
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
