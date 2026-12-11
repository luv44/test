import subprocess, sys, os, pathlib
BRAIN = pathlib.Path(__file__).resolve().parents[1] / "brain" / "brain.py"

def run(env, *args, ok=True):
    r = subprocess.run([sys.executable, str(BRAIN), *args], env={**os.environ, "AGENCY_BRAIN_DIR": str(env)}, capture_output=True, text=True)
    assert (r.returncode == 0) == ok, r.stderr + r.stdout
    return r.stdout + r.stderr

def test_roundtrip_and_persistence(tmp_path):
    i = run(tmp_path, "add", "--kind", "brand", "--client", "Acme", "--title", "Voice", "--body", "warm, direct, no hype").strip()
    run(tmp_path, "pref", "set", "tone", "plain English")
    assert "Voice" in run(tmp_path, "search", "warm")          # persisted + searchable
    assert "APPROVED CANON" in run(tmp_path, "context", "--client", "acme")
    assert "warm" not in run(tmp_path, "context", "--client", "acme")   # drafts are not canon
    run(tmp_path, "approve", i, "--by", "am-reviewer", ok=False)       # agents can't approve
    run(tmp_path, "approve", i, "--by", "Harsh")
    ctx = run(tmp_path, "context", "--client", "acme")
    assert "warm, direct" in ctx and "tone: plain English" in ctx
    assert list((tmp_path / "vault" / "brand").glob("*.md"))
    assert "approved_by: Harsh" in next((tmp_path / "vault" / "brand").glob("*.md")).read_text()

def test_search_filters_and_reject(tmp_path):
    a = run(tmp_path, "add", "--kind", "lead", "--client", "x", "--title", "Bistro Roma", "--body", "no website").strip()
    run(tmp_path, "add", "--kind", "research", "--client", "x", "--title", "Rival", "--body", "no website either")
    assert "Bistro" in run(tmp_path, "search", "website", "--kind", "lead")
    assert "Rival" not in run(tmp_path, "search", "website", "--kind", "lead")
    run(tmp_path, "reject", a)
    assert "rejected" in run(tmp_path, "get", a)
    run(tmp_path, "add", "--kind", "bogus", "--title", "t", "--body", "b", ok=False)
    assert run(tmp_path, "search", 'weird "quote" AND OR (').strip() == ""   # no FTS syntax crash
