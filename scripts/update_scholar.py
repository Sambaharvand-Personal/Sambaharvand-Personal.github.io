"""Refresh assets/data/publications.json from a Google Scholar profile.

Usage:
    python scripts/update_scholar.py               # fetch live profile
    python scripts/update_scholar.py page.html     # parse a saved page (testing)

Uses only the Python standard library. If Google Scholar blocks the request
(captcha) or returns nothing usable, the existing JSON file is left untouched
and the script exits with code 2 so the scheduled job reports it.
"""

from __future__ import annotations

import html
import json
import re
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

USER_ID = "NT0_A28AAAAJ"
BASE = "https://scholar.google.com"
PAGE_SIZE = 100
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "data" / "publications.json"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/131.0 Safari/537.36"
    ),
    "Accept-Language": "en-US,en;q=0.9",
}

ROW_RE = re.compile(r'<tr class="gsc_a_tr">(.*?)</tr>', re.S)
TITLE_RE = re.compile(r'<a href="([^"]*)" class="gsc_a_at">(.*?)</a>', re.S)
GRAY_RE = re.compile(r'<div class="gs_gray">(.*?)</div>', re.S)
CITES_RE = re.compile(r'class="gsc_a_ac gs_ibl">(.*?)</a>', re.S)
YEAR_RE = re.compile(r'class="gsc_a_h gsc_a_hc gs_ibl">(\d{4})?</span>', re.S)
TAG_RE = re.compile(r"<[^>]+>")
STAT_RE = re.compile(r'<td class="gsc_rsb_std">(\d*)</td>')


def clean(fragment: str) -> str:
    text = html.unescape(TAG_RE.sub("", fragment))
    return re.sub(r"\s+", " ", text).strip()


def fetch(start: int) -> str:
    url = (
        f"{BASE}/citations?user={USER_ID}&hl=en&cstart={start}"
        f"&pagesize={PAGE_SIZE}&sortby=pubdate"
    )
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read().decode("utf-8", errors="replace")


def parse(page: str) -> list[dict]:
    papers = []
    for row in ROW_RE.findall(page):
        title_m = TITLE_RE.search(row)
        if not title_m:
            continue
        grays = GRAY_RE.findall(row)
        authors = clean(grays[0]) if grays else ""
        venue = clean(re.sub(r'<span class="gs_oph">.*?</span>', "", grays[1], flags=re.S)) if len(grays) > 1 else ""
        cites_m = CITES_RE.search(row)
        cites = clean(cites_m.group(1)) if cites_m else ""
        year_m = YEAR_RE.search(row)
        papers.append(
            {
                "title": clean(title_m.group(2)),
                "authors": authors,
                "venue": venue,
                "year": int(year_m.group(1)) if year_m and year_m.group(1) else None,
                "citations": int(cites) if cites.isdigit() else 0,
                "url": BASE + html.unescape(title_m.group(1)),
            }
        )
    return papers


def parse_stats(page: str) -> dict:
    # Scholar's stats table: [citations all, since, h-index all, since, i10 all, since]
    vals = STAT_RE.findall(page)
    def num(i: int) -> int:
        return int(vals[i]) if len(vals) > i and vals[i].isdigit() else 0
    return {"citations": num(0), "h_index": num(2), "i10_index": num(4)}


def blocked(page: str) -> bool:
    return "gsc_a_tr" not in page and ("captcha" in page.lower() or "unusual traffic" in page.lower())


def main() -> int:
    if len(sys.argv) > 1:
        pages = [Path(sys.argv[1]).read_text(encoding="utf-8")]
    else:
        pages, start = [], 0
        while True:
            try:
                page = fetch(start)
            except OSError as exc:  # HTTPError (403/429), timeouts, DNS failures
                print(f"Could not reach Google Scholar ({exc}). Keeping existing data.")
                return 2
            if blocked(page):
                print("Google Scholar blocked the request (captcha). Keeping existing data.")
                return 2
            pages.append(page)
            rows = len(ROW_RE.findall(page))
            if rows < PAGE_SIZE or start > 1000:
                break
            start += PAGE_SIZE
            time.sleep(3)

    papers = [p for page in pages for p in parse(page)]
    if not papers:
        print("No publications parsed. Keeping existing data.")
        return 2

    # Newest first; undated items last.
    papers.sort(key=lambda p: (p["year"] or 0), reverse=True)

    stats = parse_stats(pages[0])

    old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    previous = old.get("publications", [])
    if previous and len(papers) < len(previous) * 0.8:
        print(f"Parsed only {len(papers)} papers vs {len(previous)} before. Keeping existing data.")
        return 2

    if papers == previous and stats == old.get("stats"):
        print(f"No changes ({len(papers)} publications).")
        return 0

    OUT.parent.mkdir(parents=True, exist_ok=True)
    data = {
        "source": f"{BASE}/citations?user={USER_ID}&hl=en",
        "updated": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "count": len(papers),
        "stats": stats,
        "publications": papers,
    }
    OUT.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {len(papers)} publications to {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
