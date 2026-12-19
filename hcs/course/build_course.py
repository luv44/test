#!/usr/bin/env python3
"""Build subject PDFs + master PDF from course/outline.json + chapters/*.md. Resumable: only chapters that exist are built; coverage shows pending ones.
Usage: python3 course/build_course.py [V01 V02 ... | all]   (needs pandoc, pdftotext, node+playwright)"""
import json, re, subprocess, sys, html, os, hashlib
from pathlib import Path
C = Path(__file__).resolve().parent; H = C.parent
OUT = json.load(open(C/'outline.json')); SYL = json.load(open(H/'syllabus/syllabus.json'))['items']
CSS = """body{font-family:'DejaVu Sans','FreeSans',sans-serif;font-size:10.5pt;line-height:1.5;color:#111}
h1{font-size:22pt;page-break-before:always;border-bottom:3px solid #1f4e79;padding-bottom:4px;color:#1f4e79} h1.cover{page-break-before:avoid;font-size:30pt;border:0;margin-top:70mm;text-align:center}
h2{font-size:15pt;color:#1f4e79;page-break-before:always;margin-top:0} h3{font-size:12pt;color:#2e6da4;margin-bottom:3px} h2.nb{page-break-before:avoid}
table{border-collapse:collapse;width:100%;margin:6px 0;font-size:9.5pt;page-break-inside:avoid} th,td{border:1px solid #888;padding:3px 5px;vertical-align:top} th{background:#e8eef5}
pre,code{font-family:'FreeMono','DejaVu Sans Mono',monospace;font-size:9pt} pre{background:#f4f4f4;border:1px solid #ccc;padding:6px;white-space:pre-wrap;page-break-inside:avoid}
.box{border:1px solid #b36;background:#fff4f6;padding:6px 8px;margin:8px 0;font-size:9.5pt} .st{font-size:9pt;color:#444;border-left:3px solid #c90;padding-left:6px;margin:4px 0 10px}
table.big{page-break-inside:auto} tr{page-break-inside:avoid} .toc a{color:#111;text-decoration:none} .toc div{display:flex} .toc .t{flex:1;border-bottom:1px dotted #999;margin:0 4px 4px} ul{margin-top:2px} li{margin-bottom:2px}"""
LEGEND = """<div class="box"><b>How to read this course / इस कोर्स को कैसे पढ़ें</b><br>
<b>GENERATED</b> = written for this course (notes, MCQs, model answers); <b>not</b> official HPSC material.<br>
<b>Authentic PYQ</b> = a real HPSC question verified from an official paper: <b>none are included yet</b> (no verified papers imported).<br>
<b>Verification</b> is stated per chapter. Only claims checked against the official Constitution text (legislative.gov.in) or the official syllabus/rules gazettes are marked verified. Everything else is <b>UNVERIFIED (model knowledge)</b>; "⚠" means check before relying. No NCERT/standard textbook was accessible while writing.<br>
Priorities follow syllabus structure only; there is <b>no statistical prediction</b>. Every syllabus topic is covered. No selection is guaranteed.</div>"""
def esc(s): return html.escape(str(s))
def front(md):
    m = re.match(r'---\n(.*?)\n---\n(.*)', md, re.S)
    meta = {}
    if m:
        for l in m.group(1).splitlines():
            if ':' in l: k, v = l.split(':', 1); meta[k.strip()] = v.strip().strip('"')
        md = m.group(2)
    return meta, md
def pandoc(md, shift=2):
    return subprocess.run(['pandoc', '-f', 'markdown+pipe_tables-smart-yaml_metadata_block', '-t', 'html5', '--wrap=none', f'--shift-heading-level-by={shift}'], input=md, capture_output=True, text=True, check=True).stdout
def have(cid): return (C/'chapters'/f'{cid}.md').exists()
def chapter_html(vol, ch):
    meta, body = front((C/'chapters'/f'{ch["id"]}.md').read_text(encoding='utf-8'))
    items = ''.join(f'<li>{esc(SYL[i])}</li>' for i in ch['items'])
    h = f'<h2 id="ch-{ch["id"]}">Chapter {ch["id"]} · {esc(ch["title"])}</h2><div class="st"><b>Verification:</b> {esc(meta.get("verification","UNVERIFIED: no statement"))}<br><b>Syllabus items covered:</b><ul>{items or "<li>Practice material</li>"}</ul></div>'
    return h + pandoc(body)
def answers_html(vol):
    parts = []
    for ch in vol['chapters']:
        f = C/'answers'/f'{ch["id"]}.md'
        if have(ch['id']) and f.exists(): parts.append(f'<h3 id="ans-{ch["id"]}">Answers {ch["id"]} · {esc(ch["title"])}</h3>' + pandoc(f.read_text(encoding='utf-8'), 3))
    return ('<h2 id="ans-%s">Answer keys and explanations (generated) · %s</h2>' % (vol['id'], vol['id']) + ''.join(parts)) if parts else ''
def toc_html(entries, pages):  # entries: (level, anchor, label)
    r = '<div class="toc">'
    for lv, a, lab in entries:
        r += f'<div style="margin-left:{lv*12}px"><a href="#{a}">{esc(lab)}</a><span class="t"></span><span>{pages.get(a,"")}</span></div>'
    return r + '</div>'
def vol_doc(vols, title, master, pages):
    body, toc = '', []
    for v in vols:
        chs = [c for c in v['chapters'] if have(c['id'])]
        if not chs: continue
        toc.append((0, f'vol-{v["id"]}', f'Volume {v["id"]} · {v["title"]}'))
        body += f'<h1 id="vol-{v["id"]}">Volume {v["id"]} · {esc(v["title"])}</h1>'
        for c in chs:
            toc.append((1, f'ch-{c["id"]}', f'{c["id"]}. {c["title"]}')); body += chapter_html(v, c)
        a = answers_html(v)
        if a: toc.append((1, f'ans-{v["id"]}', 'Answer keys and explanations')); body += a
    cov = ''
    if master:
        rows = ''
        for i, s in enumerate(SYL):
            cs = [c for v in OUT['volumes'] for c in v['chapters'] if i in c['items']]
            st = ', '.join(f'{c["id"]}{"" if have(c["id"]) else " (pending)"}' for c in cs) or 'NONE'
            rows += f'<tr><td>{i}</td><td>{esc(s)}</td><td>{esc(st)}</td></tr>'
        cov = f'<h1 id="cov">Syllabus coverage map (90 official items)</h1><table class="big"><tr><th>#</th><th>Official syllabus item (Gazette 7 Jan 2026)</th><th>Chapter(s)</th></tr>{rows}</table>'
        toc.insert(0, (0, 'cov', 'Syllabus coverage map (90 items)'))
    cover = f'<h1 class="cover">{esc(title)}</h1><p style="text-align:center">Haryana HCS (Executive Branch) &amp; Allied Services · Project GOJO<br>Built from the verified official syllabus (Haryana Gazette, 7 Jan 2026)</p>{LEGEND}'
    return f'<!doctype html><html lang="hi"><head><meta charset="utf-8"><title>{esc(title)}</title><style>{CSS}</style></head><body>{cover}<h1 id="toc">Table of contents</h1>{toc_html(toc, pages)}{cov}{body}</body></html>', toc
def run_node(hp, pp):
    env = {**os.environ, 'NODE_PATH': subprocess.run(['npm', 'root', '-g'], capture_output=True, text=True).stdout.strip()}
    subprocess.run(['node', str(C/'render_pdf.js'), str(hp), str(pp)], check=True, env=env)
def find_pages(pp, toc):
    txt = subprocess.run(['pdftotext', '-layout', str(pp), '-'], capture_output=True, text=True).stdout.split('\f'); pages = {}
    for lv, a, lab in toc:
        key = {'vol': 'Volume ' + a[4:] + ' \u00b7', 'ch-': 'Chapter ' + a[3:] + ' \u00b7', 'ans': 'Answer keys and explanations (generated) \u00b7 ' + a[4:], 'cov': 'Syllabus coverage map', 'toc': 'Table of contents'}[a[:3]]
        for n, pg in enumerate(txt, 1):
            if n > 2 and key in pg: pages[a] = n; break
    return pages
def make(vols, title, master, name):
    (C/'build').mkdir(exist_ok=True); (C/'pdf').mkdir(exist_ok=True)
    h, toc = vol_doc(vols, title, master, {}); hp = C/'build'/f'{name}.html'; pp = C/'pdf'/f'{name}.pdf'
    hp.write_text(h, encoding='utf-8'); run_node(hp, pp); pages = find_pages(pp, toc)          # pass 1
    h, toc = vol_doc(vols, title, master, pages); hp.write_text(h, encoding='utf-8'); run_node(hp, pp)  # pass 2 with page numbers
    return len(pages), len(toc)
def build(sel):
    vols = [v for v in OUT['volumes'] if sel == 'all' or v['id'] in sel]; made = []
    for v in vols:
        if any(have(c['id']) for c in v['chapters']): make([v], f'{v["id"]} {v["title"]}', False, v['id']); made.append(v['id'])
    r = make(OUT['volumes'], 'HCS Complete Preparation Course: Master Edition', True, 'HCS_MASTER')
    prog = {}
    for v in OUT['volumes']:
        for c in v['chapters']:
            f = C/'chapters'/f'{c["id"]}.md'; meta = front(f.read_text(encoding='utf-8'))[0] if f.exists() else {}
            prog[c['id']] = {'volume': v['id'], 'written': f.exists(), 'answers': (C/'answers'/f'{c["id"]}.md').exists(), 'words': len(f.read_text(encoding='utf-8').split()) if f.exists() else 0, 'verification': meta.get('verification', '')}
    json.dump(prog, open(C/'progress.json', 'w'), indent=1, ensure_ascii=False)
    print('built volumes', made, '+ master; TOC pages resolved', r, '; chapters written', sum(p['written'] for p in prog.values()), '/', len(prog))
if __name__ == '__main__': build('all' if len(sys.argv) < 2 or sys.argv[1] == 'all' else sys.argv[1:])
