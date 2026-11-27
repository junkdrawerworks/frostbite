#!/usr/bin/env python3
"""Frostbite's lines for the Dispatch morning slip: what to eat first from the freezer.

  python3 frostbite_slip.py URL KEY          prints the lines (32 characters wide, for a 58 mm printer), or
                                             (nothing to eat first), or a line starting Ledger: when it can't read
                                             the ledger (a wrong key or address), and then exits 1

From Dispatch's own code:  from frostbite_slip import use_first_lines;  lines = use_first_lines(url, key)
It returns [] when nothing is close to its time, and never raises: a slip prints even if the ledger is down. It gives
up after about 25 seconds. A thing with no freezing date, or one it can't read, is left off, as in Frostbite itself.
The months are FoodSafety.gov's freezer times for quality (food kept at 0 F stays safe)."""
import datetime, json, socket, sys, textwrap, threading, time, urllib.error, urllib.request

# (first month to use it soon, month it's past its best) per kind: js/food.js's CATS, which names each chart row
CATS = {'ground': (3, 4), 'steak': (4, 12), 'bacon': (1, 1), 'sausage': (1, 2), 'ham': (1, 2), 'prosciutto': (1, 1),
        'whole': (12, 12), 'pieces': (9, 9), 'nuggets': (1, 3), 'fattyfish': (2, 3), 'leanfish': (6, 8), 'leanfish2': (4, 8),
        'shrimp': (6, 18), 'shellfish': (3, 4), 'crab': (2, 4), 'soup': (2, 3), 'leftovers': (2, 6), 'pizza': (1, 2),
        'casserole': (2, 3), 'pie': (1, 2), 'other': (6, 12)}
DEADLINE = 25   # seconds for the whole read, so a slow ledger can't hold up the slip

def ledger(url, key, coll, timeout=20):
    body = json.dumps({'op': 'list', 'app': 'frostbite', 'coll': coll, 'since': 0, 'key': key}).encode()
    req = urllib.request.Request(url, data=body, headers={'Content-Type': 'text/plain'})
    with urllib.request.urlopen(req, timeout=timeout) as r:   # urllib follows Google's redirect as a GET
        j = json.load(r)
    if not j.get('ok'): raise RuntimeError(j.get('error') or 'it said no')
    return [d for d in j['docs'] if not d.get('_deleted')]

def read(url, key, deadline=DEADLINE):
    """The shelves and the food, from the ledger, within the deadline; raises on any failure."""
    box, end = {}, time.monotonic() + deadline
    def go():
        try:
            box['zones'] = ledger(url, key, 'zones', timeout=max(1, end - time.monotonic()))
            box['items'] = ledger(url, key, 'items', timeout=max(1, end - time.monotonic()))
        except BaseException as e:
            box['error'] = e
    t = threading.Thread(target=go, daemon=True)
    t.start(); t.join(deadline)
    if 'error' in box: raise box['error']
    if 'items' not in box: raise TimeoutError(f'no answer in {deadline} s')
    return box['zones'], box['items']

def months_since(day, today):
    y, m, d = ([int(x) for x in str(day).split('-')] + [1, 1])[:3]   # '2026-01' is the 1st, as in Frostbite
    return (today.year - y) * 12 + (today.month - m) - (1 if today.day < d else 0)

def eat_first(zones, items, n=3, width=32, today=None):
    """The slip's lines from what read() gave: the n furthest through their time, or [] when nothing is close."""
    today = today or datetime.date.today()
    zone = {z.get('id'): z for z in zones}
    rows = []
    for it in items:
        try:   # one odd record (no date, a date typed by hand, no name) is left off, not the whole section
            if not it.get('added') or not it.get('name'): continue
            soon, past = CATS.get(it.get('cat'), CATS['other'])
            try: keep = float(it.get('keep') or 0)                          # typed into the sheet as text: '6'
            except (TypeError, ValueError): keep = 0
            keep = (int(keep) if keep == int(keep) else keep) if keep > 0 else past
            m = months_since(it['added'], today)
            if m >= min(soon, keep):
                rows.append((m / keep, str(it['name']), str(zone.get(it.get('zone'), {}).get('name') or ''), m, keep))
        except Exception:
            continue
    rows.sort(key=lambda r: r[0], reverse=True)
    if not rows: return []
    out = ['FREEZER: EAT FIRST']
    for frac, name, where, m, keep in rows[:n]:
        flag = 'PAST BEST' if m >= keep else f'{keep - m} mo left'
        out += textwrap.wrap(f'- {name}{f" ({where})" if where else ""}, {m} mo, {flag}', width, subsequent_indent='  ')
    return out

def use_first_lines(url, key, n=3, width=32, today=None, deadline=DEADLINE):
    try:
        return eat_first(*read(url, key, deadline), n=n, width=width, today=today)
    except Exception:
        return []

def why(e):
    """What went wrong reading the ledger, in a few words for the Ledger: line."""
    if isinstance(e, RuntimeError): return str(e)                                   # the ledger's own answer: bad key, ...
    if isinstance(e, urllib.error.HTTPError): return f"couldn't reach it (HTTP {e.code})"
    if isinstance(e, urllib.error.URLError): return f"couldn't reach it ({e.reason})"
    if isinstance(e, (TimeoutError, socket.timeout)): return f"couldn't reach it ({e or 'timed out'})"
    if isinstance(e, ValueError): return 'got a web page, not the ledger (check the address ends /exec and access is Anyone)'
    return f"couldn't reach it ({e})"

if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    try:
        zones, items = read(sys.argv[1], sys.argv[2])
    except Exception as e:
        print('Ledger: ' + why(e)); sys.exit(1)
    print('\n'.join(eat_first(zones, items)) or '(nothing to eat first)')
