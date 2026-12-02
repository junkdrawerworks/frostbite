#!/usr/bin/env python3
"""Frostbite's lines for the Dispatch morning slip: what to eat first from the freezer.

  python3 frostbite_slip.py URL KEY          prints the lines (32 characters wide, for a 58 mm printer), or
                                             (nothing to eat first), or a line starting Ledger: when it can't read
                                             the ledger (a wrong key or address), and then exits 1

From Dispatch's own code:  from frostbite_slip import use_first_lines;  lines = use_first_lines(url, key)
A freezer given an "Empty by" day in Frostbite (a move, a defrost) adds "FREEZER: 8 LEFT BY MAR 15" at the top, and
everything in it joins the things to eat first. It returns [] when nothing is close to its time, and never raises: a slip prints even if the ledger is down, with the
one line "Freezer: ledger didn't answer" in place of the section (so a missing section isn't read as nothing due). It
gives up after about 25 seconds. A thing with no freezing date, or one it can't read, is left off, as in Frostbite.
The months are FoodSafety.gov's freezer times for quality (food kept at 0 F stays safe)."""
import datetime, json, re, socket, sys, textwrap, threading, time, urllib.error, urllib.request

# (first month to use it soon, month it's past its best) per kind: js/food.js's CATS, which names each chart row
CATS = {'ground': (3, 4), 'steak': (4, 12), 'bacon': (1, 1), 'sausage': (1, 2), 'ham': (1, 2), 'prosciutto': (1, 1),
        'whole': (11, 12), 'pieces': (8, 9), 'nuggets': (1, 3), 'fattyfish': (2, 3), 'leanfish': (6, 8), 'leanfish2': (4, 8),
        'shrimp': (6, 18), 'shellfish': (3, 4), 'crab': (2, 4), 'soup': (2, 3), 'leftovers': (2, 6), 'pizza': (1, 2),
        'casserole': (2, 3), 'pie': (1, 2), 'mayosalad': (1, 1), 'other': (6, 12)}
DEADLINE = 25   # seconds for the whole read, so a slow ledger can't hold up the slip

def ledger(url, key, coll, timeout=20):
    body = json.dumps({'op': 'list', 'app': 'frostbite', 'coll': coll, 'since': 0, 'key': key}).encode()
    req = urllib.request.Request(url, data=body, headers={'Content-Type': 'text/plain'})
    with urllib.request.urlopen(req, timeout=timeout) as r:   # urllib follows Google's redirect as a GET
        j = json.load(r)
    if not j.get('ok'): raise RuntimeError(j.get('error') or 'it said no')
    return [d for d in j['docs'] if isinstance(d, dict) and not d.get('_deleted')]   # a row typed as a list isn't a record

def read(url, key, deadline=DEADLINE):
    """The shelves, the food and the freezers (for an Empty by day), from the ledger, within the deadline; raises on any
    failure."""
    box, end = {}, time.monotonic() + deadline
    def go():
        try:
            for coll in ('freezers', 'zones', 'items'):
                box[coll] = ledger(url, key, coll, timeout=max(1, end - time.monotonic()))
        except BaseException as e:
            box['error'] = e
    t = threading.Thread(target=go, daemon=True)
    t.start(); t.join(deadline)
    if 'error' in box: raise box['error']
    if 'items' not in box: raise TimeoutError(f'no answer in {deadline} s')
    return box['zones'], box['items'], box['freezers']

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
    keep = (int(keep) if keep == int(keep) else keep) if keep > 0 else past   # 0, -2 or none: the kind's months
    a = day_of(it.get('added'))
    if a is None: return None
    days = (today - a).days
    m = (today.year - a.year) * 12 + (today.month - a.month) - (1 if today.day < a.day else 0)
    use = soon if keep > soon else keep - 1   # one number on the chart: a month before it; one month: from day 21
    state = 'past' if m >= keep else 'soon' if (days >= 21 if keep <= 1 else m >= use) else 'ok'
    return state, days / (keep * 30.44), m, keep, days

RANK = {'past': 0, 'soon': 1, 'ok': 2}
def until_past(it, today):
    """Days until it's past its best (status() says past), or None beyond two months."""
    for n in range(1, 63):
        if status(it, today + datetime.timedelta(days=n))[0] == 'past': return n
    return None

def due(zones, items, today, everything=()):
    """What's past its best or to use soon, in the app's order (food.js byTime): past best, then use soon; in each,
    furthest through its time, then the one frozen longer ago, then by name; then, from the shelves in `everything` (a
    freezer to empty), the rest in the same order. Rows of (name, shelf, state, months, keep, days, days until past best)."""
    zone = {}
    for z in zones:
        try: zone[z.get('id')] = z   # a shelf that isn't a record, or whose id is a list, names no line's shelf
        except Exception: continue
    rows = []
    for it in items:
        try:   # one odd record (no date, a date typed by hand, no name) is left off, not the whole section
            name = str(it.get('name') or '')
            if not name.strip(): continue
            s = status(it, today)
            if s is None or (s[0] == 'ok' and it.get('zone') not in everything) or s[4] < 0: continue   # a day still to come is a typo
            state, frac, m, keep, days = s
            where = str(zone.get(it.get('zone'), {}).get('name') or '')
            rows.append(((RANK[state], -frac, -days, name.lower(), str(it.get('id', ''))), (name, where, state, m, keep, days, until_past(it, today))))
        except Exception:
            continue
    return [r for k, r in sorted(rows, key=lambda r: r[0])]

def months_text(m):
    """'3 mo', and from 24 months in years as the app's rows give them: '2 yr', '2.5 yr', '11 yr'."""
    if m != int(m): return f'{m:g} mo'
    m = int(m)
    if m < 24: return f'{m} mo'
    if m % 12 and m < 120: t = (20 * m + 12) // 24; return f'{t // 10}.{t % 10} yr'   # tenths, halves up, as toFixed
    return f'{(m + 6) // 12} yr'

def left_text(m, keep, until):
    """How long until it's past its best: months while more than one is left, then days or weeks as the app counts
    them ('9 days left', '3 wk left'), not a last '1 mo left' that can be a day (bacon on day 29 of its month)."""
    if keep - m > 1 or until is None: return months_text(keep - m) + ' left'
    return '1 day left' if until == 1 else f'{until} days left' if until < 14 else f'{(2 * until + 7) // 14} wk left'

def age_text(days, m):
    """How long it's been in, as the app's rows say it: '3 wk', '10 mo', '2 yr'."""
    if days < 1: return 'today'
    if days < 14: return '1 day' if days == 1 else f'{days} days'
    if days < 61: return f'{(2 * days + 7) // 14} wk'
    return months_text(m)

NB = '\xa0'   # a space the wrap won't break at (textwrap breaks only at ASCII whitespace)
def glue(s):
    """A number stays with the word after it ('1 lb'), and a last number with the word before it ('pack of 4')."""
    return re.sub(r'(?<=[0-9]) (?=\S)', NB, re.sub(r' (?=[0-9]\S*$)', NB, s.strip()))
def wrap(text, width, first):
    return [l.replace(NB, ' ') for l in textwrap.wrap(text, width, initial_indent=first, subsequent_indent='  ', break_on_hyphens=False)]

MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
def empty_by(freezers, zones, items, today):
    """'FREEZER: 8 LEFT BY MAR 15' for each day a freezer is to be empty by (Frostbite's Empty by: a move, a defrost),
    counting everything in every freezer with that day (as many as each says), soonest first; and the shelves in them."""
    days, shelves = {}, set()
    for f in freezers:
        try:   # one odd record (an id or a shelf typed in the sheet as a list, not a record at all) leaves only itself off
            d = day_of(f.get('emptyBy')) if f.get('emptyBy') else None
            if d is None: continue
            mine = set()
            for z in zones:
                try:
                    if z.get('freezer') == f.get('id'): mine.add(z.get('id'))
                except Exception: continue
            n = 0
            for it in items:
                try:
                    if it.get('zone') not in mine: continue
                    try: q = int(float(it.get('qty') or 1))
                    except (TypeError, ValueError, OverflowError): q = 1
                    n += q if q > 0 else 1
                except Exception: continue
            shelves |= mine
            days[d] = days.get(d, 0) + n
        except Exception:
            continue
    lines = [f'FREEZER: {n} LEFT BY {MON[d.month - 1]} {d.day}' + ('' if abs((d - today).days) < 330 else f' {d.year}') for d, n in sorted(days.items())]
    return lines, shelves

def eat_first(zones, items, n=3, width=32, today=None, freezers=()):
    """The slip's lines from what read() gave: a FREEZER: … LEFT BY line for a freezer to empty, then the n furthest
    through their time, or [] when there's neither. Each is
    '- <name>' then '  <shelf>: <how long in> in, <PAST BEST or how long left>' ("Door: 3 wk in, 8 days left": the
    "in" keeps it from reading as three weeks and eight days left). When that doesn't fit, the times go whole on the
    row under the shelf's name; only the name or the shelf ever wraps."""
    today = today or datetime.date.today()
    head, everything = empty_by(freezers, zones, items, today)
    rows = due(zones, items, today, everything)
    if not rows: return head
    out = head + ['FREEZER: EAT FIRST']
    for name, where, state, m, keep, days, until in rows[:n]:
        tail = f'{age_text(days, m)} in, {"PAST BEST" if state == "past" else left_text(m, keep, until)}'.replace(' ', NB)
        line = f'  {glue(where)}: {tail}' if where.strip() else '  ' + tail
        out += wrap(glue(name), width, '- ') + ([line.replace(NB, ' ')] if len(line) <= width else wrap(glue(where) + ':', width, '  ') + ['  ' + tail.replace(NB, ' ')])
    return out

NO_ANSWER = "Freezer: ledger didn't answer"   # the slip's line when the ledger can't be read (why: run it by hand)

def use_first_lines(url, key, n=3, width=32, today=None, deadline=DEADLINE):
    try:
        zones, items, freezers = read(url, key, deadline)
    except Exception:
        return [NO_ANSWER]
    try:
        return eat_first(zones, items, n=n, width=width, today=today, freezers=freezers)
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
        zones, items, freezers = read(sys.argv[1], sys.argv[2])
    except Exception as e:
        print('Ledger: ' + why(e)); sys.exit(1)
    print('\n'.join(eat_first(zones, items, freezers=freezers)) or '(nothing to eat first)')
