#!/usr/bin/env python3
"""Source-import workflow. Usage:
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
OFFICIAL = ('hpsc.gov.in', 'haryana.gov.in')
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
def extract():
    TXT.mkdir(exist_ok=True)
    if not MAN.exists(): sys.exit('run validate first')
    for r in json.load(open(MAN)):
        if r['status'] != 'RECORDED': print('SKIP (REVIEW: fix problems first)', r['file'], r['problems']); continue
        pg, t = pages_text(OFF/r['file']); (TXT/(Path(r['file']).stem + '.txt')).write_text(t or ''); print('extracted', r['file'], pg, 'pages')
def coverage():
    m = [r for r in json.load(open(MAN))] if MAN.exists() else []
    ok = [r for r in m if r['status'] == 'RECORDED']
    for c in REQUIRED:
        ys = sorted({r['year'] for r in ok if r['category'] == c and r['year']}); print(f'{c:14s}', 'MISSING' if not [r for r in ok if r['category'] == c] else f'{len([r for r in ok if r["category"]==c])} files, years {ys}')
    print('Years are taken from FILENAMES: confirm each against the paper itself. Backtesting needs >=8 years of topic-classified verified papers; prelims-gs years on file:', len({r['year'] for r in ok if r['category'] == 'prelims-gs' and r['year']}))
if __name__ == '__main__':
    {'validate': validate, 'extract': extract, 'coverage': coverage}.get(sys.argv[1] if len(sys.argv) > 1 else '', lambda: print(__doc__))()
