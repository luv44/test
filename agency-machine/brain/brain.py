#!/usr/bin/env python3
"""Super Brain: persistent memory for the Agency Machine.

SQLite (stdlib only, FTS5 search) + a human-readable markdown mirror in brain/vault/.
Kinds: output, brand, research, client, campaign, preference, lead, decision.
Status: draft -> approved | rejected.  Only a human-confirmed `approve` makes an
entry canon; agents must never pass --by with their own name.

  brain.py add --kind brand --client acme --title "Voice" --body "..." [--tags a,b] [--source url]
  brain.py approve ID --by "<human name>"
  brain.py reject ID | search "query" [--kind K] [--client C] [--status approved] | get ID
  brain.py list [--kind K] [--client C] [--status S] | context --client C   (approved canon + prefs)
  brain.py pref set KEY VALUE | pref list | export | stats
Env AGENCY_BRAIN_DIR overrides the data dir (used by tests).
"""
import argparse, json, os, re, sqlite3, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = Path(os.environ.get("AGENCY_BRAIN_DIR", ROOT / "data"))
KINDS = {"output", "brand", "research", "client", "campaign", "preference", "lead", "decision"}
FOLDER = {"output": "approved-outputs", "brand": "brand", "research": "research", "client": "clients",
          "campaign": "campaigns", "preference": "preferences", "lead": "leads", "decision": "decisions"}


def db():
    DATA.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(DATA / "brain.db")
    c.row_factory = sqlite3.Row
    c.executescript("""
    CREATE TABLE IF NOT EXISTS entries(
      id INTEGER PRIMARY KEY, kind TEXT NOT NULL, client TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL, body TEXT NOT NULL, tags TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft', author TEXT NOT NULL DEFAULT '', approved_by TEXT NOT NULL DEFAULT '',
      created REAL NOT NULL, updated REAL NOT NULL);
    CREATE VIRTUAL TABLE IF NOT EXISTS fts USING fts5(title, body, tags, client, content='entries', content_rowid='id');
    CREATE TRIGGER IF NOT EXISTS e_ai AFTER INSERT ON entries BEGIN
      INSERT INTO fts(rowid,title,body,tags,client) VALUES(new.id,new.title,new.body,new.tags,new.client); END;
    CREATE TRIGGER IF NOT EXISTS e_ad AFTER DELETE ON entries BEGIN
      INSERT INTO fts(fts,rowid,title,body,tags,client) VALUES('delete',old.id,old.title,old.body,old.tags,old.client); END;
    CREATE TRIGGER IF NOT EXISTS e_au AFTER UPDATE ON entries BEGIN
      INSERT INTO fts(fts,rowid,title,body,tags,client) VALUES('delete',old.id,old.title,old.body,old.tags,old.client);
      INSERT INTO fts(rowid,title,body,tags,client) VALUES(new.id,new.title,new.body,new.tags,new.client); END;
    CREATE TABLE IF NOT EXISTS prefs(key TEXT PRIMARY KEY, value TEXT NOT NULL, updated REAL NOT NULL);
    """)
    return c


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:60] or "untitled"


def mirror(r):
    """Write/refresh the markdown mirror for one entry (approved and drafts alike, status in front matter)."""
    d = DATA / "vault" / FOLDER[r["kind"]]
    d.mkdir(parents=True, exist_ok=True)
    for old in d.glob(f"{r['id']:05d}-*.md"):
        old.unlink()
    p = d / f"{r['id']:05d}-{slug(r['title'])}.md"
    p.write_text(f"---\nid: {r['id']}\nkind: {r['kind']}\nclient: {r['client']}\nstatus: {r['status']}\n"
                 f"tags: {r['tags']}\nsource: {r['source']}\nauthor: {r['author']}\napproved_by: {r['approved_by']}\n---\n\n"
                 f"# {r['title']}\n\n{r['body']}\n")


def fmt(r, full=False):
    head = f"#{r['id']} [{r['kind']}/{r['status']}] {r['client'] or '-'} | {r['title']}"
    return head + (f"\n{r['body']}\n" if full else "")


def fts_query(q):
    toks = re.findall(r"\w+", q)
    return " ".join(f'"{t}"' for t in toks) or '""'


def cmd_add(a, c):
    if a.kind not in KINDS:
        sys.exit(f"kind must be one of {sorted(KINDS)}")
    now = time.time()
    cur = c.execute("INSERT INTO entries(kind,client,title,body,tags,source,author,created,updated) VALUES(?,?,?,?,?,?,?,?,?)",
                    (a.kind, a.client.lower(), a.title, a.body if a.body is not None else sys.stdin.read(),
                     a.tags, a.source, a.author, now, now))
    c.commit()
    mirror(c.execute("SELECT * FROM entries WHERE id=?", (cur.lastrowid,)).fetchone())
    print(cur.lastrowid)


def cmd_set_status(a, c, status):
    r = c.execute("SELECT * FROM entries WHERE id=?", (a.id,)).fetchone()
    if not r:
        sys.exit("no such id")
    by = a.by if status == "approved" else ""
    if status == "approved" and (not by or by.lower().startswith(("am-", "agent", "claude", "subagent"))):
        sys.exit("approve requires --by <human name>; agents may not approve their own work")
    c.execute("UPDATE entries SET status=?, approved_by=?, updated=? WHERE id=?", (status, by, time.time(), a.id))
    c.commit()
    mirror(c.execute("SELECT * FROM entries WHERE id=?", (a.id,)).fetchone())
    print(f"#{a.id} -> {status}")


def where(a):
    w, p = [], []
    for col in ("kind", "client", "status"):
        v = getattr(a, col, None)
        if v:
            w.append(f"e.{col}=?"); p.append(v.lower() if col == "client" else v)
    return w, p


def cmd_search(a, c):
    w, p = where(a)
    sql = "SELECT e.* FROM fts JOIN entries e ON e.id=fts.rowid WHERE fts MATCH ?" + "".join(f" AND {x}" for x in w) + " ORDER BY rank LIMIT ?"
    for r in c.execute(sql, [fts_query(a.query)] + p + [a.limit]):
        print(fmt(r, a.full))


def cmd_list(a, c):
    w, p = where(a)
    sql = "SELECT e.* FROM entries e" + (" WHERE " + " AND ".join(w) if w else "") + " ORDER BY e.id DESC LIMIT ?"
    for r in c.execute(sql, p + [a.limit]):
        print(fmt(r))


def cmd_get(a, c):
    r = c.execute("SELECT * FROM entries WHERE id=?", (a.id,)).fetchone()
    print(fmt(r, True) if r else "no such id")


def cmd_context(a, c):
    """What an agent should load before working: preferences + approved canon for the client."""
    print("## PREFERENCES")
    for r in c.execute("SELECT * FROM prefs ORDER BY key"):
        print(f"- {r['key']}: {r['value']}")
    print(f"\n## APPROVED CANON (client={a.client or 'all'})")
    q = "SELECT * FROM entries WHERE status='approved'" + (" AND client=?" if a.client else "") + " ORDER BY kind,id"
    for r in c.execute(q, [a.client.lower()] if a.client else []):
        print(f"\n### #{r['id']} {r['kind']}: {r['title']}\n{r['body']}")


def cmd_pref(a, c):
    if a.sub == "set":
        c.execute("INSERT INTO prefs(key,value,updated) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated=excluded.updated",
                  (a.key, a.value, time.time()))
        c.commit()
        rows = c.execute("SELECT * FROM prefs ORDER BY key").fetchall()
        (DATA / "vault" / "preferences").mkdir(parents=True, exist_ok=True)
        (DATA / "vault" / "preferences" / "preferences.md").write_text("# User preferences\n\n" + "".join(f"- **{r['key']}**: {r['value']}\n" for r in rows))
        print("ok")
    else:
        for r in c.execute("SELECT * FROM prefs ORDER BY key"):
            print(f"{r['key']}={r['value']}")


def cmd_export(a, c):
    out = DATA / "export.json"
    out.write_text(json.dumps({"entries": [dict(r) for r in c.execute("SELECT * FROM entries")],
                               "prefs": [dict(r) for r in c.execute("SELECT * FROM prefs")]}, indent=1))
    print(out)


def cmd_stats(a, c):
    for r in c.execute("SELECT kind,status,count(*) n FROM entries GROUP BY kind,status ORDER BY kind"):
        print(f"{r['kind']:11} {r['status']:9} {r['n']}")
    print("prefs", c.execute("SELECT count(*) FROM prefs").fetchone()[0])


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("add"); s.add_argument("--kind", required=True); s.add_argument("--client", default="")
    s.add_argument("--title", required=True); s.add_argument("--body"); s.add_argument("--tags", default="")
    s.add_argument("--source", default=""); s.add_argument("--author", default="")
    for n in ("approve", "reject"):
        s = sp.add_parser(n); s.add_argument("id", type=int); s.add_argument("--by", default="")
    s = sp.add_parser("search"); s.add_argument("query"); s.add_argument("--kind"); s.add_argument("--client")
    s.add_argument("--status"); s.add_argument("--limit", type=int, default=10); s.add_argument("--full", action="store_true")
    s = sp.add_parser("list"); s.add_argument("--kind"); s.add_argument("--client"); s.add_argument("--status"); s.add_argument("--limit", type=int, default=50)
    s = sp.add_parser("get"); s.add_argument("id", type=int)
    s = sp.add_parser("context"); s.add_argument("--client", default="")
    s = sp.add_parser("pref"); s.add_argument("sub", choices=["set", "list"]); s.add_argument("key", nargs="?"); s.add_argument("value", nargs="?")
    sp.add_parser("export"); sp.add_parser("stats")
    a = ap.parse_args(argv)
    c = db()
    {"add": cmd_add, "approve": lambda a, c: cmd_set_status(a, c, "approved"), "reject": lambda a, c: cmd_set_status(a, c, "rejected"),
     "search": cmd_search, "list": cmd_list, "get": cmd_get, "context": cmd_context, "pref": cmd_pref,
     "export": cmd_export, "stats": cmd_stats}[a.cmd](a, c)


if __name__ == "__main__":
    main()
