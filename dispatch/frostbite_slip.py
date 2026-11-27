#!/usr/bin/env python3
"""Frostbite's lines for the Dispatch morning slip: what to eat first from the freezer.

  python3 frostbite_slip.py URL KEY          prints the lines (32 characters wide, for a 58 mm printer), or
                                             (nothing to eat first), or a line starting Ledger: when it can't read
                                             the ledger (a wrong key or address), and then exits 1

From Dispatch's own code:  from frostbite_slip import use_first_lines;  lines = use_first_lines(url, key)
It returns [] when nothing is close to its time, and never raises: a slip prints even if the ledger is down. It gives
up after about 25 seconds. A thing with no freezing date, or one it can't read, is left off, as in Frostbite itself.
The months are FoodSafety.gov's freezer times for quality (food kept at 0 F stays safe)."""
import datetime, json, re, socket, sys, textwrap, threading, time, urllib.error, urllib.request

# (first month to use it soon, month it's past its best) per kind: js/food.js's CATS, which names each chart row
CATS = {'ground': (3, 4), 'steak': (4, 12), 'bacon': (1, 1), 'sausage': (1, 2), 'ham': (1, 2), 'prosciutto': (1, 1),
        'whole': (11, 12), 'pieces': (8, 9), 'nuggets': (1, 3), 'fattyfish': (2, 3), 'leanfish': (6, 8), 'leanfish2': (4, 8),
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

DAY = re.compile(r'\s*([0-9]{1,4})-([0-9]{1,2})(?:-([0-9]{1,2}))?')
def day_of(s):
    """A day as written, as food.js reads it: '2026-01' is the 1st, a day or month past the end rolls on (2026-02-30 is
    Mar 2), the year is as written; None for no date or one that can't be read."""
    m = DAY.match(str(s if s is not None else ''))
    if not m or int(m[1]) < 1: return None
    y, mo, d = int(m[1]), int(m[2]) or 1, int(m[3] or 0) or 1
    try: return datetime.date(y + (mo - 1) // 12, (mo - 1) % 12 + 1, 1) + datetime.timedelta(days=d - 1)
    except (ValueError, OverflowError): return None

def status(it, today):
    """(state, frac, months, keep, days) as Frostbite's status() works them out, or None for no date it can read."""
    soon, past = CATS.get(it.get('cat'), CATS['other'])
    try: keep = float(it.get('keep') or 0)                          # typed into the sheet as text: '6'
    except (TypeError, ValueError): keep = 0
    keep = (int(keep) if keep == int(keep) else keep) if keep > 0 else past
    a = day_of(it.get('added'))
    if a is None: return None
    days = (today - a).days
    m = (today.year - a.year) * 12 + (today.month - a.month) - (1 if today.day < a.day else 0)
    use = soon if keep > soon else keep - 1   # one number on the chart: a month before it; one month: from day 21
    state = 'past' if m >= keep else 'soon' if (days >= 21 if keep <= 1 else m >= use) else 'ok'
    return state, m / keep, m, keep, days

def eat_first(zones, items, n=3, width=32, today=None):
    """The slip's lines from what read() gave: the n furthest through their time, or [] when nothing is close."""
    today = today or datetime.date.today()
    zone = {z.get('id'): z for z in zones}
    rows = []
    for it in items:
        try:   # one odd record (no date, a date typed by hand, no name) is left off, not the whole section
            if not it.get('name'): continue
            s = status(it, today)
            if s is None or s[0] == 'ok': continue
            state, frac, m, keep, days = s
            rows.append((frac, str(it['name']), str(zone.get(it.get('zone'), {}).get('name') or ''), m, keep))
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
