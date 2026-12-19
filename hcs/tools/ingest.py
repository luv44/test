#!/usr/bin/env python3
"""Source-import workflow. Usage:
  ingest.py register   # create PAPERS.csv template (one row per paper) for you to fill from the paper itself
  ingest.py verify     # year/origin/answer-key/syllabus/marking checks, duplicates, pattern groups, sealed holdout
  ingest.py status     # one-screen summary
  ingest.py validate   # hash, type-check, classify, text-check every file in sources/official/
  ingest.py extract    # write text to sources/text/ (pdftotext; flags scanned PDFs)
  ingest.py coverage   # report which required document types / years are still missing
Never fabricates: provenance comes only from sources/official/PROVENANCE.csv (filename,url,downloaded_on) filled by the user.
Authenticity cannot be proven by software; the tool records hash + URL and flags anything not on an official domain."""
import csv, hashlib, json, re, subprocess, sys
from urllib.parse import urlparse
from pathlib import Path
H = Path(__file__).resolve().parent.parent
OFF, TXT, MAN = H/'sources/official', H/'sources/text', H/'sources/manifest.json'
# status RECORDED = hash+URL logged; origin is NOT proven
PAPERS, VER, HOLD = H/'sources/PAPERS.csv', H/'sources/papers_verified.json', H/'sources/holdout.json'
OFFICIAL = ('hpsc.gov.in', 'haryana.gov.in', 'csharyana.gov.in')
CATS = [('answer-key', r'answer|\bkey\b'), ('cutoff', r'cut.?off|\bmarks?\b|result|merit'), ('csat', r'csat|paper.?ii|aptitude'),
        ('syllabus', r'syllabus|scheme'), ('advertisement', r'advert|notification|advt|corrigendum|\brules?\b|\bact\b'),
        ('mains', r'mains|main.?exam'), ('prelims-gs', r'prelim|general.?stud|\bgs\b|pyq|question')]
REQUIRED = ['advertisement', 'syllabus', 'prelims-gs', 'csat', 'mains', 'answer-key', 'cutoff']

def classify(name):
    n = name.lower()
    for c, rx in CATS:
        if re.search(rx, n): return c
    return 'unclassified'
def year(name):
    m = re.findall(r'(?<!\d)(20[0-3]\d)(?!\d)', name); return int(m[0]) if m else None
def provenance():
    p = OFF/'PROVENANCE.csv'
    if not p.exists(): return {}
    return {r['filename']: r for r in csv.DictReader(open(p, encoding='utf-8'))}
def pages_text(f):
    try:
        pg = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', str(f)], capture_output=True, text=True, timeout=60).stdout).group(1))
        t = subprocess.run(['pdftotext', '-layout', str(f), '-'], capture_output=True, text=True, timeout=120).stdout
        return pg, t
    except Exception: return None, None

def validate():
    OFF.mkdir(parents=True, exist_ok=True); prov = provenance(); out = []
    for f in sorted(OFF.iterdir()):
        if f.is_dir() or f.name in ('PROVENANCE.csv', 'README.md') or f.name.startswith('.'): continue
        d = f.read_bytes(); r = {'file': f.name, 'sha256': hashlib.sha256(d).hexdigest(), 'bytes': len(d), 'category': classify(f.name), 'year': year(f.name), 'problems': []}
        if not d.startswith(b'%PDF'): r['problems'].append('not a PDF (bad magic bytes); .html/.docx must be converted or re-downloaded')
        else:
            pg, t = pages_text(f); r['pages'] = pg
            if pg is None: r['problems'].append('PDF unreadable/corrupt')
            elif len(t.strip()) < 200 * max(pg, 1): r['problems'].append('little/no text: scanned PDF, needs OCR or manual transcription (not auto-guessed)')
            r['chars'] = len(t or '')
        pv = prov.get(f.name)
        if not pv: r['problems'].append('no PROVENANCE.csv row: record the exact URL it came from')
        else:
            r['url'] = pv['url']
            host = (urlparse(pv['url']).hostname or '').lower()
            if not any(host == dom or host.endswith('.' + dom) for dom in OFFICIAL): r['problems'].append('URL is not an official domain: treat as UNOFFICIAL secondary source')
        r['status'] = 'RECORDED' if not r['problems'] else 'REVIEW'; out.append(r)
    MAN.write_text(json.dumps(out, indent=1)); [print(r['status'], r['file'], r['category'], r['year'], r['problems']) for r in out]
    print(f'{len(out)} files; manifest -> {MAN}'); return out
def sealed_shas():
    return {x['sha256'] for x in json.load(open(HOLD))['sealed']} if HOLD.exists() else None
def extract():
    """Extracts only: (a) VERIFIED papers that are not sealed, (b) RECORDED reference docs (advertisement/syllabus/cutoff/answer-key) that are not sealed.
    Refuses entirely until `verify` has produced papers_verified.json and holdout.json. Sealing is by sha256 (renaming does not bypass it)."""
    if not (MAN.exists() and VER.exists() and HOLD.exists()): sys.exit('REFUSED: run validate, register, verify first (holdout must be computed before any extraction)')
    if '--final-assessment' in sys.argv: print('NOTE: sealed papers included for FINAL readiness assessment')
    sealed = set() if '--final-assessment' in sys.argv else sealed_shas()
    ver = {o['file']: o['status'] for o in json.load(open(VER))['papers']}; TXT.mkdir(exist_ok=True)
    for r in json.load(open(MAN)):
        if r['sha256'] in sealed: print('SEALED (final-readiness holdout, not extracted)', r['file']); continue
        if r['status'] != 'RECORDED': print('SKIP (REVIEW: fix problems first)', r['file'], r['problems']); continue
        if r['category'] in ('prelims-gs', 'csat', 'mains', 'unclassified') and ver.get(r['file']) != 'VERIFIED': print('SKIP (paper not VERIFIED by `verify`)', r['file']); continue
        pg, t = pages_text(OFF/r['file']); (TXT/(Path(r['file']).stem + '.txt')).write_text(t or ''); print('extracted', r['file'], pg, 'pages')
def coverage():
    m = [r for r in json.load(open(MAN))] if MAN.exists() else []
    ok = [r for r in m if r['status'] == 'RECORDED']
    for c in REQUIRED:
        ys = sorted({r['year'] for r in ok if r['category'] == c and r['year']}); print(f'{c:14s}', 'MISSING' if not [r for r in ok if r['category'] == c] else f'{len([r for r in ok if r["category"]==c])} files, years {ys}')
    print('Years are taken from FILENAMES: confirm each against the paper itself. Backtesting needs >=8 years of topic-classified verified papers; prelims-gs years on file:', len({r['year'] for r in ok if r['category'] == 'prelims-gs' and r['year']}))
FIELDS = ['file','exam','stage','year','pattern_id','total_q','marks','negative_marking','duration_min','answer_key_file','syllabus_file','syllabus_version','confirmed_by_user']
PAPER_STAGES = ('prelims-gs', 'csat', 'mains')
def register():
    if PAPERS.exists(): sys.exit('PAPERS.csv exists; edit it by hand')
    rows = [{'file': r['file']} for r in json.load(open(MAN)) if r['status'] == 'RECORDED']
    w = csv.DictWriter(open(PAPERS, 'w', newline='', encoding='utf-8'), FIELDS); w.writeheader(); [w.writerow({k: r.get(k, '') for k in FIELDS}) for r in rows]; print('wrote', PAPERS, 'fill EVERY column from the paper/advertisement itself; stage in', [c for c, _ in CATS])
def fp(text): return hashlib.sha256(re.sub(r'\s+', ' ', text.lower()).strip()[:3000].encode()).hexdigest()
PAT_FIELDS = ('total_q', 'marks', 'negative_marking', 'duration_min', 'syllabus_version')
def verify():
    man = {r['file']: r for r in json.load(open(MAN))}; rows = list(csv.DictReader(open(PAPERS, encoding='utf-8'))); out = []; by_sha, by_fp, by_key = {}, {}, {}
    for row in rows:
        f, why, m, stage = row['file'], [], man.get(row['file']), (row.get('stage') or '').strip()
        if not m: out.append({'file': f, 'stage': stage, 'year': row.get('year'), 'pattern_id': row.get('pattern_id'), 'status': 'FAILED', 'why': ['not in manifest (run validate)']}); continue
        if m['status'] != 'RECORDED': why.append('file has unresolved validate problems: ' + '; '.join(m['problems']))
        if stage not in PAPER_STAGES: why.append(f'stage "{stage}" invalid; must be one of {PAPER_STAGES}')
        else:
            need = [k for k in ('exam', 'year', 'pattern_id', 'total_q', 'marks', 'negative_marking', 'duration_min', 'syllabus_file', 'syllabus_version', 'confirmed_by_user') if not (row.get(k) or '').strip()]
            if stage != 'mains' and not (row.get('answer_key_file') or '').strip(): need.append('answer_key_file')
            if need: why.append('missing fields: ' + ','.join(need))
            if (row.get('confirmed_by_user') or '').lower() != 'yes': why.append('confirmed_by_user != yes (you must confirm exam, year, pattern, marking against the paper)')
            for k, cat in (('answer_key_file', 'answer-key'), ('syllabus_file', 'syllabus')):
                v = (row.get(k) or '').strip()
                if v and (v not in man or man[v]['status'] != 'RECORDED'): why.append(f'{k} {v} not a RECORDED official file')
                elif v and man[v]['category'] != cat: why.append(f'{k} {v} is classified {man[v]["category"]}, expected {cat}')
            v = (row.get('answer_key_file') or '').strip()
            if v in man and man[v].get('year') and str(man[v]['year']) != row.get('year'): why.append(f'answer key filename year {man[v]["year"]} != paper year {row.get("year")}')
            txt = pages_text(OFF / f)[1] or ''
            if len(txt.strip()) < 200: why.append('scanned/no text: year cannot be machine-checked; transcribe first')
            elif not re.search(r'(?<!\d)' + re.escape(row.get('year') or 'x') + r'(?!\d)', txt[:6000]): why.append(f'declared year {row.get("year")} not found in first pages of the paper text')
            by_key.setdefault((row['exam'], stage, row['year']), []).append(f); by_sha.setdefault(m['sha256'], []).append(f)
            if txt.strip(): by_fp.setdefault(fp(txt), []).append(f)
        out.append({'file': f, 'stage': stage, 'year': row.get('year'), 'pattern_id': row.get('pattern_id'), 'sha256': m['sha256'], 'answer_key_file': (row.get('answer_key_file') or '').strip(), 'row': {k: row.get(k) for k in PAT_FIELDS}, 'status': 'VERIFIED' if not why else 'FAILED', 'why': why, 'year_check': 'year string present in paper text (weak check) + your confirmation'})
    O = {o['file']: o for o in out}
    for label, tbl in (('DUPLICATE content', by_sha), ('DUPLICATE text', by_fp), ('conflicting same exam/stage/year', by_key)):
        for h, fl in tbl.items():
            if len(fl) > 1:
                for x in fl: O[x]['status'] = 'FAILED'; O[x]['why'].append(f'{label} among {fl}: ALL copies fail until you remove or resolve')
    groups = {}
    for o in out:
        if o['status'] == 'VERIFIED': groups.setdefault(o['pattern_id'], []).append(o)
    for pid, os_ in list(groups.items()):                          # one pattern_id must mean identical marking scheme + syllabus version
        if len({tuple(o['row'][k] for k in PAT_FIELDS) for o in os_}) > 1:
            for o in os_: o['status'] = 'FAILED'; o['why'].append(f'pattern_id {pid} has inconsistent total_q/marks/negative/duration/syllabus_version: use different pattern_ids')
            del groups[pid]
    ok = [o for o in out if o['status'] == 'VERIFIED']
    yrs = {}
    for o in ok: yrs.setdefault((o['stage'], o['pattern_id']), set()).add(int(o['year']))
    sealed_years = set()                                           # per pattern: the 2 most recent years of prelims-gs OR csat, applied to ALL papers of that pattern+year
    for (stage, pat), ys in yrs.items():
        if stage in ('prelims-gs', 'csat'): sealed_years |= {(pat, y) for y in sorted(ys)[-2:]}
    sealed = {}
    for o in ok:
        if (o['pattern_id'], int(o['year'])) in sealed_years:
            for fn in (o['file'], o['answer_key_file']):
                if fn in man: sealed[man[fn]['sha256']] = {'file': fn, 'sha256': man[fn]['sha256'], 'year': int(o['year']), 'pattern_id': o['pattern_id']}
    VER.write_text(json.dumps({'papers': out, 'pattern_groups': {f'{a}|{b}': sorted(v) for (a, b), v in yrs.items()}}, indent=1))
    HOLD.write_text(json.dumps({'sealed': list(sealed.values()), 'rule': 'Most recent 2 verified years per pattern (all papers + answer keys of that year) are reserved for FINAL readiness assessment only. Do not read, extract, analyse, teach from, or backtest on them before then. Unregistered/unverified papers are never extracted at all.'}, indent=1))
    for o in out: print(o['status'], o['file'], o['why'])
    print('pattern groups (never pool different patterns):', {f'{a}|{b}': sorted(v) for (a, b), v in yrs.items()}); print('sealed holdout:', [s['file'] for s in sealed.values()])
def status():
    for p in (MAN, VER, HOLD): print(p.name, 'present' if p.exists() else 'ABSENT')
    if VER.exists():
        v = json.load(open(VER)); print('verified:', sum(o['status'] == 'VERIFIED' for o in v['papers']), 'failed:', sum(o['status'] == 'FAILED' for o in v['papers']))
if __name__ == '__main__':
    {'validate': validate, 'extract': extract, 'coverage': coverage, 'register': register, 'verify': verify, 'status': status}.get(sys.argv[1] if len(sys.argv) > 1 else '', lambda: print(__doc__))()
