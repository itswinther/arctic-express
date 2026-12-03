"""Baseline: the obvious simple approach, "escalate every young site", scored on the same firms as Tervas.
Run: python evidence/baseline_age.py  (reads the committed eval and control files; no API calls)."""
import json
from datetime import datetime

def load(p):
    d = json.load(open(p, encoding='utf-8'))
    return d['rows'], d['startedAt']

def days(r, ref):
    f = r.get('firstSeenAt')
    return None if not f else (datetime.fromisoformat(ref.replace('Z', '+00:00')) - datetime.fromisoformat(f.replace('Z', '+00:00'))).days

ev, at = load('evidence/eval-202612031100.json')
ct, cat = load('evidence/control-202612031238.json')
sets = [('warned', [r for r in ev if r['label'] == 'regulator_warning'], at),
        ('licensed', [r for r in ev if r['label'] == 'legitimate'], at),
        ('young legit', ct, cat)]
young = lambda r, ref, m: (a := days(r, ref)) is None or a < m * 30.4  # no history counts as young
print('rule                           ' + ' | '.join(f'{n:>12}' for n, _, _ in sets))
print('do nothing                     ' + ' | '.join(f'{"0/" + str(len(rows)):>12}' for _, rows, _ in sets))
for m in (3, 6, 12, 24):
    print(f'site younger than {m:>2} months     ' + ' | '.join(f'{str(sum(young(r, ref, m) for r in rows)) + "/" + str(len(rows)):>12}' for _, rows, ref in sets))
print('Tervas Escalate                ' + ' | '.join(f'{str(sum(r["riskBand"] == "escalate" for r in rows)) + "/" + str(len(rows)):>12}' for _, rows, _ in sets))
print()
w = sets[0][1]
print('warned firms the 6-month age rule misses, all escalated by Tervas:')
for r in w:
    if not young(r, at, 6):
        kinds = sorted({f['kind'] for f in r['flags'] if f.get('severity') == 'high'})
        print(f"  {r['domain']}: first seen {r['firstSeenAt'][:10]}, Tervas {r['riskBand']}, high findings: {', '.join(kinds)}")
print('licensed firms Tervas escalates (the age rule does not):')
for r in sets[1][1]:
    if r['riskBand'] == 'escalate':
        print(f"  {r['domain']}: high findings: {', '.join(sorted({f['kind'] for f in r['flags'] if f.get('severity') == 'high'}))}")
