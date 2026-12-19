#!/usr/bin/env python3
"""Hollow Purple backtest. Input: JSON list of {"year":int,"topic":str,"n":int} (questions per topic per year, from
VERIFIED papers classified by an agent+human). For each test year Y, only data with year<Y is used (no leakage).
Predicts the top-K topics by (a) historical frequency baseline (b) recency-weighted. Reports hit-rate = share of
the year's questions covered by predicted topics, vs a naive "equal-share" reference. Refuses with <5 years."""
import json, sys
from collections import defaultdict
def run(rows, k=5, min_years=8, min_test_years=5):
    for r in rows:
        if not (isinstance(r.get('year'), int) and isinstance(r.get('n'), int) and r['n'] >= 0 and r.get('topic')): return {'status': 'REFUSED', 'reason': f'malformed row {r}'}
    yrs = sorted({r['year'] for r in rows})
    if len(yrs) < min_years: return {'status': 'REFUSED', 'reason': f'need >= {min_years} verified years, have {len(yrs)}'}
    unlinked = sum(1 for r in rows if not r.get('src_sha256'))
    by = defaultdict(lambda: defaultdict(int))
    for r in rows: by[r['year']][r['topic']] += r['n']
    topics = sorted({r['topic'] for r in rows}); res = []
    for i, y in enumerate(yrs[3:], 3):                      # need >=3 prior years of history
        past = yrs[:i]; assert all(p < y for p in past)     # leakage guard
        freq = {t: sum(by[p][t] for p in past) for t in topics}
        rec = {t: sum(by[p][t] * (0.7 ** (y - p)) for p in past) for t in topics}
        tot = sum(by[y].values()) or 1
        hit = lambda sc: sum(by[y][t] for t in sorted(sc, key=lambda t: (-sc[t], t))[:k]) / tot
        res.append({'year': y, 'freq_baseline': hit(freq), 'recency': hit(rec), 'random_topics_expected': min(k / len(topics), 1)})  # random_topics_expected = expectation of k random topics
    if len(res) < min_test_years: return {'status': 'REFUSED', 'reason': f'only {len(res)} test years; need >= {min_test_years} for any verdict'}
    avg = lambda key: sum(r[key] for r in res) / len(res)
    out = {'status': 'OK', 'k': k, 'per_year': res, 'mean': {c: round(avg(c), 3) for c in ('freq_baseline', 'recency', 'random_topics_expected')}}
    wins = sum(r['recency'] > r['freq_baseline'] for r in res); ties = sum(r['recency'] == r['freq_baseline'] for r in res)
    out.update(test_years=len(res), recency_wins=wins, ties=ties, rows_without_source_hash=unlinked)
    out['verdict'] = ('KEEP recency model (beat baseline in most years; still weak evidence)' if wins > len(res) / 2 and out['mean']['recency'] > out['mean']['freq_baseline'] else 'DISCARD recency model; use frequency baseline only') + '. Beating random is trivial. Ties among zero-count topics broken alphabetically. Never skip syllabus topics based on this.'
    if unlinked: out['warning'] = f'{unlinked} rows have no src_sha256 linking them to a validated source file: results are only as authentic as that data'
    return out
if __name__ == '__main__': print(json.dumps(run(json.load(open(sys.argv[1]))), indent=1))
