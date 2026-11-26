#!/usr/bin/env python3
"""Frostbite's lines for the Dispatch morning slip: what to eat first from the freezer.

  python3 frostbite_slip.py URL KEY          prints the lines (32 characters wide, for a 58 mm printer)

From Dispatch's own code:  from frostbite_slip import use_first_lines;  lines = use_first_lines(url, key)
It returns [] when nothing is close to its time, and never raises: a slip prints even if the ledger is down.
The months are FoodSafety.gov's freezer times for quality (food kept at 0 F stays safe)."""
import datetime, json, sys, textwrap, urllib.request

CATS = {'ground': (3, 4), 'steak': (4, 12), 'bacon': (1, 1), 'sausage': (1, 2), 'ham': (1, 2), 'whole': (12, 12), 'pieces': (9, 9),
        'fattyfish': (2, 3), 'leanfish': (6, 8), 'shrimp': (6, 18), 'shellfish': (3, 4), 'soup': (2, 3), 'leftovers': (2, 6),
        'pizza': (1, 2), 'casserole': (2, 3), 'other': (6, 12)}   # keep in step with js/food.js

def ledger(url, key, coll):
    body = json.dumps({'op': 'list', 'app': 'frostbite', 'coll': coll, 'since': 0, 'key': key}).encode()
    req = urllib.request.Request(url, data=body, headers={'Content-Type': 'text/plain'})
    with urllib.request.urlopen(req, timeout=20) as r:     # urllib follows Google's redirect as a GET
        j = json.load(r)
    if not j.get('ok'): raise RuntimeError(j.get('error'))
    return [d for d in j['docs'] if not d.get('_deleted')]

def months_since(day, today):
    y, m, d = (int(x) for x in day.split('-'))
    return (today.year - y) * 12 + (today.month - m) - (1 if today.day < d else 0)

def use_first_lines(url, key, n=3, width=32, today=None):
    try:
        today = today or datetime.date.today()
        zones = {z['id']: z for z in ledger(url, key, 'zones')}
        freezers = {f['id']: f for f in ledger(url, key, 'freezers')}
        rows = []
        for it in ledger(url, key, 'items'):
            soon, past = CATS.get(it.get('cat'), CATS['other'])
            keep = it.get('keep') or past
            m = months_since(it.get('added', today.isoformat()), today)
            if m >= min(soon, keep):
                z = zones.get(it.get('zone'), {})
                where = z.get('name', '')
                rows.append((m / keep, it['name'], where, m, keep))
        rows.sort(reverse=True)
        if not rows: return []
        out = ['FREEZER: EAT FIRST']
        for frac, name, where, m, keep in rows[:n]:
            flag = 'PAST BEST' if m >= keep else f'{keep - m} mo left'
            out += textwrap.wrap(f'- {name} ({where}), {m} mo, {flag}', width, subsequent_indent='  ')
        return out
    except Exception as e:
        return []

if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    print('\n'.join(use_first_lines(sys.argv[1], sys.argv[2])) or '(nothing to eat first)')
