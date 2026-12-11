#!/usr/bin/env python3
"""Free local competitor/page profiler (Apify alternative) built on Scrapling's HTTP Fetcher + parser.

Compliance by design: obeys robots.txt (skips disallowed URLs), identifies itself honestly,
rate-limits (>=1.5 s between requests to one host), plain HTTP fetch only (no stealth mode, no proxies,
no login, no CAPTCHA solving). Output is JSON facts with source URLs, never opinions.

  research.py profile URL [URL ...] [--out file.json]
  research.py parse-file page.html --url https://x   (offline parsing)
"""
import argparse, json, re, sys, time, urllib.parse, urllib.robotparser
from datetime import date

UA = "AgencyMachineResearchBot/1.0 (+local research tool; respects robots.txt)"
_last = {}
_robots = {}


def allowed(url):
    p = urllib.parse.urlsplit(url)
    base = f"{p.scheme}://{p.netloc}"
    if base not in _robots:
        rp = urllib.robotparser.RobotFileParser()
        try:
            from scrapling.fetchers import Fetcher
            r = Fetcher.get(base + "/robots.txt", timeout=10, stealthy_headers=False, headers={"User-Agent": UA})
            if r.status == 200:
                rp.parse(r.body.decode("utf-8", "ignore").splitlines())
            elif r.status in (401, 403):
                rp.disallow_all = True      # treat as closed
            else:
                rp.allow_all = True
        except Exception:
            rp.disallow_all = True          # cannot read robots -> be conservative
        _robots[base] = rp
    return _robots[base].can_fetch(UA, url)


def fetch(url):
    from scrapling.fetchers import Fetcher
    host = urllib.parse.urlsplit(url).netloc
    wait = 1.5 - (time.time() - _last.get(host, 0))
    if wait > 0:
        time.sleep(wait)
    _last[host] = time.time()
    return Fetcher.get(url, timeout=20, stealthy_headers=False, headers={"User-Agent": UA}, follow_redirects=True)


def parse(html, url):
    from scrapling.parser import Selector
    pg = Selector(html)
    text = " ".join(pg.get_all_text(ignore_tags=("script", "style", "noscript")).split()) if hasattr(pg, "get_all_text") else ""
    h = lambda sel: [t.strip() for t in pg.css(sel + "::text").getall() if t.strip()]
    links = pg.css("a::attr(href)").getall()
    social = sorted({l for l in links if re.search(r"(facebook|instagram|tiktok|youtube|x|twitter|linkedin)\.com", l or "")})
    prices = sorted({m.rstrip(",.") for m in re.findall(r"(?:[$€£₹]\s?\d[\d,.]*|\d[\d,.]*\s?(?:USD|EUR|GBP|INR))", text)})[:25]
    iframes = pg.css("iframe::attr(src)").getall()
    has_video = bool(pg.css("video")) or any(re.search(r"youtube|vimeo|tiktok", s or "") for s in iframes)
    years = [int(y) for y in re.findall(r"(?:©|&copy;|copyright)\D{0,12}(20\d\d)", html, re.I)]
    jsonld = []
    for s in pg.css('script[type="application/ld+json"]::text').getall():
        try:
            jsonld.append(json.loads(s))
        except Exception:
            pass
    ctas = [t for t in h("a") + h("button") if re.search(r"book|reserve|order|buy|get|start|call|contact|quote|menu|sign", t, re.I)][:15]
    return {
        "url": url, "fetched": date.today().isoformat(),
        "title": (h("title") or [""])[0], "meta_description": (pg.css('meta[name="description"]::attr(content)').get() or ""),
        "h1": h("h1"), "h2": h("h2")[:15], "ctas": ctas, "prices_seen": prices, "social_links": social,
        "emails_public": sorted(set(re.findall(r"[\w.+-]+@[\w-]+\.[\w.-]+", html)))[:5],
        "phones_public": sorted(set(re.findall(r"\+?\d[\d\s().-]{8,16}\d", text)))[:5],
        "has_video": has_video, "has_viewport_meta": bool(pg.css('meta[name="viewport"]')),
        "https": url.startswith("https://"), "copyright_years": sorted(set(years)),
        "structured_data_types": sorted({str(j.get("@type")) for j in jsonld if isinstance(j, dict)}),
        "word_count": len(text.split()),
    }


def profile(url):
    if not allowed(url):
        return {"url": url, "skipped": "disallowed or unreadable robots.txt; not fetched"}
    try:
        r = fetch(url)
    except Exception as e:
        return {"url": url, "error": f"{type(e).__name__}: {e}"[:200]}
    if r.status >= 400:
        return {"url": url, "error": f"HTTP {r.status}"}
    return parse(r.body.decode(r.encoding or "utf-8", "ignore"), url)


def main(argv=None):
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("profile"); s.add_argument("urls", nargs="+"); s.add_argument("--out")
    s = sp.add_parser("parse-file"); s.add_argument("file"); s.add_argument("--url", default="file://local")
    a = ap.parse_args(argv)
    res = [profile(u) for u in a.urls] if a.cmd == "profile" else [parse(open(a.file, encoding="utf-8").read(), a.url)]
    out = json.dumps(res, indent=1, ensure_ascii=False)
    if getattr(a, "out", None):
        open(a.out, "w").write(out)
    print(out)


if __name__ == "__main__":
    main()
