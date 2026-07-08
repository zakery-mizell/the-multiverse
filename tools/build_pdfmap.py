#!/usr/bin/env python3
"""Build the side-by-side "compare with original" data for the v2 site.

For each paper we emit, under multiverse-site-v2/originals/<paper>/:
  - pNNN.png            copies of the rendered PDF page images
  - pdfmap.json         { paper, title, pages, pageW, pageH, imgW, imgH,
                          units: { "<paper>-<sec>-<para>": {page, rects} } }

`rects` is a list of [page, x0, y0, x1, y1] in PDF points (top-left origin,
matching image pixel space after scaling by imgW/pageW). Each translated
paragraph's rects are the union of its sentence rects, i.e. every original-PDF
line the paragraph was translated from. The site scales these to the rendered
image by percentage, so they are resolution-independent.

The unit id scheme mirrors the HTML: the section JSON `index` is the section
number and the paragraph's position in `paragraphs[]` is the paragraph number,
so paragraphs[1] of section 0 -> "<paper>-0-1", exactly the id the page markup
puts on that <p>/<h*>.

Run from anywhere:  python3 tools/build_pdfmap.py
"""
import json
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent          # multiverse-site-v2/tools
SITE = HERE.parent                              # multiverse-site-v2
REPO = SITE.parent                              # PaperTranslator
LIB = REPO / "library"

# Site paper code -> library folder slug. bp/fd have no single source paper.
PAPERS = {
    "dh": "1999-David-Deutsch-Information-FLow-9906007v2",
    "mv": "2001-Deutsch-Multiverse-0104033v1",
    "rs": "2020-Sam-Kuypers-Everettian-Relative-States-2008-02328v3",
}


def build_paper(code: str, slug: str) -> dict:
    src = LIB / slug
    meta = json.loads((src / "meta.json").read_text())
    page_w, page_h = meta["page_dims"][0]

    # Copy page images.
    out = SITE / "originals" / code
    out.mkdir(parents=True, exist_ok=True)
    pages_src = src / "pages"
    page_pngs = sorted(pages_src.glob("p*.png"))
    for p in page_pngs:
        shutil.copy2(p, out / p.name)

    # Image pixel size (all pages share dims here); read one to be safe.
    try:
        from PIL import Image
        img_w, img_h = Image.open(page_pngs[0]).size
    except Exception:
        # Fall back to the known 2.0834x render if PIL is unavailable.
        img_w, img_h = round(page_w * 1240 / 595), round(page_h * 1755 / 842)

    units: dict[str, dict] = {}
    for sec_file in sorted((src / "sections").glob("*.json")):
        sec = json.loads(sec_file.read_text())
        sec_idx = sec["index"]
        for para_pos, para in enumerate(sec.get("paragraphs", [])):
            # Every sentence in a paragraph carries the same paragraph-level
            # source rects, so we union and de-duplicate to get each distinct
            # original-PDF line the paragraph was translated from.
            rects: list[list] = []
            seen: set[tuple] = set()
            for sent in para.get("sentences", []):
                for r in sent.get("rects", []):
                    b = r.get("bbox")
                    if b and len(b) == 4:
                        rect = [r["page"], round(b[0], 1), round(b[1], 1),
                                round(b[2], 1), round(b[3], 1)]
                        key = tuple(rect)
                        if key not in seen:
                            seen.add(key)
                            rects.append(rect)
            # Fall back to the paragraph's own source quote box.
            if not rects and para.get("src", {}).get("bbox"):
                s = para["src"]
                b = s["bbox"]
                rects.append([s["page"], round(b[0], 1), round(b[1], 1),
                              round(b[2], 1), round(b[3], 1)])
            if not rects:
                continue
            page = min(r[0] for r in rects)
            units[f"{code}-{sec_idx}-{para_pos}"] = {"page": page, "rects": rects}

    data = {
        "paper": code,
        "title": meta.get("title", ""),
        "pages": meta.get("num_pages", len(page_pngs)),
        "pageW": page_w,
        "pageH": page_h,
        "imgW": img_w,
        "imgH": img_h,
        "units": units,
    }
    (out / "pdfmap.json").write_text(json.dumps(data, separators=(",", ":")))
    print(f"[{code}] {len(page_pngs)} pages copied, {len(units)} mapped units "
          f"-> {out.relative_to(REPO)}")
    return data


def main() -> None:
    for code, slug in PAPERS.items():
        if (LIB / slug).exists():
            build_paper(code, slug)
        else:
            print(f"[{code}] SKIP: {slug} not found")


if __name__ == "__main__":
    main()
