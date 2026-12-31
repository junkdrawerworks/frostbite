# Frostbite

**Use it: [frostbite.junkdrawer.works](https://frostbite.junkdrawer.works/)** (writing stickers needs Chrome on an Android phone)

**What's in the freezer and how long it's been there: a sticker on each shelf or bin, tapped to add what goes in and take out what you use.** Each item knows when it was frozen and what kind of food it is, which gives FoodSafety.gov's months for quality. The oldest come up first, here and on a printed morning slip.

<p align="center">
  <img src="docs/phone-home.png" width="250" alt="The Do I have box, Eat these first, then each freezer's shelves.">
  <img src="docs/phone-zone.png" width="250" alt="A shelf: what's in it and how long it's been there.">
</p>

## How it works

- **Shelves, not items.** Stickers go on bins and shelf fronts inside the freezer; items are typed in when they go in.
- **Do I have…?** The box on the home page finds food in every freezer by its name or note, with its freezer and shelf.
- **Quality, not safety.** Food kept frozen at 0 °F stays safe. The months are when flavour and texture start to go.
- **The last one, on the shopping list.** Used it up on the last of something (nothing else in by that name) offers Put it on the shopping list: it goes on Larder's list, and from there onto your Groceries list in Google Tasks within five minutes. The tick is remembered for that name on the phone.
- **Undo.** Took one out, Used it up and Delete say so with Undo beside it for a few seconds: it puts the thing back as it was, on the ledger too, unless another phone or laptop has changed it since.
- **A morning slip.** `dispatch/frostbite_slip.py` prints the three to eat first on a 58 mm thermal printer.
- **Emptying a freezer.** Give it an Empty by day (a move, a defrost): the home page and the slip count down what's left, and Eat these first lists all of it.
- **Switchboard.** Records live in your Switchboard ledger (a Google Sheet you own), so they follow you between the phone and the laptop. Connect from [tag.junkdrawer.works](https://tag.junkdrawer.works/).

## Running it

It's a static site: plain HTML, CSS and JavaScript, with no build step.

```sh
npx http-server -p 8080 -c-1 .   # then open http://localhost:8080 (add ?demo for sample data)
npm test                         # unit tests, then the page in Chromium with a pretend NFC reader
node tools/make-icons.mjs        # PNG icons from icon.svg
```

GitHub Pages serves it from `main`, `/ (root)`, at its own address (`CNAME`).

### Files

- `js/app.js`: the app.
- `js/food.js`: the months per kind of food and the name guesser, unit-tested.
- `js/sample.js`: the made-up kitchen freezer and chest freezer for the sample (`?demo`).
- `js/attention.js`: what Switchboard's front page says about Frostbite (Needs a look, Find anything, Check a tag's names), from food.js's own rules. Switchboard imports it from this address, so keep its exports (COLLS, look, things, tags) and `test/attention.test.mjs` passing; it stays out of `sw.js` on purpose.
- `dispatch/frostbite_slip.py`: lines for a printer.
- `js/kit/`, `css/kit.css`: the tag apps' shared kit (ledger client, Web NFC, small UI helpers).
- `fonts/`: Barlow, Barlow Condensed and JetBrains Mono (SIL Open Font License), served from here so nothing loads from elsewhere.
- `test/e2e.mjs`, `test/app-checks.mjs`: the page in Chromium, offline included.

