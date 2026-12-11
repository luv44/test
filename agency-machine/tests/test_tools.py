import json, os, subprocess, sys, threading, http.server, functools, pathlib
import pytest
R = pathlib.Path(__file__).resolve().parents[1]
FIX = R / "tests/fixtures"
sys.path.insert(0, str(R / "tools"))
os.environ["NO_PROXY"] = "127.0.0.1,localhost"; os.environ["no_proxy"] = "127.0.0.1,localhost"

@pytest.fixture(scope="module")
def server():
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(FIX / "site"))
    h.log_message = lambda *a, **k: None
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 8765), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    yield s
    s.shutdown()

def test_research_profile_and_robots(server):
    import research
    ok = research.profile("http://127.0.0.1:8765/index.html")
    assert ok["title"].startswith("Trattoria") and ok["has_viewport_meta"] and not ok["has_video"]
    assert "Restaurant" in ok["structured_data_types"] and "€9.50" in ok["prices_seen"]
    assert "skipped" in research.profile("http://127.0.0.1:8765/private/x.html")   # robots.txt honoured
    assert "error" in research.profile("http://127.0.0.1:8765/missing.html")

def test_clientfinder_scoring(server, tmp_path):
    import clientfinder
    out = tmp_path / "l.json"
    clientfinder.main(["discover", "--overpass-file", str(FIX / "overpass_sample.json"), "--out", str(out)])
    leads = json.load(open(out)); assert len(leads) == 4            # unnamed element dropped
    res = clientfinder.audit(leads)
    by = {r["name"]: r for r in res}
    assert by["Casa Sem Site"]["score"] >= 45 and "no website" in by["Casa Sem Site"]["reasons"][0]
    assert by["Old Diner"]["score"] > by["Trattoria Verde"]["score"]  # stale, no mobile, no CTA
    assert any("robots.txt" in w for w in by["Hidden Bistro"]["reasons"])
    assert all(r["contacted"] is False for r in res)
    assert res[0]["score"] >= res[-1]["score"]
