#!/usr/bin/env python3
"""Deterministically rebalance MCQ answer positions (GENERATED questions only).
Skips position-dependent option sets. Idempotent-ish: run once; prints a report."""
import re,glob,random,collections,sys

def parse_opts(lines):
    # style L: one option per line "A. x" / "- A) x" / "(A) x"
    pats=[('dot',r'^{L}\.\s+'),('bul',r'^- {L}\)\s*'),('par',r'^\({L}\)\s+')]
    for name,p in pats:
        idx=[i for i,l in enumerate(lines) if re.match(p.format(L='A'),l)]
        if idx:
            i0=idx[-1]
            if i0+3<len(lines) and all(re.match(p.format(L='ABCD'[k]),lines[i0+k]) for k in range(4)):
                return (list(range(i0,i0+4)),name+'L',[re.sub(p.format(L='ABCD'[k]),'',lines[i0+k],count=1) for k in range(4)])
    # inline: a single line with all four markers
    for name,sp in [('rp',r'\s+(?=[BCD]\)\s)'),('par',r'\s+(?=\([BCD]\)\s)'),('dot',r'\s{2,}(?=[BCD]\.\s)'),('dot1',r'\s+(?=[BCD]\.\s)')]:
        first={'par':r'^\(A\)\s+','rp':r'^A\)\s+'}.get(name,r'^A\.\s+')
        for i,l in enumerate(lines):
            if re.match(first,l):
                parts=re.split(sp,l)
                if len(parts)==4:
                    mk={'par':r'^\({L}\)\s+','rp':r'^{L}\)\s+'}.get(name,r'^{L}\.\s+')
                    if all(re.match(mk.format(L='ABCD'[k]),parts[k]) for k in range(4)):
                        return ([i],name+'I',[re.sub(mk.format(L='ABCD'[k]),'',parts[k],count=1).strip() for k in range(4)])
    return None
def emit(lines,oi,style,new):
    if style.endswith('L'):
        f={'dotL':'{L}. {t}','bulL':'- {L}) {t}','parL':'({L}) {t}'}[style]
        for k,i in enumerate(oi): lines[i]=f.format(L='ABCD'[k],t=new[k])
    else:
        if style=='rpI': lines[oi[0]]=' '.join('%s) %s'%('ABCD'[k],new[k]) for k in range(4))
        elif style=='parI': lines[oi[0]]=' '.join('(%s) %s'%('ABCD'[k],new[k]) for k in range(4))
        else: lines[oi[0]]=('  ' if style=='dotI' else ' ').join('%s. %s'%('ABCD'[k],new[k]) for k in range(4))
    return lines
APPLY='--apply' in sys.argv
DEP=re.compile(r'सभी|उपरोक्त|कोई नहीं|कोई भी नहीं|दोनों|none of|all of|both|above|neither|नहीं\s*$|\b[ABCD]\s*(और|and|तथा|&)\s*[ABCD]\b|^\s*[ABCD]\s*(और|,)|only\s*[123]|\b[123]\s*(और|and)\s*[123]\b|केवल\s*[123]|सही\s*है|सही\s*हैं|गलत\s*है|^\s*[1-4](,\s*[1-4])+',re.I)
rng=random.Random(20270)
glob_c=collections.Counter(); rep=[]
files=sorted(f for f in glob.glob('chapters/c*.md'))
plan=[]
for cf in files:
    cid=cf.split('/')[-1][:-3]
    t=open(cf,encoding='utf-8').read()
    a=open(f'answers/{cid}.md',encoding='utf-8').read()
    m=re.search(r'(## 9\..*?\n)(.*?)(\n## 10\.)',t,re.S)
    if not m: rep.append((cid,'no sec9'));continue
    body=m.group(2)
    keys=dict(re.findall(r'^\**Q(\d+):\s*([A-D])',a,re.M))
    blocks=re.split(r'(?m)^(?=\*\*Q\d+\.\*\*)',body)
    newb=[];newkeys=dict(keys);moved=0;skip=[]
    for b in blocks:
        mq=re.match(r'\*\*Q(\d+)\.\*\*',b)
        if not mq: newb.append(b);continue
        n=mq.group(1)
        lines=b.rstrip('\n').split('\n'); trail=b[len(b.rstrip('\n')):]
        parsed=parse_opts(lines)
        if not parsed or n not in keys:
            skip.append((n,'fmt'));newb.append(b);continue
        oi,style,opts=parsed
        if any(DEP.search(o) for o in opts) or re.search(r'(?:विकल्प|option)\s*[ABCD]\b',a.split(f'Q{n}:')[1].split('\n')[0],re.I):
            skip.append((n,'dep'));newb.append(b);glob_c[keys[n]]+=1;continue
        if all(re.fullmatch(r'[\d.,\s%°+\-–—/a-zA-Z]{1,14}',o) and re.search(r'\d',o) for o in opts):
            skip.append((n,'numeric'));newb.append(b);glob_c[keys[n]]+=1;continue
        cur='ABCD'.index(keys[n]); correct=opts[cur]
        low=min(glob_c[x] for x in 'ABCD')
        cand=[x for x in 'ABCD' if glob_c[x]==low]
        tgt=rng.choice(cand); ti='ABCD'.index(tgt)
        others=[o for i,o in enumerate(opts) if i!=cur]
        new=others[:ti]+[correct]+others[ti:]
        lines=emit(lines,oi,style,new)
        newb.append('\n'.join(lines)+trail); newkeys[n]=tgt; glob_c[tgt]+=1; moved+=(tgt!=keys[n])
    rep.append((cid,moved,len(skip)))
    if APPLY:
        nt=t[:m.start(2)]+''.join(newb)+t[m.end(2):]
        open(cf,'w',encoding='utf-8').write(nt)
        na=re.sub(r'^(\**Q(\d+):\s*)([A-D])',lambda mm:mm.group(1)+newkeys.get(mm.group(2),mm.group(3)),a,flags=re.M)
        open(f'answers/{cid}.md','w',encoding='utf-8').write(na)
print(dict(glob_c)); print([r for r in rep][:60])
