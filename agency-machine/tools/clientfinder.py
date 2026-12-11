#!/usr/bin/env python3
"""client-finder: find overseas restaurants/businesses that likely need a website or video ads.
Free sources only: OpenStreetMap Overpass (public data, ODbL) + the business's own public website.
No Google/Yelp scraping, no paid APIs. Obeys robots.txt (via research.py). NEVER contacts anyone.

  clientfinder.py discover --city Lisbon --country PT [--cuisine pizza] [--limit 40] [--out leads.json]
  clientfinder.py discover --overpass-file saved.json            (offline / replay)
  clientfinder.py audit leads.json [--no-web] [--csv leads.csv] [--to-brain --client NAME]

Score (0-100, higher = better prospect for web/video services) is explainable: every point has a reason.
OSM attribution required if you publish derived data: (c) OpenStreetMap contributors, ODbL.
"""
import argparse, csv, json, os, re, subprocess, sys, urllib.parse, urllib.request
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
OVERPASS = "https://overpass-api.de/api/interpreter"
UA = "AgencyMachineClientFinder/1.0 (low-volume lead research)"


def query_for(city, country, cuisine, limit):
    cz = f'["cuisine"~"{cuisine}",i]' if cuisine else ""
    return (f'[out:json][timeout:60];area["name"="{city}"]["boundary"="administrative"]->.a;'
            f'(node["amenity"="restaurant"]{cz}(area.a);way["amenity"="restaurant"]{cz}(area.a););out center tags {int(limit) * 3};')


def overpass(q):
    req = urllib.request.Request(OVERPASS, data=urllib.parse.urlencode({"data": q}).encode(), headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=90) as r:
        return json.load(r)


def to_leads(data, limit):
    leads = []
    for e in data.get("elements", []):
        t = e.get("tags", {})
        if not t.get("name"):
            continue
        site = t.get("website") or t.get("contact:website") or t.get("url") or ""
        leads.append({
            "name": t["name"], "osm": f"{e.get('type')}/{e.get('id')}", "cuisine": t.get("cuisine", ""),
            "address": " ".join(filter(None, [t.get("addr:housenumber"), t.get("addr:street"), t.get("addr:city"), t.get("addr:country")])),
            "website": site, "phone": t.get("phone") or t.get("contact:phone") or "",
            "email": t.get("email") or t.get("contact:email") or "",
            "social": {k: t[k] for k in ("contact:instagram", "contact:facebook", "contact:tiktok") if k in t},
            "source": "OpenStreetMap contributors (ODbL)", "contacted": False})
    return leads[:limit]


def score(lead, site=None):
    """Return (score, reasons). site = research.py profile dict or None."""
    pts, why = 0, []
    if not lead["website"]:
        pts += 45; why.append("+45 no website listed (needs website)")
    elif site is None:
        why.append("website listed, not audited")
    elif "error" in site:
        pts += 40; why.append(f"+40 website unreachable ({site['error']})")
    elif "skipped" in site:
        why.append("website not audited (robots.txt disallows automated fetch; respected)")
    else:
        if not site.get("has_viewport_meta"):
            pts += 20; why.append("+20 not mobile-optimised (no viewport meta)")
        if not site.get("https"):
            pts += 8; why.append("+8 no HTTPS")
        if not site.get("has_video"):
            pts += 20; why.append("+20 no video on site (video-ad opportunity)")
        yrs = site.get("copyright_years") or []
        if yrs and max(yrs) <= date.today().year - 3:
            pts += 12; why.append(f"+12 stale site (last (c) {max(yrs)})")
        if not site.get("ctas"):
            pts += 8; why.append("+8 no booking/order call-to-action found")
        if not site.get("structured_data_types"):
            pts += 4; why.append("+4 no structured data (weak local SEO)")
    soc = lead.get("social") or {}
    if soc:
        pts += 10; why.append("+10 active on social (video ads have a channel)")
    if lead["email"] or lead["phone"]:
        pts += 5; why.append("+5 public business contact available")
    return min(pts, 100), why


def audit(leads, web=True):
    import research
    out = []
    for l in leads:
        site = research.profile(l["website"]) if (web and l["website"]) else None
        s, why = score(l, site)
        out.append({**l, "score": s, "reasons": why, "site_facts": site})
    return sorted(out, key=lambda x: -x["score"])


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    d = sp.add_parser("discover"); d.add_argument("--city"); d.add_argument("--country", default=""); d.add_argument("--cuisine", default="")
    d.add_argument("--limit", type=int, default=40); d.add_argument("--overpass-file"); d.add_argument("--out", default="leads.json")
    a_ = sp.add_parser("audit"); a_.add_argument("file"); a_.add_argument("--no-web", action="store_true"); a_.add_argument("--csv")
    a_.add_argument("--to-brain", action="store_true"); a_.add_argument("--client", default="client-finder"); a_.add_argument("--min-score", type=int, default=40)
    a_.add_argument("--json-out")
    a = ap.parse_args(argv)
    if a.cmd == "discover":
        if a.overpass_file:
            data = json.load(open(a.overpass_file))
        elif a.city:
            data = overpass(query_for(a.city, a.country, a.cuisine, a.limit))
        else:
            sys.exit("need --city or --overpass-file")
        leads = to_leads(data, a.limit)
        json.dump(leads, open(a.out, "w"), indent=1, ensure_ascii=False)
        print(f"{len(leads)} leads -> {a.out}")
    else:
        res = audit(json.load(open(a.file)), web=not a.no_web)
        if a.json_out:
            json.dump(res, open(a.json_out, "w"), indent=1, ensure_ascii=False)
        if a.csv:
            with open(a.csv, "w", newline="") as f:
                w = csv.writer(f); w.writerow(["score", "name", "website", "phone", "email", "address", "reasons", "contacted"])
                for r in res:
                    w.writerow([r["score"], r["name"], r["website"], r["phone"], r["email"], r["address"], "; ".join(r["reasons"]), "NO - needs approval"])
        for r in res:
            print(f"{r['score']:3}  {r['name']}  |  " + "; ".join(r["reasons"]))
        if a.to_brain:
            brain = Path(__file__).resolve().parents[1] / "brain" / "brain.py"
            for r in res:
                if r["score"] >= a.min_score:
                    body = f"score {r['score']}\nwebsite: {r['website'] or 'none'}\nphone: {r['phone']}\nemail: {r['email']}\n" \
                           f"address: {r['address']}\nwhy: " + "; ".join(r["reasons"]) + "\nsource: OpenStreetMap contributors (ODbL)\nSTATUS: not contacted; outreach needs human approval"
                    subprocess.run([sys.executable, str(brain), "add", "--kind", "lead", "--client", a.client, "--title", r["name"],
                                    "--body", body, "--tags", "restaurant,prospect", "--author", "am-market-spy"], check=True)


if __name__ == "__main__":
    main()
